import { readFile } from "node:fs/promises";

export const tools = [
  { type: "function", name: "get_project_setting", description: "Read a Lantern setting. Read active_environment first when asked about the active environment.", strict: true,
    parameters: { type: "object", properties: { key: { type: "string", enum: ["active_environment", "dev_port", "rollback_command"] } }, required: ["key"], additionalProperties: false } },
  { type: "function", name: "get_environment", description: "Read deployment information for the environment returned by active_environment.", strict: true,
    parameters: { type: "object", properties: { name: { type: "string", enum: ["staging", "production"] } }, required: ["name"], additionalProperties: false } },
] as const;

export async function executeTool(name: string, raw: string) {
  const args: unknown = JSON.parse(raw);
  if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("Invalid tool arguments.");
  const values = args as Record<string, unknown>;
  const settings = JSON.parse(await readFile(new URL("./docs/settings.json", import.meta.url), "utf8"));
  if (name === "get_project_setting" && Object.keys(values).join() === "key" &&
      typeof values.key === "string" && ["active_environment", "dev_port", "rollback_command"].includes(values.key)) {
    const value = settings.project[values.key] ?? null;
    return { found: value !== null, value, source: "settings.json" };
  }
  if (name === "get_environment" && Object.keys(values).join() === "name" &&
      typeof values.name === "string" && ["staging", "production"].includes(values.name)) {
    return { found: true, value: settings.environments[values.name], source: "settings.json" };
  }
  throw new Error("Unknown tool or invalid arguments.");
}
