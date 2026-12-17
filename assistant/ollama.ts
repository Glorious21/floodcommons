// Talks to a model running on this computer through Ollama. It never calls any other address.
export const OLLAMA_URL = "http://localhost:11434";
export const DEFAULT_MODEL = "qwen3:4b";

export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}
/** Sends messages and returns the model's reply as text that follows the JSON schema. */
export type Ask = (messages: Message[], schema: object) => Promise<string>;

export async function listModels(signal?: AbortSignal): Promise<string[]> {
  const response = await fetch(`${OLLAMA_URL}/api/tags`, { signal });
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`);
  const body = (await response.json()) as { models: { name: string }[] };
  return body.models.map((model) => model.name);
}

export function askOllama(model = DEFAULT_MODEL, signal?: AbortSignal): Ask {
  return async (messages, schema) => {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      signal,
      body: JSON.stringify({
        model,
        messages,
        format: schema,
        stream: false,
        think: false,
        keep_alive: "10m",
        options: { temperature: 0, seed: 1, num_ctx: 4096, num_predict: 700 },
      }),
    });
    if (!response.ok) throw new Error(`Ollama answered ${response.status}: ${await response.text()}`);
    return ((await response.json()) as { message: { content: string } }).message.content;
  };
}
