import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { ToastProvider } from "./components/Toast/Toast";
import "./styles/theme.css";
import "./styles/index.css";
import "./components/Tag/Tag.css";
import { initTheme } from "./theme";

initTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
