// Browser entry point: mounts the React app into <div id="root"> in index.html.
// StrictMode runs extra checks in development (e.g. effects run twice) to catch bugs early.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./core/fonts.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error('index.html is missing <div id="root">');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
