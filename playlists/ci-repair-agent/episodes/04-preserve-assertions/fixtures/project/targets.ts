export function parseTargets(input: string): string[] {
  return input.split(',').filter(Boolean);
}
