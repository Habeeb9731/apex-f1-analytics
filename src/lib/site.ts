import { createContext, useContext, type ReactNode } from "react";
import type { Driver, Meeting } from "@/api";

/** What every page's hero needs from the app: season and race selection, plus the race winner that sets the default colour. */
export type Site = {
  year: number;
  years: number[];
  onYearChange: (year: number) => void;
  meeting?: Meeting;
  winner?: Driver;
  grandPrixSelect: ReactNode;
  sessionSelect: ReactNode;
  /** Loading and error messages, shown above the page content. */
  status: ReactNode;
  openMenu: () => void;
};

export const SiteContext = createContext<Site | null>(null);

export function useSite() {
  const site = useContext(SiteContext);
  if (!site) throw new Error("useSite must be used within SiteContext");
  return site;
}
