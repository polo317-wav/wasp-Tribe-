/** What npm run firmware says when the check fails. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { whyNot } from "../tools/why.mjs";

test("a failed check is named, one that broke off shows its last lines", () => {
  assert.equal(whyNot({ stdout: JSON.stringify({ ok: false, checks: [{ id: "boot", ok: true, detail: "" }, { id: "start_phase", ok: false, detail: "0x100" }] }) }), "  start_phase: 0x100");
  assert.equal(whyNot({ stdout: "", stderr: '{"progress": 1}\nTraceback\nModuleNotFoundError: unicorn\n' }), "Traceback\nModuleNotFoundError: unicorn");
  assert.match(whyNot({ stdout: "", stderr: "" }), /--verbose/);
});
