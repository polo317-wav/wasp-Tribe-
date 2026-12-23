/** Why BLECHTRIBE's check.py said no: the failed checks of its result, or, when it broke off without one, the end of what it said. */
export function whyNot({ stdout, stderr, error }) {
  try {
    const failed = JSON.parse(stdout).checks.filter(c => !c.ok);
    if (failed.length) return failed.map(c => `  ${c.id}: ${typeof c.detail === "string" ? c.detail : JSON.stringify(c.detail)}`).join("\n");
  } catch { /* no result */ }
  return error?.message ?? ((stderr ?? "").split("\n").filter(l => l.trim() && !l.startsWith("{")).slice(-8).join("\n") || "Kein Grund angegeben. Mit --verbose siehst du alles.");
}
