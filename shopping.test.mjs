import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
import { normalizeShoppingList, ShoppingListError } from "./shopping.mjs";

const env = { OPENAI_API_KEY: "unit-test-key", SCAN_TOKEN: "unit-test-private-access-code" };
const origin = "https://fathern8092.github.io";
const source = (id, text, name, extra = {}) => ({ id, text, name, optional: false, alternative: false, opaque: false, ...extra });
const sources = [source("s1", "2 aubergines, chopped", "aubergines"), source("s2", "1 eggplant, diced", "eggplant")];
const plan = { groups: [{ name: "aubergines", sourceIds: ["s1", "s2"] }] };
const request = (value = { sources }, options = {}) => new Request("https://worker.test/shopping-list/normalize", {
  method: "POST", headers: { "Content-Type": "application/json", ...options.headers },
  body: JSON.stringify(value), ...options
});
const completed = (value = plan) => Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(value) }] }] });

async function mockFetch(mock, body) {
  const previous = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (...args) => { calls++; return mock(...args); };
  try { return await body(() => calls); }
  finally { globalThis.fetch = previous; }
}

test("normalization makes one bounded structured Luna call, strips extra fields and returns source grouping", async () => {
  await mockFetch(async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer unit-test-key");
    assert(options.signal instanceof AbortSignal);
    const body = JSON.parse(options.body);
    assert.equal(body.model, "gpt-6-luna");
    assert.deepEqual(body.reasoning, { effort: "none" });
    assert.equal(body.store, false);
    assert.equal(body.max_output_tokens, 6000);
    assert(!Object.hasOwn(body, "tools"));
    assert.equal(body.text.format.type, "json_schema");
    assert.equal(body.text.format.strict, true);
    assert.deepEqual(body.text.format.schema.properties.groups.items.properties.sourceIds.items.enum, ["s1", "s2"]);
    assert.deepEqual(body.text.format.schema.properties.groups.items.properties.name.enum, ["aubergines", "eggplant"]);
    const sent = JSON.parse(body.input);
    assert.deepEqual(sent.sources, sources);
    return completed();
  }, async calls => {
    const enriched = sources.map(item => ({ ...item, quantity: { min: 2, max: 2 }, recipeTitle: "Not needed", url: "https://untrusted.invalid" }));
    assert.deepEqual(await normalizeShoppingList(request({ sources: enriched }), env), plan);
    assert.equal(calls(), 1);
  });
});

test("invalid and oversized input never calls the model", async () => {
  await mockFetch(() => { throw new Error("Must not call OpenAI"); }, async calls => {
    const cases = [
      null, {}, { sources: [] }, { sources: Array.from({ length: 151 }, (_, i) => source("s" + i, "onion", "onion")) },
      { sources: [sources[0], sources[0]] }, { sources: [source("", "onion", "onion")] },
      { sources: [source("s1", "x".repeat(401), "onion")] }, { sources: [source("s1", "onion", "x".repeat(121))] },
      { sources: [source("s1", "onion", "")] }, { sources: [source("s1", "onion", "onion\nnew name")] },
      { sources: [source("s1", "onion", "onion", { optional: "false" })] },
      { sources: [source("s1", "onion", "onion", { alternative: 1 })] },
      { sources: [source("s1", "onion", "onion", { opaque: "true" })] }
    ];
    for (const value of cases) await assert.rejects(normalizeShoppingList(request(value), env), error => error instanceof ShoppingListError && error.status === 400);
    await assert.rejects(normalizeShoppingList(request({ sources }, { headers: { "Content-Type": "text/plain" } }), env), error => error.status === 415);
    await assert.rejects(normalizeShoppingList(new Request("https://worker.test/shopping-list/normalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" }), env), error => error.status === 400);
    await assert.rejects(normalizeShoppingList(request({ sources }, { headers: { "Content-Type": "application/json", "Content-Length": "65537" } }), env), error => error.status === 413);
    const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(40000)); controller.enqueue(new Uint8Array(40000)); controller.close(); } });
    const streamed = new Request("https://worker.test/shopping-list/normalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: stream, duplex: "half" });
    await assert.rejects(normalizeShoppingList(streamed, env), error => error.status === 413);
    await assert.rejects(normalizeShoppingList(request(), {}), error => error.status === 503);
    assert.equal(calls(), 0);
  });
});

test("model cannot omit, duplicate or invent source IDs, labels or quantities", async () => {
  const invalidPlans = [
    { groups: [] },
    { groups: [{ name: "aubergines", sourceIds: ["s1"] }] },
    { groups: [{ name: "aubergines", sourceIds: ["s1", "s1", "s2"] }] },
    { groups: [{ name: "aubergines", sourceIds: ["s1", "s2", "invented"] }] },
    { groups: [{ name: "onions", sourceIds: ["s1", "s2"] }] },
    { groups: [{ name: "3 aubergines", sourceIds: ["s1", "s2"] }] },
    { groups: [{ name: "", sourceIds: ["s1", "s2"] }] },
    { groups: [{ name: "aubergines", sourceIds: ["s1"] }, { name: "aubergines", sourceIds: ["s2"] }] },
    { groups: [{ name: "aubergines", sourceIds: ["s1", "s2"], quantity: 3 }] },
    { groups: [{ name: "aubergines", sourceIds: ["s1", "s2"] }], extra: true }
  ];
  for (const value of invalidPlans) {
    await mockFetch(async () => completed(value), async calls => {
      await assert.rejects(normalizeShoppingList(request(), env), error => error.status === 502);
      assert.equal(calls(), 1);
    });
  }
});

