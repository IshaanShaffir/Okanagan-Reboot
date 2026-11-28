import Anthropic from "@anthropic-ai/sdk";

let cachedClient: Anthropic | null = null;

// Server-side only — never import this from a client component. The key never
// leaves the server; nothing here is exposed to the browser.
export function getAnthropicClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  if (!cachedClient) {
    cachedClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return cachedClient;
}
