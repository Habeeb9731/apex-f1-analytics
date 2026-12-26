import { useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Driver } from "@/api";
import { fmtLap } from "@/api";
import { ARTWORK_YEAR, cars } from "@/lib/grid-2026";
import { useSite } from "@/lib/site";
import { DriverTile, SiteNav, teamStyle } from "@/components/site";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TeamLogo } from "@/components/widgets";
import { nameOf, t, type Text } from "@/lib/i18n";
import "./garage.css";

const rules: [Text, Text, Text][] = [
  ["768 kg", "Minimum weight", "Car, driver and tyres, about 30 kg less than in 2025."],
  ["3.4 m", "Maximum wheelbase", "20 cm shorter, so the cars turn in more sharply."],
  ["1.9 m", "Maximum width", "10 cm narrower than the previous generation."],
  ["350 kW", "Electric power", "Up from 120 kW: close to half of the total output."],
  ["Active wings", "Front and rear", "Movable flaps on both wings replace DRS."],
  ["100%", "Sustainable fuel", "Conventional fossil fuel is no longer allowed."],
];

export function GarageView({ constructors, champ, drivers, laps }: { constructors: any[]; champ: any[]; drivers: Driver[]; laps: any[] }) {
  const { year, onYearChange, meeting, status } = useSite();
  const [params] = useSearchParams();
  const [slug, setSlug] = useState(params.get("car") ?? "");
  const current = year === ARTWORK_YEAR;
  const standingOf = (team: string) => (current ? constructors.find((c) => c.team_name === team) : undefined);
  const line = [...cars].sort((a, b) => (standingOf(a.team)?.position_current ?? 99) - (standingOf(b.team)?.position_current ?? 99));
  const index = Math.max(0, line.findIndex((c) => c.image === slug));
  const car = line[index];
  const step = (n: number) => setSlug(line[(index + n + line.length) % line.length].image);
  const standing = standingOf(car.team);
  const crew = current ? drivers.filter((d) => d.team_name === car.team) : [];
  const teamLaps = laps.filter((l) => crew.some((d) => d.driver_number === l.driver_number));
  const max = (key: string) => Math.max(0, ...teamLaps.map((l) => l[key] ?? 0));
  const best = Math.min(...teamLaps.filter((l) => l.lap_duration).map((l) => l.lap_duration));
  const race = meeting?.meeting_name != null ? nameOf(meeting.meeting_name) : t("the selected race");

  const specs = [
    [t("Team"), car.team],
    [t("Power unit"), car.engine],
    [t("Base"), nameOf(car.base)],
    ...(current ? [[t("Fastest lap"), Number.isFinite(best) ? fmtLap(best * 1000) : "—"], [t("Speed trap"), max("st_speed") ? `${max("st_speed")} km/h` : "—"]] : []),
  ];

  return (
    <div className="themed" style={teamStyle(car.colour)}>
      <section className="ph gr">
        <div className="gr-stage">
          <div className="gr-panel">
            <div className="gr-scene" key={car.image}>
              <img src={`/home/garages/${car.image}.webp`} alt="" className="gr-room" />
              <div className="gr-car">
                <svg viewBox="0 0 100 36" aria-hidden>
                  <polygon points="2,30 14,20 60,15 96,20 97,27 62,35 44,36 10,35" />
                </svg>
                <img src={`/home/cars/${car.image}.webp`} alt={`${car.team} ${car.chassis}`} />
              </div>
            </div>
            <SiteNav />
            <div className="gr-info">
              <div>
                <TeamLogo team={car.team} white className="gr-logo" />
                <h1>{car.chassis}</h1>
                <p>{car.team}</p>
              </div>
              {standing && (
                <dl>
                  <div>
                    <dt>{t("Constructors")}</dt>
                    <dd>P{standing.position_current}</dd>
                  </div>
                  <div>
                    <dt>{t("Points")}</dt>
                    <dd>{standing.points_current}</dd>
                  </div>
                  <div>
                    <dt>{t("Power unit")}</dt>
                    <dd>{car.engine}</dd>
                  </div>
                </dl>
              )}
            </div>
            <button type="button" className="hh-arrow gr-prev" aria-label={t("Previous car")} onClick={() => step(-1)}>
              <ArrowLeft />
            </button>
            <button type="button" className="hh-arrow gr-next" aria-label={t("Next car")} onClick={() => step(1)}>
              <ArrowRight />
            </button>
          </div>
          <div className="lineup" role="group" aria-label={t("Choose a car")}>
            {line.map((c) => (
              <button key={c.image} type="button" aria-pressed={c === car} onClick={() => setSlug(c.image)} style={{ "--team": c.colour } as CSSProperties}>
                <img src={`/home/cars/${c.image}-small.webp`} alt="" />
                <strong>{c.chassis}</strong>
                <span>{c.team}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <main className="page-body">
        {status}
        {!current && (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <p>{t("The garage holds the {year} cars. Switch season to see their results and drivers.", { year: ARTWORK_YEAR })}</p>
              <Button onClick={() => onYearChange(ARTWORK_YEAR)}>{t("Go to {year}", { year: ARTWORK_YEAR })}</Button>
            </CardContent>
          </Card>
        )}
        <div className={crew.length ? "grid items-end gap-6 lg:grid-cols-3" : "grid gap-6"}>
          <Card className="self-stretch lg:mt-7">
            <CardHeader>
              <CardTitle>{t("{chassis} at a glance", { chassis: car.chassis })}</CardTitle>
              {current && <CardDescription>{t("Lap time and speed from {race}", { race })}</CardDescription>}
            </CardHeader>
            <CardContent>
              <dl className="rows specs">
                {specs.map(([k, v]) => (
                  <div key={k} className="row">
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          {crew.map((d) => {
            const row = champ.find((r) => r.driver_number === d.driver_number);
            return (
              <DriverTile key={d.driver_number} driver={d} eyebrow={t("Number {n}", { n: d.driver_number })}>
                <dl>
                  <div>
                    <dt>{t("Championship")}</dt>
                    <dd>{row ? `P${row.position_current}` : "—"}</dd>
                  </div>
                  <div>
                    <dt>{t("Points")}</dt>
                    <dd>{row?.points_current ?? "—"}</dd>
                  </div>
                </dl>
              </DriverTile>
            );
          })}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{t("What changed for 2026")}</CardTitle>
            <CardDescription>{t("The rules every car in this garage is built to")}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="rules">
              {rules.map(([value, label, text]) => (
                <div key={label} className="row">
                  <dt>{t(label)}</dt>
                  <dd>{t(value)}</dd>
                  <dd>{t(text)}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
