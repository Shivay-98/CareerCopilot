import { GoogleGenerativeAI } from '@google/generative-ai';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

/**
 * The Gemini client is initialised once at module load time using the API
 * key from the environment. We export a factory function (`getModel`) rather
 * than the raw client so callers can request different model variants later
 * without touching every call site.
 *
 * We use `gemini-1.5-flash` (not `gemini-1.5-pro`) by default:
 * - Flash has a larger context window relative to cost.
 * - Resume text (typically 2–5 KB) + a short prompt fits comfortably.
 * - Latency matters here — the user is waiting for questions to appear.
 */
const genAI = new GoogleGenerativeAI(requireEnv('GEMINI_API_KEY'));

export function getGeminiModel(model = 'gemini-1.5-flash') {
  return genAI.getGenerativeModel({ model });
}
