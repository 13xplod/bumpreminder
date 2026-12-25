import test from "node:test";
import assert from "node:assert/strict";
import { BUMP_COOLDOWN_MS, getMessageText, parseDisboardResponse } from "../src/disboard.js";

test("detects the successful DISBOARD bump text", () => {
  const response = parseDisboardResponse(
    "DISBOARD: The Public Server List\nBump done! :thumbsup:\nCheck it out on DISBOARD.",
  );

  assert.deepEqual(response, { type: "success" });
  assert.equal(BUMP_COOLDOWN_MS, 7_200_000);
});

test("parses cooldowns with multiple units", () => {
  assert.deepEqual(
    parseDisboardResponse("Please wait another 1 hour 5 minutes until the server can be bumped"),
    { type: "cooldown", durationMs: 3_900_000 },
  );
  assert.deepEqual(
    parseDisboardResponse("Please wait another 41 minutes until the server can be bumped"),
    { type: "cooldown", durationMs: 2_460_000 },
  );
});

test("parses common cooldown formatting variants", () => {
  assert.deepEqual(
    parseDisboardResponse("Please wait 1d 2h 3min until the server can be bumped"),
    { type: "cooldown", durationMs: 93_780_000 },
  );
  assert.deepEqual(
    parseDisboardResponse("Please wait another 2 hours and 30 minutes until the server can be bumped"),
    { type: "cooldown", durationMs: 9_000_000 },
  );
});

test("ignores unrelated messages and zero-duration cooldowns", () => {
  assert.equal(parseDisboardResponse("A different DISBOARD message"), null);
  assert.equal(
    parseDisboardResponse("Please wait another 0 minutes until the server can be bumped"),
    null,
  );
  assert.equal(parseDisboardResponse(null), null);
});

test("includes embedded response text when inspecting a Discord message", () => {
  const text = getMessageText({
    content: "",
    embeds: [{ title: "DISBOARD", description: "Bump done!", fields: [] }],
  });

  assert.match(text, /Bump done!/);
});
