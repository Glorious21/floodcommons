import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";
import { registerSW } from "virtual:pwa-register";
import { App } from "./app/App";
import "./app/styles.css";

function Root() {
  const [offlineReady, setOfflineReady] = useState(false);
  useEffect(() => {
    registerSW({ immediate: true });
    void navigator.serviceWorker?.ready.then(() => setOfflineReady(true));
  }, []);
  return <App offlineReady={offlineReady} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
