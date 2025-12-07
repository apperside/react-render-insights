import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { init } from "@react-render-insights/core";
import "@react-render-insights/core/dist/styles.css";
import App from "./App.tsx";
import "./index.css";

init({
  enabled: true,
  showToolbar: true,
  highlightRenders: true,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
  