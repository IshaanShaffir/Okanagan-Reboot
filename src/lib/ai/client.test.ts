import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { AiProviderError, createOpenCodeClient } from "./client";

const BASE = "https://opencode.test/inference/go";
const SCHEMA = { name: "parts_inventory", schema: { type: "object" } };
const MESSAGES = [{ role: "user" as const, content: "hi" }];

function reply(status: number, body: unknown) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const ok = (content: string | null) => reply(200, { choices: [{ message: { content } }] });

function fakeFetch(...responses: (Response | Error)[]) {
  const fn = vi.fn<typeof fetch>();
  for (const r of responses) {
    if (r instanceof Error) fn.mockRejectedValueOnce(r);
    else fn.mockResolvedValueOnce(r);
  }
  return fn;
}

describe("createOpenCodeClient", () => {
  it("refuses to start without an API key", () => {
    expect(() => createOpenCodeClient("", BASE)).toThrow(/OPENCODE_API_KEY/);
  });

  it("posts an OpenAI-style chat completion and returns the message text", async () => {
    const fetchImpl = fakeFetch(ok('{"parts":[]}'));
    const client = createOpenCodeClient("test-key", BASE, fetchImpl);

    const text = await client.complete({
      model: "glm-5.3-flash",
      messages: MESSAGES,
      jsonSchema: SCHEMA,
      maxTokens: 4000,
      reasoningEffort: "low",
    });

    expect(text).toBe('{"parts":[]}');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(`${BASE}/openai/v1/chat/completions`);
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-key");
    expect(headers["User-Agent"]).toMatch(/^PartCycle\//);
    expect(headers["x-opencode-session"]).toMatch(/^[0-9a-f-]{36}$/);
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("glm-5.3-flash");
    expect(body.messages).toEqual(MESSAGES);
    expect(body.max_tokens).toBe(4000);
    expect(body.reasoning_effort).toBe("low");
    expect(body.response_format).toEqual({
      type: "json_schema",
      json_schema: { ...SCHEMA, strict: true },
    });
  });

  it("falls back to json_object mode when the model rejects json_schema, and remembers it", async () => {
    const fetchImpl = fakeFetch(
      reply(400, { error: { message: "response_format json_schema is not supported for this model" } }),
      ok('{"parts":[]}'),
      ok('{"parts":[]}')
    );
    const client = createOpenCodeClient("test-key", BASE, fetchImpl);

    await client.complete({ model: "m", messages: MESSAGES, jsonSchema: SCHEMA });
    await client.complete({ model: "m", messages: MESSAGES, jsonSchema: SCHEMA });

    const formats = fetchImpl.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).response_format.type);
    expect(formats).toEqual(["json_schema", "json_object", "json_object"]);
  });

  it("marks overload / rate-limit statuses as retryable", async () => {
    for (const status of [429, 503]) {
      const client = createOpenCodeClient("k", BASE, fakeFetch(reply(status, "busy")));
      await expect(client.complete({ model: "m", messages: MESSAGES })).rejects.toMatchObject({
        status,
        retryable: true,
      });
    }
  });

  it("marks auth errors as permanent", async () => {
    const client = createOpenCodeClient("k", BASE, fakeFetch(reply(401, "bad key")));
    await expect(client.complete({ model: "m", messages: MESSAGES })).rejects.toMatchObject({
      status: 401,
      retryable: false,
    });
  });

  it("turns timeouts and network failures into retryable errors", async () => {
    const timeout = new DOMException("The operation timed out.", "TimeoutError");
    const client = createOpenCodeClient("k", BASE, fakeFetch(timeout, new TypeError("fetch failed")));

    const first = await client.complete({ model: "m", messages: MESSAGES }).catch((e) => e);
    const second = await client.complete({ model: "m", messages: MESSAGES }).catch((e) => e);

    expect(first).toBeInstanceOf(AiProviderError);
    expect(first.message).toMatch(/timed out/);
    expect(first.retryable).toBe(true);
    expect(second.retryable).toBe(true);
  });

  it("treats an empty message as a retryable failure", async () => {
    const client = createOpenCodeClient("k", BASE, fakeFetch(ok(null)));
    await expect(client.complete({ model: "m", messages: MESSAGES })).rejects.toMatchObject({
      retryable: true,
    });
  });
});
