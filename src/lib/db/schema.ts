import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Extraction } from "../extraction/schema";

export const resumes = pgTable("resumes", {
  id: uuid("id").primaryKey().defaultRandom(),
  fileName: text("file_name").notNull(),
  /** SHA-256 of the file, so the same resume is never scored twice. */
  fileHash: text("file_hash").notNull().unique(),
  status: text("status", { enum: ["pending", "ready", "unreadable", "failed"] }).notNull(),
  /** Why the file is unreadable or failed. Never shown as a score. */
  reason: text("reason"),
  /** Resume text with name and contact details removed. */
  redactedText: text("redacted_text"),
  pages: integer("pages"),
  /** Scores are always recalculated from this, never stored. */
  extraction: jsonb("extraction").$type<Extraction>(),
  /** Points where a second model or a person disagreed. */
  reviewNotes: jsonb("review_notes").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ResumeRow = typeof resumes.$inferSelect;
