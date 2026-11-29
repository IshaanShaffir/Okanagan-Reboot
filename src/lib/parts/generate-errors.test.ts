import { describe, expect, it } from "vitest";
import { describeGenerateFailure, readJsonBody } from "./generate-errors";

describe("describeGenerateFailure", () => {
  it("passes through the route's own friendly message", () => {
    expect(
      describeGenerateFailure({ kind: "http", status: 503, body: { error: "The AI service is busy right now, try again in a minute." } })
    ).toBe("The AI service is busy right now, try again in a minute.");
    expect(describeGenerateFailure({ kind: "http", status: 422, body: { error: "VIN not recognised" } })).toBe(
      "VIN not recognised"
    );
  });

  it.each([
    [504, /took too long/],
    [408, /took too long/],
    [503, /busy/],
    [429, /busy/],
    [401, /Sign in again/],
    [500, /Something went wrong/],
  ])("falls back to a status-specific message for %i with no JSON body", (status, expected) => {
    expect(describeGenerateFailure({ kind: "http", status, body: null })).toMatch(expected);
  });

  it("ignores blank or non-string error fields", () => {
    expect(describeGenerateFailure({ kind: "http", status: 500, body: { error: "  " } })).toMatch(/Something went wrong/);
    expect(describeGenerateFailure({ kind: "http", status: 500, body: { error: 42 } })).toMatch(/Something went wrong/);
  });

  it("explains network failures and unreadable responses", () => {
    expect(describeGenerateFailure({ kind: "network" })).toMatch(/connection/);
    expect(describeGenerateFailure({ kind: "invalid_response" })).toMatch(/couldn't read/);
  });
});

describe("readJsonBody", () => {
  it("parses JSON and returns null for HTML or empty bodies instead of throwing", async () => {
    expect(await readJsonBody(new Response('{"error":"nope"}'))).toEqual({ error: "nope" });
    expect(await readJsonBody(new Response("<html>504 Gateway Timeout</html>"))).toBeNull();
    expect(await readJsonBody(new Response(""))).toBeNull();
  });
});
