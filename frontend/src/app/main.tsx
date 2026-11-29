import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ToastProvider } from "../components/Toast/Toast";
import "../styles/theme.css";
import "../styles/index.css";
import "../components/Tag/Tag.css";
import { initTheme } from "../utils/theme";

initTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
