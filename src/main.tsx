import { LocaleProvider } from "./lib/locale";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/themes.css";
import "./styles/app.css";
import "./styles/cities.css";
import { isPickerOnlyCity } from "./lib/cities";

// Cached navigation can serve the app shell without contacting the Worker.
if (isPickerOnlyCity(new URLSearchParams(location.search).get("city"))) {
  history.replaceState(null, "", "/");
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LocaleProvider><App /></LocaleProvider>
  </React.StrictMode>,
);
