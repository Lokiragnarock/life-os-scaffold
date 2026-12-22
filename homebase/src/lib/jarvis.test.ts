import assert from "node:assert/strict";
import { test } from "node:test";
import { accTitle, accumulate, isDenied, isDeniedEncoded, mapStreamLine, newAcc, userText } from "./jarvis";

process.env.JARVIS_DENY = "private/vault; client-x";

test("deny list matches either slash style, any case", () => {
  assert.equal(isDenied("D:\\PRIVATE\\vault\\notes"), true);
  assert.equal(isDenied("d:/private/VAULT"), true);
  assert.equal(isDenied("D:\\code\\Client-X\\x"), true);
  assert.equal(isDenied("D:\\code\\homebase"), false);
  assert.equal(isDenied("D:\\PRIVATE\\logos"), false);
});

test("deny list covers encoded transcript folder names", () => {
  assert.equal(isDeniedEncoded("D--code-Client-X"), true);
  assert.equal(isDeniedEncoded("D--PRIVATE-vault"), true);
  assert.equal(isDeniedEncoded("D--code-homebase"), false);
});

function fold(lines: unknown[]) {
  const acc = newAcc();
  for (const l of lines) accumulate(acc, l);
  return acc;
}

test("title prefers the last custom-title, then summary, then first user text", () => {
  const user = { type: "user", cwd: "D:\\x", message: { content: "<command>skip</command>" } };
  const user2 = { type: "user", message: { content: [{ type: "text", text: "Fix the   bug\nplease" }] } };
  assert.equal(accTitle(fold([user, user2])), "Fix the bug please");
  assert.equal(accTitle(fold([user, user2, { type: "summary", summary: "S" }])), "S");
  assert.equal(
    accTitle(fold([user2, { type: "custom-title", customTitle: "A" }, { type: "custom-title", customTitle: "B" }, { type: "summary", summary: "S" }])),
    "B",
  );
});

test("title is cut to 80 chars and cwd comes from the first line that has one", () => {
  const acc = fold([
    { type: "queue" },
    { type: "user", cwd: "D:\\first", message: { content: "x".repeat(200) } },
    { type: "user", cwd: "D:\\second", message: { content: "y" } },
  ]);
  assert.equal(acc.cwd, "D:\\first");
  assert.equal(accTitle(acc).length, 80);
});

test("tool calls are counted from assistant tool_use items", () => {
  const acc = fold([
    { type: "assistant", message: { content: [{ type: "text", text: "a" }, { type: "tool_use", name: "Read" }, { type: "tool_use", name: "Grep" }] } },
    { type: "assistant", message: { content: "plain" } },
    { type: "assistant", message: { content: [{ type: "tool_use", name: "Glob" }] } },
  ]);
  assert.equal(acc.tools, 3);
  assert.equal(userText([{ type: "image" }]), null);
});

test("stream-json lines map to NDJSON events", () => {
  assert.deepEqual(mapStreamLine('{"type":"system","subtype":"init","session_id":"abc"}'), [{ type: "session", id: "abc" }]);
  assert.deepEqual(
    mapStreamLine(
      JSON.stringify({
        type: "assistant",
        message: {
          content: [
            { type: "text", text: "hi" },
            { type: "tool_use", name: "Read", input: { file_path: "a.ts" } },
            { type: "tool_use", name: "Grep", input: { pattern: "foo" } },
          ],
        },
      }),
    ),
    [
      { type: "text", text: "hi" },
      { type: "tool", name: "Read", target: "a.ts" },
      { type: "tool", name: "Grep", target: "foo" },
    ],
  );
  assert.deepEqual(mapStreamLine('{"type":"result","subtype":"success","is_error":false}'), [{ type: "done" }]);
  assert.deepEqual(mapStreamLine('{"type":"result","is_error":true,"result":"boom"}'), [{ type: "error", message: "boom" }]);
  assert.deepEqual(mapStreamLine("not json"), []);
  assert.deepEqual(mapStreamLine('{"type":"user"}'), []);
});

test("accumulate keeps the first entrypoint so headless runs can be skipped", () => {
  const acc = newAcc();
  accumulate(acc, { type: "user", entrypoint: "sdk-cli", cwd: "D:/x", message: { content: "hi" } });
  accumulate(acc, { type: "assistant", entrypoint: "claude-desktop", message: { content: [] } });
  assert.equal(acc.entrypoint, "sdk-cli");
});
