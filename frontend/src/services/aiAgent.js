import api from "./api";

export async function queryAgent(prompt) {
  const res = await api.post("/ai/query", { prompt });
  return res.data?.answer || "";
}
