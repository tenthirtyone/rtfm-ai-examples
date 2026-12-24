export type Answer = { command: string; summary: string; example: string };

export const answerSchema = {
  type: "object",
  properties: {
    command: { type: "string" },
    summary: { type: "string" },
    example: { type: "string" },
  },
  required: ["command", "summary", "example"],
  additionalProperties: false,
} as const;

export function parseAnswer(text: string): Answer {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an answer object.");
  }
  const fields = ["command", "summary", "example"] as const;
  const answer = value as Record<string, unknown>;
  for (const field of fields) {
    if (typeof answer[field] !== "string" || !answer[field].trim()) {
      throw new Error(`Expected a non-empty string for ${field}.`);
    }
  }
  if (Object.keys(answer).some(key => !fields.includes(key as keyof Answer))) {
    throw new Error("Unexpected answer field.");
  }
  return answer as Answer;
}
