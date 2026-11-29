import "server-only";

// Minimal chat-completions client for OpenCode Go (OpenAI-compatible API).
// Kept provider-neutral (`ChatClient`) so generate-parts.ts and its tests don't
// depend on any vendor SDK.
//
// Env (server-side only, never NEXT_PUBLIC_):
//   OPENCODE_API_KEY   OpenCode Console → Account → Personal API keys (Go workspace)
//   OPENCODE_MODEL     optional, defaults to glm-5.3-flash
//   OPENCODE_BASE_URL  optional, defaults to https://opencode.ai/inference/go

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  /** JSON Schema the response must follow (sent as response_format: json_schema). */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
  /**
   * Sent as x-opencode-session, which Go requires. Keep it stable for one logical
   * conversation (e.g. a generation plus its corrective retries).
   */
  sessionId?: string;
  /** Cap on generated tokens (max_tokens). */
  maxTokens?: number;
  /** OpenAI-style reasoning_effort; "low" stops models spending the budget thinking. */
  reasoningEffort?: "low" | "medium" | "high";
  signal?: AbortSignal;
}

export interface ChatClient {
  /** Returns the assistant message text. */
  complete(request: ChatRequest): Promise<string>;
}

/** A provider failure. `retryable` = worth trying again (overload, rate limit, timeout). */
export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly retryable: boolean
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

const DEFAULT_BASE_URL = "https://opencode.ai/inference/go";
// OpenCode asks clients to identify themselves rather than use a generic SDK name.
const USER_AGENT = "PartCycle/0.1 (+https://okanagan-reboot.vercel.app)";
const RETRYABLE_STATUSES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);

type ChatCompletionResponse = {
  choices?: { message?: { content?: string | null } }[];
};

export function createOpenCodeClient(
  apiKey = process.env.OPENCODE_API_KEY,
  baseUrl = process.env.OPENCODE_BASE_URL ?? DEFAULT_BASE_URL,
  fetchImpl: typeof fetch = fetch
): ChatClient {
  if (!apiKey) {
    throw new Error("OPENCODE_API_KEY is not set");
  }
  const url = `${baseUrl.replace(/\/$/, "")}/openai/v1/chat/completions`;

  // Some models reject strict JSON-schema output; if one does, fall back to plain
  // JSON mode for the rest of this process (the prompt + Zod still enforce shape).
  let schemaUnsupported = false;

  async function post(body: Record<string, unknown>, sessionId: string, signal?: AbortSignal) {
    try {
      return await fetchImpl(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
          "x-opencode-session": sessionId,
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      throw new AiProviderError(
        timedOut ? "AI request timed out" : `AI request failed: ${String(error)}`,
        null,
        true
      );
    }
  }

  return {
    async complete({
      model,
      messages,
      jsonSchema,
      sessionId = crypto.randomUUID(),
      maxTokens,
      reasoningEffort,
      signal,
    }) {
      const base = {
        model,
        messages,
        temperature: 0.2,
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
      };
      const withFormat = (useSchema: boolean) => ({
        ...base,
        response_format:
          useSchema && jsonSchema
            ? { type: "json_schema", json_schema: { ...jsonSchema, strict: true } }
            : { type: "json_object" },
      });

      let response = await post(withFormat(!schemaUnsupported), sessionId, signal);

      if (response.status === 400 && jsonSchema && !schemaUnsupported) {
        const text = await response.text();
        if (/response_format|json_schema|schema/i.test(text)) {
          schemaUnsupported = true;
          response = await post(withFormat(false), sessionId, signal);
        } else {
          throw new AiProviderError(`AI request rejected (400): ${text.slice(0, 300)}`, 400, false);
        }
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new AiProviderError(
          `AI request failed (${response.status}): ${text.slice(0, 300)}`,
          response.status,
          RETRYABLE_STATUSES.has(response.status)
        );
      }

      const data = (await response.json()) as ChatCompletionResponse;
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim() === "") {
        throw new AiProviderError("AI response had no message content", response.status, true);
      }
      return content;
    },
  };
}

let cachedClient: ChatClient | null = null;

export function getAiClient(): ChatClient {
  cachedClient ??= createOpenCodeClient();
  return cachedClient;
}
