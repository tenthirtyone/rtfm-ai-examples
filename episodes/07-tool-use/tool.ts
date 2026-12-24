import { readFile } from "node:fs/promises";

export const settingKeys = ["dev_port", "staging_deploy_command", "rollback_command"] as const;
export const settingTool = {
  type: "function", name: "get_project_setting",
  description: "Look up a setting for the fictional Lantern project. Returns found=false if not documented.",
  strict: true,
  parameters: {
    type: "object",
    properties: { key: { type: "string", enum: settingKeys } },
    required: ["key"], additionalProperties: false,
  },
} as const;

export async function executeTool(name: string, argumentsText: string) {
  if (name !== "get_project_setting") throw new Error("Unknown tool.");
  const args = JSON.parse(argumentsText) as { key?: unknown };
  if (!args || Object.keys(args).join(",") !== "key" || typeof args.key !== "string" ||
      !settingKeys.includes(args.key as typeof settingKeys[number])) throw new Error("Invalid tool arguments.");
  const settings = JSON.parse(await readFile(new URL("./docs/settings.json", import.meta.url), "utf8")) as Record<string, string>;
  const value = settings[args.key] ?? null;
  return { key: args.key, found: value !== null, value, source: "settings.json" };
}
