import React from "react";
import { createRoot } from "react-dom/client";
import HudOverlay from "./ui/HudOverlay";
import "./styles/themes.css";
import "./styles/app.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HudOverlay />
  </React.StrictMode>,
);
