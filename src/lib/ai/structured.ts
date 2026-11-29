import "server-only";
import { ZodError } from "zod";
import { AiProviderError, type ChatClient, type ChatMessage } from "./client";

// Asking a model for JSON that satisfies a Zod schema, with the two kinds of retry
// that matter: transient provider failures (overload, rate limit, timeout) and
// shape failures (valid JSON, wrong contents — hand the model its own output back).
//
// Lifted from the pattern #68 established in generate-parts.ts so the valuation
// route (#35) doesn't reinvent it. generate-parts.ts still has its own copy; it
// could adopt this later, which is a refactor rather than a fix.

/** Transient-failure attempts per model call. */
const MAX_TRANSIENT_ATTEMPTS = 3;
const BACKOFF_MS = [1_000, 3_000];
/** Shape-correction rounds: the first ask, then one chance to fix it. */
const MAX_SHAPE_ATTEMPTS = 2;
/** A call that hasn't answered by now is treated as failed and retried. */
const CALL_TIMEOUT_MS = 40_000;
/** Stay inside the route's maxDuration. */
const TOTAL_BUDGET_MS = 55_000;

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface StructuredRequest<T> {
  client: ChatClient;
  model: string;
  system: string;
  prompt: string;
  /** Name for the response_format schema, e.g. "vehicle_valuation". */
  schemaName: string;
  /** JSON Schema sent for constrained decoding. */
  jsonSchema: Record<string, unknown>;
  /** Throws (a ZodError, typically) when the parsed JSON is wrong. */
  validate: (value: unknown) => T;
  maxOutputTokens?: number;
  reasoningEffort?: "low" | "medium" | "high";
  callTimeoutMs?: number;
  totalBudgetMs?: number;
  /** Injected in tests so backoff doesn't actually wait. */
  sleep?: (ms: number) => Promise<void>;
}

function describeError(error: unknown): string {
  return error instanceof ZodError ? error.message : String(error);
}

/** Some models still wrap JSON in ```json fences despite being told not to. */
export function stripCodeFences(text: string): string {
  const match = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : text;
}

async function completeWithRetry(
  request: StructuredRequest<unknown>,
  messages: ChatMessage[],
  sessionId: string,
  deadline: number,
  sleep: (ms: number) => Promise<void>
): Promise<string> {
  const callTimeout = request.callTimeoutMs ?? CALL_TIMEOUT_MS;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_TRANSIENT_ATTEMPTS; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 1_000) break;

    try {
      return await request.client.complete({
        model: request.model,
        messages,
        jsonSchema: { name: request.schemaName, schema: request.jsonSchema },
        maxTokens: request.maxOutputTokens,
        reasoningEffort: request.reasoningEffort,
        sessionId,
        signal: AbortSignal.timeout(Math.min(callTimeout, remaining)),
      });
    } catch (error) {
      lastError = error;
      const retryable = error instanceof AiProviderError && error.retryable;
      if (!retryable || attempt === MAX_TRANSIENT_ATTEMPTS) throw error;

      const base = BACKOFF_MS[attempt - 1] ?? BACKOFF_MS[BACKOFF_MS.length - 1];
      const wait = base + Math.floor(Math.random() * 500);
      if (Date.now() + wait >= deadline) throw error;
      await sleep(wait);
    }
  }

  throw lastError ?? new AiProviderError("AI request ran out of time", null, true);
}

export async function completeStructured<T>(request: StructuredRequest<T>): Promise<T> {
  const sleep = request.sleep ?? defaultSleep;
  const deadline = Date.now() + (request.totalBudgetMs ?? TOTAL_BUDGET_MS);
  // One provider session per logical request, shared by its retries.
  const sessionId = crypto.randomUUID();
  const messages: ChatMessage[] = [
    { role: "system", content: request.system },
    { role: "user", content: request.prompt },
  ];

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_SHAPE_ATTEMPTS; attempt++) {
    const text = await completeWithRetry(
      request as StructuredRequest<unknown>,
      messages,
      sessionId,
      deadline,
      sleep
    );

    try {
      return request.validate(JSON.parse(stripCodeFences(text)));
    } catch (error) {
      lastError = error;

      if (attempt < MAX_SHAPE_ATTEMPTS) {
        messages.push({ role: "assistant", content: text });
        messages.push({
          role: "user",
          content: `That response didn't match the required shape: ${describeError(
            error
          )}. Respond again with corrected JSON matching the schema exactly.`,
        });
      }
    }
  }

  throw new Error(
    `AI request failed after ${MAX_SHAPE_ATTEMPTS} attempts: ${describeError(lastError)}`
  );
}
