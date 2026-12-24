export type Source = { name: string; text: string };
export type Answer = {
  status: "answered" | "not_found";
  answer: string;
  sources: Array<{ name: string; quote: string }>;
};
export const answerSchema = {
  type: "object",
  properties: {
    status: { type: "string", enum: ["answered", "not_found"] },
    answer: { type: "string" },
    sources: {
      type: "array",
      items: {
        type: "object",
        properties: { name: { type: "string" }, quote: { type: "string" } },
        required: ["name", "quote"], additionalProperties: false,
      },
    },
  },
  required: ["status", "answer", "sources"], additionalProperties: false,
} as const;

export function parseAnswer(text: string, supplied: Source[]): Answer {
  const value = JSON.parse(text) as Answer;
  if (!value || !["answered", "not_found"].includes(value.status) ||
      typeof value.answer !== "string" || !value.answer.trim() || !Array.isArray(value.sources) ||
      Object.keys(value).sort().join(",") !== "answer,sources,status") {
    throw new Error("Invalid answer shape.");
  }
  if ((value.status === "answered") !== (value.sources.length > 0)) {
    throw new Error("Answered results need sources; missing answers must have none.");
  }
  for (const citation of value.sources) {
    if (!citation || typeof citation.name !== "string" || typeof citation.quote !== "string" ||
        !citation.quote.trim() || Object.keys(citation).sort().join(",") !== "name,quote") {
      throw new Error("Invalid citation shape.");
    }
    const source = supplied.find(item => item.name === citation.name);
    if (!source || !source.text.includes(citation.quote)) {
      throw new Error("Citation must quote an exact passage from a supplied source.");
    }
  }
  return value;
}

export function showAnswer(answer: Answer) {
  console.log(`STATUS  ${answer.status}`);
  console.log(`ANSWER  ${answer.answer}`);
  for (const source of answer.sources) console.log(`SOURCE  ${source.name}: "${source.quote}"`);
}
