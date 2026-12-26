import type { CSSProperties, ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search } from "lucide-react";
import type { Driver } from "@/api";
import { teamColor } from "@/api";
import { artworkFor, usePortrait, type Car } from "@/lib/grid-2026";
import { lang, setLang, t, nameOf, type Text } from "@/lib/i18n";
import { useSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TeamLogo } from "@/components/widgets";
import "./site.css";

export const titleCase = (s: string) => s.toLowerCase().replace(/(^|[-\s])\p{L}/gu, (c) => c.toUpperCase());
export const lastName = (d?: Driver) => (d ? titleCase(d.full_name.split(" ").slice(1).join(" ") || d.full_name) : "—");
export const teamStyle = (color: string, other?: string) => ({ "--team": color, "--team-b": other ?? color }) as CSSProperties;

const major: [Text, string][] = [["Home", "/"], ["Races", "/race"], ["Drivers", "/drivers"]];
const minor: [Text, string][] = [["Garage", "/garage"], ["Standings", "/standings"], ["Telemetry", "/telemetry"], ["Strategy", "/strategy"]];

export function SiteNav() {
  const { year, years, onYearChange, openMenu } = useSite();
  const { pathname } = useLocation();
  const link = ([name, path]: [Text, string]) => (
    <Link key={path} to={path} aria-current={pathname === path ? "page" : undefined}>
      {t(name)}
    </Link>
  );
  return (
    <nav className="hh-nav" aria-label={t("Primary")}>
      <Link to="/" className="hh-logo" aria-label={t("APEX home")}>
        <Logo />
      </Link>
      <div className="hh-links">{major.map(link)}</div>
      <div className="hh-links hh-links-minor">{minor.map(link)}</div>
      <div className="hh-tools">
        <Link to="/drivers" aria-label={t("Find a driver")} className="hh-search">
          <Search />
        </Link>
        <Select value={String(year)} onValueChange={(v) => onYearChange(Number(v))}>
          <SelectTrigger aria-label={t("Select season")} className="hh-season">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {t("{year} season", { year: y })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <LangToggle />
        <ThemeToggle />
        <button type="button" className="hh-menu" aria-label={t("Open menu")} onClick={openMenu}>
          <span />
          <span />
        </button>
      </div>
    </nav>
  );
}

/** Shows the language it switches to, named in that language. */
export function LangToggle() {
  const german = lang() === "de";
  return (
    <button type="button" className="hh-lang" lang={german ? "en" : "de"} aria-label={german ? "Switch to English" : "Auf Deutsch umschalten"} title={german ? "English" : "Deutsch"} onClick={() => setLang(german ? "en" : "de")}>
      {german ? "EN" : "DE"}
    </button>
  );
}

export type HeroStat = { label: string; value: ReactNode };

/** The shared page frame: a team-coloured hero carrying the navigation, then the page content. */
export function PageShell({
  title,
  lead,
  team,
  teamB,
  stats,
  art,
  controls,
  context = "session",
  variant,
  hero,
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  /** Hex colour; defaults to the selected race's winning team. */
  team?: string;
  teamB?: string;
  stats?: HeroStat[];
  art?: ReactNode;
  controls?: ReactNode;
  /** Which of the app-wide pickers the page needs. */
  context?: "session" | "race" | "none";
  variant?: "duel" | "tall";
  hero?: ReactNode;
  children: ReactNode;
}) {
  const site = useSite();
  return (
    <div className="themed" style={teamStyle(team ?? teamColor(site.winner), teamB)}>
      <section className={cn("ph", variant && `ph-${variant}`)}>
        <div className="ph-panel">
          <SiteNav />
          <div className="ph-copy">
            <h1>{title}</h1>
            <p>{lead ?? [site.meeting && nameOf(site.meeting.meeting_name), t("{year} season", { year: site.year })].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="ph-controls">
            {context !== "none" && site.grandPrixSelect}
            {context === "session" && site.sessionSelect}
            {controls}
          </div>
          {hero}
          {stats && (
            <dl className="ph-stats">
              {stats.map((s) => (
                <div key={s.label}>
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {art && <div className="ph-art">{art}</div>}
        </div>
      </section>
      <main className="page-body">
        {site.status}
        {children}
      </main>
    </div>
  );
}

export function Person({ driver, className }: { driver?: Driver; className?: string }) {
  const { year } = useSite();
  const { src, onError, kind } = usePortrait(driver, year);
  if (!driver || !src) return null;
  return <img key={src} src={src} alt={titleCase(driver.full_name)} onError={onError} className={cn("person", kind && `person-${kind}`, className)} />;
}

/** First driver in front, the next two behind. */
export function Podium({ drivers }: { drivers: (Driver | undefined)[] }) {
  return (
    <div className="podium">
      <Person driver={drivers[1]} className="person-left" />
      <Person driver={drivers[2]} className="person-right" />
      <Person driver={drivers[0]} className="person-front" />
    </div>
  );
}

/** The team's car, or the driver when there is no car artwork for the season. */
export function CarArt({ driver }: { driver?: Driver }) {
  const { year } = useSite();
  const { car, sideOn } = artworkFor(driver, year);
  if (!car) return <Podium drivers={[driver]} />;
  return <img key={car} src={car} alt={t("{team} car", { team: driver?.team_name })} className={cn("ph-car", sideOn && "ph-car-side")} />;
}

/** A driver on a team-coloured card, head breaking out of the top edge. */
export function DriverTile({ driver, eyebrow, children, action }: { driver: Driver; eyebrow?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const [first, ...rest] = titleCase(driver.full_name).split(" ");
  return (
    <article className="tile" style={teamStyle(teamColor(driver))}>
      <span aria-hidden className="tile-number">
        {driver.driver_number}
      </span>
      <div className="tile-art">
        <Person driver={driver} />
      </div>
      {action && <div className="tile-action">{action}</div>}
      <div className="tile-copy">
        <TeamLogo team={driver.team_name} white className="tile-logo" />
        <p>{eyebrow ?? driver.team_name}</p>
        <h3>
          {rest.length > 0 && <span>{first}</span>}
          {rest.join(" ") || first}
        </h3>
        {children}
      </div>
    </article>
  );
}

/** Studio poster: the team's name, huge, with its car parked in front. */
export function TeamPoster({ car, position, points, drivers }: { car: Car; position: number; points: number; drivers: string[] }) {
  const name = car.team.replace(/ (Racing|F1 Team)$/, "");
  return (
    <Link to={`/garage?car=${car.image}`} className="poster" style={{ ...teamStyle(car.colour), "--letters": Math.max(6, name.length) } as CSSProperties}>
      <div className="poster-top">
        <span>P{position}</span>
        <TeamLogo team={car.team} />
        <span>{t("{n} pts", { n: points })}</span>
      </div>
      <h3>{name}</h3>
      <img src={`/home/cars/${car.image}.webp`} alt={`${car.team} ${car.chassis}`} loading="lazy" />
      <p>{drivers.join(" & ")}</p>
    </Link>
  );
}
