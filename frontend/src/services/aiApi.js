import api from "./api";

/**
 * Sends a natural language question to the backend AI Query Agent.
 * Backend returns:
 * {
 *   summary: string,
 *   table?: { columns: string[], rows: any[][] },
 *   raw?: any
 * }
 */
export async function askAIQueryAgent(prompt) {
  const res = await api.post("/ai/query", { prompt });
  return res.data;
}
