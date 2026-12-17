import { useCallback, useEffect, useState } from "react";
import { DEFAULT_MODEL, listModels } from "../../assistant/ollama";

export type AssistantState = "off" | "checking" | "ready" | "no-model";

// After one successful connection, later pages in the same visit connect again by themselves.
let mayLook = ["localhost", "127.0.0.1"].includes(window.location.hostname);

/**
 * Finds out whether the local model is running. The published website never looks by itself:
 * it waits for the person to press "Connect".
 */
export function useAssistant() {
  const [state, setState] = useState<AssistantState>(mayLook ? "checking" : "off");
  const connect = useCallback(async () => {
    setState("checking");
    try {
      const models = await listModels(AbortSignal.timeout(8000));
      mayLook = true;
      setState(models.includes(DEFAULT_MODEL) ? "ready" : "no-model");
    } catch {
      setState("off");
    }
  }, []);
  useEffect(() => {
    if (mayLook) void connect();
  }, [connect]);
  return { state, connect };
}
