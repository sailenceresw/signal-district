import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { registerServiceWorker } from "./pwa/device";
import "./styles.css";
import "leaflet/dist/leaflet.css";

registerServiceWorker();

const root = document.getElementById("root");
if (!root) {
  throw new Error("Signal District root element missing");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
