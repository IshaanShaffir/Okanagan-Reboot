import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

// Server-side only — never import this from a client component. The key never
// leaves the server; nothing here is exposed to the browser.
export function getGeminiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return cachedClient;
}
