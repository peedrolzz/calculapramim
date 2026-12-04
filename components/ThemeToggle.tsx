"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";

const THEME_KEY = "calculapramim:theme";

type Listener = () => void;

const listeners = new Set<Listener>();

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";
}

function getServerSnapshot(): boolean {
  return false;
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = () => {
    const next = !getSnapshot();
    document.documentElement.dataset.theme = next ? "dark" : "light";
    listeners.forEach((listener) => listener());
    try {
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      void 0;
    }
  };

  return (
    <button
      type="button"
      className="icon-btn !h-8 !w-8"
      onClick={toggle}
      aria-label={dark ? "Ativar modo claro" : "Ativar modo escuro"}
      title={dark ? "Modo claro" : "Modo escuro"}
    >
      {dark ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
    </button>
  );
}
