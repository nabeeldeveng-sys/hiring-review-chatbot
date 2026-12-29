import { extractText, getDocumentProxy } from "unpdf";

export type ReadResult = { ok: true; text: string; pages: number } | { ok: false; reason: string };

const MIN_CHARACTERS = 200;

export async function readPdf(bytes: Uint8Array): Promise<ReadResult> {
  if (bytes.length === 0) return { ok: false, reason: "The file is empty" };
  try {
    const pdf = await getDocumentProxy(bytes);
    const { text, totalPages } = await extractText(pdf, { mergePages: false });
    const joined = text.join("\n").replace(/\u0000/g, "").trim();
    if (joined.replace(/\s/g, "").length < MIN_CHARACTERS) {
      return { ok: false, reason: "No readable text; the PDF appears to be a scanned image" };
    }
    return { ok: true, text: joined, pages: totalPages };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/password/i.test(message)) return { ok: false, reason: "The PDF is password protected" };
    return { ok: false, reason: "The file is damaged or is not a valid PDF" };
  }
}
