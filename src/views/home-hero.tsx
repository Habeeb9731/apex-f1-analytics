import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import type { Driver, Meeting, Session } from "@/api";
import { teamColor } from "@/api";
import { fmtDate, pad2, useData, useNow } from "@/lib/f1";
import { artworkFor, flagUrl, portraitSources, usePortrait } from "@/lib/grid-2026";
import { nameOf, shortRace, t } from "@/lib/i18n";
import { useSite } from "@/lib/site";
import { scrollToId } from "@/components/smooth-scroll";
import { SiteNav, titleCase } from "@/components/site";
import { TeamLogo } from "@/components/widgets";
import "./home-hero.css";

export type HomeHeroProps = {
  /** Drivers in championship order. */
  drivers: Driver[];
  champ: any[];
  winnerNumber?: number;
  /** Every Grand Prix race session of the season (no sprints). */
  raceSessions: Session[];
  loading: boolean;
};

export function HomeHero({ drivers, champ, winnerNumber, raceSessions, loading }: HomeHeroProps) {
  const { year, meeting } = useSite();
  // Opens on the selected race's winner; the arrows then walk through the championship order.
  const [picked, setPicked] = useState<number>();
  // Which side the new driver hops in from: the side of the arrow that was pressed.
  const [from, setFrom] = useState(-1);
  const pick = (side: number) => (n: number) => {
    setFrom(side);
    setPicked(n);
  };
  useEffect(() => setPicked(undefined), [year, meeting?.meeting_key]);
  const index = Math.max(0, drivers.findIndex((d) => d.driver_number === (picked ?? winnerNumber)));
  const driver = drivers[index] as Driver | undefined;
  const at = (step: number) => drivers[(index + step + drivers.length) % drivers.length];
  const previous = drivers.length > 1 ? at(-1) : undefined;
  const next = drivers.length > 1 ? at(1) : undefined;

  const art = artworkFor(driver, year);
  const portrait = usePortrait(driver, year);
  const standing = champ.find((r) => r.driver_number === driver?.driver_number);

  useEffect(() => {
    for (const d of [previous, next]) {
      for (const src of [portraitSources(d, year)[0], artworkFor(d, year).car]) if (src) new Image().src = src;
    }
  }, [previous, next, year]);

  const resultsQ = useData<any[]>([driver?.driver_number], "/session_result", { driver_number: driver?.driver_number });
  // Load the neighbours too, so their numbers are ready when an arrow is pressed.
  useData<any[]>([previous?.driver_number], "/session_result", { driver_number: previous?.driver_number });
  useData<any[]>([next?.driver_number], "/session_result", { driver_number: next?.driver_number });
  const order = new Map(raceSessions.map((s) => [s.session_key, s.date_start]));
  const starts = (resultsQ.data ?? [])
    .filter((r) => order.has(r.session_key) && !r.dns)
    .sort((a, b) => order.get(a.session_key)!.localeCompare(order.get(b.session_key)!));
  const known = resultsQ.isSuccess && raceSessions.length > 0;

  return (
    <section className="hh" style={{ "--team": driver ? teamColor(driver) : "#5b46b0", "--from": from } as CSSProperties} aria-label={t("Driver spotlight")}>
      <div className="hh-stage">
        <div className="hh-panel">
          <SiteNav />

          {driver && (
            <span key={`n${driver.driver_number}`} aria-hidden className="hh-number">
              {driver.driver_number}
            </span>
          )}

          <RaceLine raceSessions={raceSessions} />

          <div key={`t${driver?.driver_number}`} className="hh-title">
            <h1>{driver?.team_name ?? (loading ? t("Loading season…") : t("{year} season", { year }))}</h1>
            {driver && (
              <div className="hh-driver-row">
                <h2>
                  {titleCase(driver.full_name)}
                  {art.country && <img src={flagUrl(art.country)} alt={nameOf(art.country)} onError={(e) => (e.currentTarget.style.display = "none")} />}
                </h2>
                <p>{driver.driver_number === winnerNumber && meeting ? t("{race} winner", { race: nameOf(meeting.meeting_name) }) : art.country && nameOf(art.country)}</p>
              </div>
            )}
          </div>

          <TeamLogo team={driver?.team_name} white className="hh-logo-team" />

          <dl key={`s${driver?.driver_number}`} className="hh-stats">
            <Stat label={t("Championship")} value={standing ? `P${standing.position_current}` : "—"} />
            <Stat label={t("Points")} value={standing?.points_current ?? "—"} />
            <Stat label={t("Podiums")} value={known ? starts.filter((r) => r.position && r.position <= 3).length : "—"} />
          </dl>

          {art.car && <img key={art.car} src={art.car} alt={`${driver?.team_name} ${art.chassis}`} className={art.sideOn ? "hh-car hh-car-side" : "hh-car"} />}

          {portrait.src && (
            <img
              key={portrait.src}
              src={portrait.src}
              onError={portrait.onError}
              alt={titleCase(driver!.full_name)}
              className={portrait.kind ? `hh-person hh-person-${portrait.kind}` : "hh-person"}
            />
          )}

          {art.chassis && !art.carSlug && (
            <div className="hh-chassis">
              <span>{t("Chassis")}</span>
              <strong>{art.chassis}</strong>
            </div>
          )}
          {art.carSlug && (
            <Link to={`/garage?car=${art.carSlug}`} className="hh-chassis">
              <span>{t("Chassis")}</span>
              <strong>{art.chassis}</strong>
            </Link>
          )}

          <a
            href="#season"
            className="hh-arrow hh-more"
            aria-label={t("More information")}
            onClick={(e) => {
              e.preventDefault();
              scrollToId("season");
            }}
          >
            <ArrowDown />
          </a>

          {previous && next && (
            <div className="hh-arrows">
              <Arrow side="prev" driver={previous} onPick={pick(-1)}>
                <ArrowLeft />
              </Arrow>
              <Arrow side="next" driver={next} onPick={pick(1)}>
                <ArrowRight />
              </Arrow>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Arrow({ side, driver, onPick, children }: { side: "prev" | "next"; driver: Driver; onPick: (n: number) => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`hh-arrow hh-arrow-${side}`}
      aria-label={t(side === "prev" ? "Previous driver: {name}" : "Next driver: {name}", { name: titleCase(driver.full_name) })}
      onClick={() => onPick(driver.driver_number)}
    >
      {children}
    </button>
  );
}

/** Counts down to the next race while the season being viewed is still running; otherwise names the selected race. */
function RaceLine({ raceSessions }: { raceSessions: Session[] }) {
  const { year, meeting } = useSite();
  const now = useNow(30_000);
  const meetings = new Map((useData<Meeting[]>([year], "/meetings", { year }).data ?? []).filter((m) => !m.is_cancelled).map((m) => [m.meeting_key, m]));
  const races = raceSessions.filter((s) => meetings.has(s.meeting_key)).sort((a, b) => a.date_start.localeCompare(b.date_start));
  const next = races.find((s) => new Date(s.date_start).getTime() > now);
  const round = races.findIndex((s) => s.meeting_key === meeting?.meeting_key);
  const shown = next ? meetings.get(next.meeting_key) : meeting;
  // While a new season loads, the race and the year can briefly disagree.
  if (!shown || shown.year !== year || (!next && round < 0)) return null;
  const minutes = next ? Math.floor((new Date(next.date_start).getTime() - now) / 60_000) : 0;
  const figures: [string, string][] = next
    ? [
        [t("Days"), pad2(Math.floor(minutes / 1440))],
        [t("Hrs"), pad2(Math.floor(minutes / 60) % 24)],
        [t("Mins"), pad2(minutes % 60)],
      ]
    : [
        [t("Round"), t("{n} of {total}", { n: round + 1, total: races.length })],
        [t("Race day"), fmtDate(races[round].date_start, { day: "numeric", month: "short" })],
      ];

  return (
    <div className="hh-next">
      <div>
        <span>{t(next ? "Next Grand Prix" : "Grand Prix")}</span>
        <strong>
          {shortRace(shown.meeting_name)} {year}
        </strong>
      </div>
      <div className="hh-count">
        {figures.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
