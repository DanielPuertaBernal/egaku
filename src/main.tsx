import { getCurrentWindow } from "@tauri-apps/api/window";
import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import { initTheme, onThemePreference } from "./theme/theme";

// Apply the saved appearance before the first paint to avoid a flash.
initTheme();

// Mirror it on the native window (title bar); "system" lets the OS decide.
onThemePreference((preference) => {
  try {
    void getCurrentWindow()
      .setTheme(preference === "system" ? null : preference)
      .catch(() => undefined);
  } catch {
    // Not running inside Tauri (for example in a browser preview).
  }
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
