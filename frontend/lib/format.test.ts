import assert from "node:assert/strict";
import test from "node:test";

import { consumeSseBuffer, parseSseEvent } from "./sse";
import { conversationTitle } from "./text";

test("parseSseEvent reads a JSON token", () => {
  const event = parseSseEvent('event: token\ndata: {"text":"Olá"}');
  assert.equal(event.event, "token");
  assert.deepEqual(event.data, { text: "Olá" });
});

test("parseSseEvent keeps a single leading space rule", () => {
  const event = parseSseEvent("data:  spaced");
  assert.equal(event.event, "message");
  assert.equal(event.data, " spaced");
});

test("consumeSseBuffer waits for a complete frame", () => {
  const seen: string[] = [];
  const rest = consumeSseBuffer('event: meta\ndata: {"mode":"mock"}', (event) => {
    seen.push(event.event);
  });
  assert.equal(seen.length, 0);
  assert.match(rest, /meta/);
  const done = consumeSseBuffer(`${rest}\n\n`, (event) => {
    seen.push(event.event);
  });
  assert.equal(done, "");
  assert.deepEqual(seen, ["meta"]);
});

test("consumeSseBuffer splits two frames", () => {
  const names: string[] = [];
  const raw = 'event: sources\ndata: []\n\nevent: done\ndata: {"mode":"mock"}\n\n';
  const rest = consumeSseBuffer(raw, (event) => names.push(event.event));
  assert.equal(rest, "");
  assert.deepEqual(names, ["sources", "done"]);
});

test("conversationTitle collapses whitespace and cuts long text", () => {
  assert.equal(conversationTitle("  Como   funciona  "), "Como funciona");
  const long = "Como a recuperação escolhe os trechos deste projeto de portfólio";
  const title = conversationTitle(long, 24);
  assert.equal(title.endsWith("…"), true);
  assert.ok(title.length <= 24);
});
