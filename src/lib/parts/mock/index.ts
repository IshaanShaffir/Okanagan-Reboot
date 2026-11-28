import { AiPartsResponseSchema, type AiPartsResponse } from "../schema";
import hondaCivic2015Json from "./honda-civic-2015.json";

// Mock AI parts responses for building UI (#20) before the real route (#25) exists.
// Parsed through the schema at import time, so a mock that drifts from the contract
// fails loudly instead of rendering wrong data.

export const MOCK_PARTS_HONDA_CIVIC_2015: AiPartsResponse =
  AiPartsResponseSchema.parse(hondaCivic2015Json);
