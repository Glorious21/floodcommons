import type { evaluate } from "../engine/evaluate";

/** The one-line outcome, used on the results page and on each saved record. */
export function headline(result: ReturnType<typeof evaluate>): string {
  const options = "options" in result ? result.options : null;
  if ("referral" in result && result.referral) return "See a qualified professional first";
  if (result.status === "no_flooding") return "No flooding recorded";
  if (!options) return "More information needed";
  if (options.length === 0) return "No option matched";
  return `${options.length} ${options.length === 1 ? "option" : "options"} to compare`;
}
