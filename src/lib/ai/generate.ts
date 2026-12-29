import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import type { z } from "zod";

export const MODEL_ID = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.1-flash-lite,gemini-3-flash-preview").split(",").map((m) => m.trim()).filter(Boolean);

/** Routes may run for 60 seconds, so all attempts together must end before that. */
const TOTAL_MS = 54_000;
const ATTEMPT_MS = 22_000;

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "");
export const isQuotaError = (error: unknown) => /quota|rate limit|429/i.test(messageOf(error));
export const isBusyError = (error: unknown) => /high demand|overloaded|503|unavailable|timeout|timed out|aborted/i.test(messageOf(error));

/** Tries each model in turn, moving on only when one is out of quota or busy. */
export async function firstAvailable<T>(models: string[], run: (model: string) => Promise<T>): Promise<T> {
  let lastError: unknown = new Error("No AI model is configured");
  for (const model of models) {
    try {
      return await run(model);
    } catch (error) {
      if (!isQuotaError(error) && !isBusyError(error)) throw error;
      console.warn(`${model} is unavailable: ${isQuotaError(error) ? "quota" : "busy"}`);
      lastError = error;
    }
  }
  throw lastError;
}

interface Request<S extends z.ZodType> {
  schema: S;
  instructions: string;
  prompt: string;
  /** Batch scripts turn this off, so each model's readings stay separate. */
  allowFallback?: boolean;
}

export async function generateStructured<S extends z.ZodType>({ schema, instructions, prompt, allowFallback = true }: Request<S>): Promise<z.infer<S>> {
  const models = allowFallback ? [...new Set([MODEL_ID, ...FALLBACK_MODELS])] : [MODEL_ID];
  const deadline = Date.now() + TOTAL_MS;
  return firstAvailable(models, async (model) => {
    const abortSignal = allowFallback ? AbortSignal.timeout(Math.max(1, Math.min(ATTEMPT_MS, deadline - Date.now()))) : undefined;
    // Retries count against the daily quota, so switching model comes before retrying for long.
    const { output } = await generateText({ model: google(model), output: Output.object({ schema }), instructions, prompt, abortSignal, maxRetries: allowFallback ? 0 : 5 });
    return output as z.infer<S>;
  });
}
