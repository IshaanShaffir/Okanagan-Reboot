// Turns a failed /api/ai/generate-parts call into a message a seller can act on (#38).
// The route returns friendly `{ error }` JSON for the failures it expects; this covers
// everything else: a crash or platform timeout (HTML, not JSON), the connection
// dropping, or a response that doesn't match the parts contract.

export type GenerateFailure =
  | { kind: "network" }
  | { kind: "http"; status: number; body: unknown }
  | { kind: "invalid_response" };

function bodyError(body: unknown): string | null {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error: unknown }).error;
    if (typeof error === "string" && error.trim()) return error.trim();
  }
  return null;
}

export function describeGenerateFailure(failure: GenerateFailure): string {
  switch (failure.kind) {
    case "network":
      return "Couldn't reach PartCycle. Check your connection and try again.";
    case "invalid_response":
      return "The AI sent back a parts list we couldn't read. Try again.";
    case "http": {
      const fromServer = bodyError(failure.body);
      if (fromServer) return fromServer;
      if (failure.status === 401 || failure.status === 403) {
        return "Your session expired. Sign in again to continue.";
      }
      if (failure.status === 504 || failure.status === 408) {
        return "Generating parts took too long. Try again; it's usually quicker the second time.";
      }
      if (failure.status === 429 || failure.status === 503) {
        return "The AI service is busy right now. Try again in a minute.";
      }
      return "Something went wrong generating parts. Try again in a moment.";
    }
  }
}

/** Reads a response body as JSON if it is JSON, else null (HTML error pages, empty bodies). */
export async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}
