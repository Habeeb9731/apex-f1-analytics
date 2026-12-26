import { useSyncExternalStore } from "react";
import { compare } from "@/lib/de/compare";
import { credits } from "@/lib/de/credits";
import { garage } from "@/lib/de/garage";
import { names } from "@/lib/de/names";
import { races } from "@/lib/de/races";
import { shell } from "@/lib/de/shell";
import { standings } from "@/lib/de/standings";

// The English text in the code is the key; src/lib/de holds the German for each, once. A missing one is a type error.
const german = { ...shell, ...races, ...standings, ...compare, ...garage, ...credits };
export type Text = keyof typeof german;
export type Lang = "en" | "de";

const STORAGE_KEY = "apex-lang";

/** The visitor's own choice if they made one, otherwise the browser's language. English unless that is German. */
function detect(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "de") return stored;
  } catch {}
  return /^de\b/i.test(navigator.language) ? "de" : "en";
}

let current = detect();
const listeners = new Set<() => void>();
const markPage = () => {
  document.documentElement.lang = current;
  document.title = t("APEX — F1 Analytics");
};
markPage();

export const lang = () => current;
export const locale = () => (current === "de" ? "de-DE" : "en-GB");

export function setLang(next: Lang) {
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {}
  markPage();
  listeners.forEach((f) => f());
}

/** Re-renders the caller, and so everything below it, when the language changes. App calls this once for the whole site. */
export function useLang() {
  return useSyncExternalStore((f) => {
    listeners.add(f);
    return () => listeners.delete(f);
  }, lang);
}

/** Text in the current language. `{name}` is replaced by `values.name`. Call it while rendering, not at module level. */
export function t(text: Text, values: Record<string, string | number | null | undefined> = {}) {
  const found: string = current === "de" ? german[text] : text;
  return found.replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key] ?? "—") : all));
}

/** A number for reading, with the language's decimal mark. `digits` fixes the number of decimals. */
export const num = (value: number, digits?: number) => {
  const text = digits == null ? String(value) : value.toFixed(digits);
  return current === "de" ? text.replace(".", ",") : text;
};

/** German puts a space before °C, % and s; English does not here. */
export const unit = (value: string | number, sign: string) => `${value}${current === "de" ? "\u00a0" : ""}${sign}`;
export const secs = (value: number, digits: number) => unit(num(value, digits), "s");

/** Names that arrive in the data: countries, Grands Prix, sessions, tyres. Unknown ones stay as they are. */
export const nameOf = (name: string): string => (current === "de" ? (names[name] ?? name) : name);

/** "Australian Grand Prix" → "Australian", "Australien". */
export const shortRace = (name: string) => {
  const short = name.replace(/ Grand Prix$/, "");
  return current === "de" ? (names[short] ?? short) : short;
};
