/** "Mei (Sam) Tan.pdf" -> "Mei (Sam) Tan" */
export function candidateNameFromFile(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "").trim();
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches a word even when it is letter-spaced ("K A S") or uses a curly apostrophe. */
const spaced = (word: string) =>
  [...word].map((c) => (/['’‘]/.test(c) ? "['’‘]" : escape(c))).join("[ \\t]?");

/**
 * Removes the candidate's name and contact details before text is sent to the AI.
 * Only the full name is matched, so words such as "May" or "Grace" survive elsewhere.
 */
export function redact(text: string, candidateName: string): string {
  let out = text
    .replace(/[\w.+-]+\s*@\s*[\w-]+(?:\s?\.[\w-]+)*/g, "[email]")
    .replace(/(?:https?:\/\/|www\.)\S+/gi, "[link]")
    .replace(/\b(?:linkedin|github)\.com\/\S*/gi, "[link]")
    .replace(/(?:\+?\d{1,3}[ .-]?)?(?:\(\d{3}\)|\b\d{3})[ .-]?\d{3}[ .-]\d{4}\b/g, "[phone]")
    .replace(/\b\d{1,6}\s+(?:[A-Z][\w.]*\s+){1,4}(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Ct|Court|Way|Pkwy|Cir|Trail)\b\.?/g, "[address]");

  const words = candidateName.normalize("NFC").replace(/[()",]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length < 2) return out;
  const first = spaced(words[0]);
  const last = spaced(words[words.length - 1]);
  // First name, up to three middle words, then last name. May wrap onto the next line.
  out = out.normalize("NFC").replace(new RegExp(`(?<!\\p{L})${first}(?:[ \\t]+[^\\s]+){0,3}?\\s+${last}`, "giu"), "[candidate]");
  if (out.includes("[candidate]")) return out;
  // Otherwise the resume uses a nickname or initials: drop the heading line holding the last name.
  const heading = new RegExp(`^.{0,40}(?<!\\p{L})${last}(?!\\p{L}).{0,15}$`, "imu");
  if (heading.test(out)) return out.replace(heading, "[candidate]");
  // The surname differs from the file name (for example, after marriage).
  return out.replace(new RegExp(`(?<!\\p{L})${first}[ \\t]+\\p{L}+`, "giu"), "[candidate]");
}
