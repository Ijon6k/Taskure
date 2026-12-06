"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type ThemeMode = "graphite" | "dark" | "light";
export type ProjectViewMode = "board" | "overview";

interface ThemeContextType {
  theme: ThemeMode;
  accentColor: string;
  defaultProjectView: ProjectViewMode;
  setTheme: (theme: ThemeMode) => void;
  setAccentColor: (accent: string) => void;
  setDefaultProjectView: (view: ProjectViewMode) => void;
  getProjectNavUrl: (projectId: string) => string;
}

const DEFAULT_ACCENT = "#5e6ad2";

function applyAccentColorVariables(hex: string) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const normalized = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : DEFAULT_ACCENT;

  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);

  const lighten = (v: number, amt: number) => Math.min(255, Math.round(v + (255 - v) * amt));
  const darken = (v: number, amt: number) => Math.max(0, Math.round(v * (1 - amt)));

  const hoverHex = `#${lighten(r, 0.14).toString(16).padStart(2, "0")}${lighten(g, 0.14).toString(16).padStart(2, "0")}${lighten(b, 0.14).toString(16).padStart(2, "0")}`;
  const pressedHex = `#${darken(r, 0.12).toString(16).padStart(2, "0")}${darken(g, 0.12).toString(16).padStart(2, "0")}${darken(b, 0.12).toString(16).padStart(2, "0")}`;

  root.style.setProperty("--brand-accent", normalized);
  root.style.setProperty("--brand-accent-hover", hoverHex);
  root.style.setProperty("--brand-accent-pressed", pressedHex);
  root.style.setProperty("--brand-accent-subtle", `rgba(${r}, ${g}, ${b}, 0.15)`);
  root.style.setProperty("--brand-accent-glow", `rgba(${r}, ${g}, ${b}, 0.25)`);
  root.style.setProperty("--primary", normalized);
  root.style.setProperty("--ring", normalized);
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "graphite",
  accentColor: DEFAULT_ACCENT,
  defaultProjectView: "board",
  setTheme: () => {},
  setAccentColor: () => {},
  setDefaultProjectView: () => {},
  getProjectNavUrl: (id) => `/projects/${id}/board`,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("graphite");
  const [accentColor, setAccentColorState] = useState<string>(DEFAULT_ACCENT);
  const [defaultProjectView, setDefaultProjectViewState] = useState<ProjectViewMode>("board");

  useEffect(() => {
    // Restore Theme (Default to "graphite")
    const savedTheme = localStorage.getItem("kanban_theme");
    let initialTheme: ThemeMode = "graphite";

    if (savedTheme === "dark" || savedTheme === "oled") {
      initialTheme = "dark";
    } else if (savedTheme === "light") {
      initialTheme = "light";
    } else {
      initialTheme = "graphite"; // Default Graphite charcoal gray
    }

    setThemeState(initialTheme);
    document.documentElement.setAttribute("data-theme", initialTheme);

    // Restore Accent (Default to Linear indigo-lavender #5e6ad2)
    const savedAccent = localStorage.getItem("kanban_accent");
    const initialAccent = savedAccent || DEFAULT_ACCENT;
    setAccentColorState(initialAccent);
    applyAccentColorVariables(initialAccent);

    // Restore Default Project View
    const savedView = localStorage.getItem("kanban_default_project_view");
    if (savedView === "overview") {
      setDefaultProjectViewState("overview");
    } else {
      setDefaultProjectViewState("board");
    }
  }, []);

  const setTheme = useCallback((newTheme: ThemeMode) => {
    setThemeState(newTheme);
    localStorage.setItem("kanban_theme", newTheme);
    document.documentElement.setAttribute("data-theme", newTheme);
  }, []);

  const setAccentColor = useCallback((newAccent: string) => {
    setAccentColorState(newAccent);
    localStorage.setItem("kanban_accent", newAccent);
    applyAccentColorVariables(newAccent);
  }, []);

  const setDefaultProjectView = useCallback((newView: ProjectViewMode) => {
    setDefaultProjectViewState(newView);
    localStorage.setItem("kanban_default_project_view", newView);
  }, []);

  const getProjectNavUrl = useCallback((projectId: string) => {
    return defaultProjectView === "overview"
      ? `/projects/${projectId}/overview`
      : `/projects/${projectId}/board`;
  }, [defaultProjectView]);

  const value = useMemo(() => ({
    theme,
    accentColor,
    defaultProjectView,
    setTheme,
    setAccentColor,
    setDefaultProjectView,
    getProjectNavUrl,
  }), [theme, accentColor, defaultProjectView, setTheme, setAccentColor, setDefaultProjectView, getProjectNavUrl]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