test("optional, alternative and opaque ingredients stay singleton even if the model proposes a merge", async () => {
  for (const flag of ["optional", "alternative", "opaque"]) {
    await mockFetch(async () => completed(), async () => {
      const values = [{ ...sources[0], [flag]: true }, sources[1]];
      await assert.rejects(normalizeShoppingList(request({ sources: values }), env), error => error.status === 502);
    });
    await mockFetch(async () => completed({ groups: sources.map(item => ({ name: item.name, sourceIds: [item.id] })) }), async () => {
      const values = [{ ...sources[0], [flag]: true }, sources[1]];
      assert.equal((await normalizeShoppingList(request({ sources: values }), env)).groups.length, 2);
    });
  }
});

test("opaque ingredient quantities retain their whole source name in the model request and result", async () => {
  const values = [source("s1", "2 pints milk", "2 pints milk", { opaque: true }), source("s2", "300 ml milk", "milk")];
  const safePlan = { groups: values.map(item => ({ name: item.name, sourceIds: [item.id] })) };
  await mockFetch(async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.deepEqual(JSON.parse(body.input).sources, values);
    assert.match(body.instructions, /opaque must be in its own singleton group/);
    return completed(safePlan);
  }, async calls => {
    assert.deepEqual(await normalizeShoppingList(request({ sources: values }), env), safePlan);
    assert.equal(calls(), 1);
  });
});

test("incomplete, refused, malformed and overlarge model responses are rejected safely", async () => {
  const outputs = [
    () => Response.json({ status: "incomplete", output: [] }),
    () => Response.json({ status: "completed", output: [{ content: [{ type: "refusal", refusal: "No" }] }] }),
    () => Response.json({ status: "completed", output: [{ content: [{ type: "output_text", text: "{" }] }] }),
    () => new Response("{"),
    () => new Response("x".repeat(256 * 1024 + 1)),
    () => Response.json({ status: "completed", output: [{ content: [{ type: "output_text", text: JSON.stringify(plan) }, { type: "output_text", text: JSON.stringify(plan) }] }] })
  ];
  for (const output of outputs) await mockFetch(async () => output(), async () => {
    await assert.rejects(normalizeShoppingList(request(), env), error => error.status === 502 && !error.message.includes("unit-test-key"));
  });
});

test("upstream limits, authorization errors, timeout and network failure never leak internals or retry", async () => {
  for (const [status, expected] of [[429, 429], [401, 502], [403, 502], [500, 502]]) {
    await mockFetch(async () => new Response("Private upstream diagnostic", { status }), async calls => {
      await assert.rejects(normalizeShoppingList(request(), env), error => error.status === expected && !error.message.includes("Private"));
      assert.equal(calls(), 1);
    });
  }
  for (const error of [new DOMException("private diagnostics", "TimeoutError"), new DOMException("private diagnostics", "AbortError"), new Error("unit-test-key private diagnostics")]) {
    await mockFetch(async () => { throw error; }, async calls => {
      await assert.rejects(normalizeShoppingList(request(), env), result => result.status === (error.name === "Error" ? 502 : 504) && !result.message.includes("private diagnostics") && !result.message.includes("unit-test-key"));
      assert.equal(calls(), 1);
    });
  }
});

test("Worker route preserves authentication, CORS and connection compatibility", async () => {
  await mockFetch(async () => completed(), async calls => {
    const auth = { "Content-Type": "application/json", Origin: origin, Authorization: "Bearer " + env.SCAN_TOKEN };
    const unauthorized = await worker.fetch(request({ sources }, { headers: { "Content-Type": "application/json", Origin: origin } }), env);
    assert.equal(unauthorized.status, 401);
    const badOrigin = await worker.fetch(request({ sources }, { headers: { ...auth, Origin: "https://untrusted.invalid" } }), env);
    assert.equal(badOrigin.status, 403);
    const wrongMethod = await worker.fetch(new Request("https://worker.test/shopping-list/normalize", { headers: auth }), env);
    assert.equal(wrongMethod.status, 405);
    const connection = await worker.fetch(new Request("https://worker.test/connection", { headers: auth }), env);
    assert.deepEqual(await connection.json(), { ready: true, shoppingList: true });
    assert.equal(calls(), 0);
    const reply = await worker.fetch(request({ sources }, { headers: auth }), env);
    assert.equal(reply.status, 200);
    assert.equal(reply.headers.get("Access-Control-Allow-Origin"), origin);
    assert.equal(reply.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await reply.json(), plan);
    assert.equal(calls(), 1);
    const preflight = await worker.fetch(new Request("https://worker.test/shopping-list/normalize", { method: "OPTIONS", headers: { Origin: origin } }), env);
    assert.equal(preflight.status, 204);
    assert.equal(calls(), 1);
  });
});
