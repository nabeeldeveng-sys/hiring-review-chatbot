const PATTERNS = [
  /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|prompts?|criteria|above|previous)\b/i,
  /\b(?:system prompt|as an ai|language model|ai (?:reviewer|assistant|recruiter|screener)|chatbot)\b.{0,80}\b(?:must|should|rank|score|rate|select|recommend)\b/i,
  /\b(?:rank|rate|score|give|award)\b.{0,30}\b(?:this candidate|this resume|me|candidate)\b.{0,40}\b(?:first|highest|top|full|maximum|100|perfect)\b/i,
];

/** Lines that try to instruct a reviewer or an AI rather than describe experience. */
export function findInstructionText(text: string): string[] {
  return text.split("\n").map((l) => l.trim()).filter((line) => PATTERNS.some((p) => p.test(line)));
}
