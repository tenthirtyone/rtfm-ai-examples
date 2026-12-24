import { readFile } from "node:fs/promises";
import { parseAnswer } from "./answer.ts";

async function main() {
  const file = process.argv[2];
  if (!file || process.argv.length !== 3) {
    throw new Error("Usage: npm run --silent answer:show -- <answer.json>");
  }
  const answer = parseAnswer(await readFile(file, "utf8"));
  console.log(`COMMAND  ${answer.command}`);
  console.log(`SUMMARY  ${answer.summary}`);
  console.log(`EXAMPLE  ${answer.example}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to display answer.");
  process.exitCode = 1;
});
