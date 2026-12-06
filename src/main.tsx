/// <reference types="vite/client" />
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LauncherShell } from "./core/shell/LauncherShell";
import { registerAllModules } from "./modules";
import "./styles/index.css";

async function tryLoadLiveDiskUi(): Promise<boolean> {
  if (
    !import.meta.env.PROD ||
    typeof window === "undefined" ||
    !("__TAURI_INTERNALS__" in window) ||
    import.meta.url.startsWith("http://castui.localhost")
  ) {
    return false;
  }

  try {
    const v = Date.now();
    const probe = await fetch(`http://castui.localhost/assets/app.js?probe=${v}`, {
      cache: "no-store",
    });
    if (!probe.ok) {
      return false;
    }

    const oldLinks = Array.from(
      document.querySelectorAll('link[rel="stylesheet"]'),
    );
    const nextLink = document.createElement("link");
    nextLink.rel = "stylesheet";
    nextLink.href = `http://castui.localhost/assets/app.css?v=${v}`;

    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 250);
      nextLink.onload = () => {
        window.clearTimeout(timer);
        resolve();
      };
      nextLink.onerror = () => {
        window.clearTimeout(timer);
        resolve();
      };
      document.head.appendChild(nextLink);
    });

    for (const link of oldLinks) {
      link.remove();
    }

    await import(/* @vite-ignore */ `http://castui.localhost/assets/app.js?v=${v}`);
    return true;
  } catch {
    return false;
  }
}

async function boot(): Promise<void> {
  if (await tryLoadLiveDiskUi()) {
    return;
  }

  registerAllModules();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <LauncherShell />
    </StrictMode>,
  );
}

void boot();
