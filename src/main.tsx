import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/themes.css";
import "./styles/app.css";
import "./styles/cities.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
