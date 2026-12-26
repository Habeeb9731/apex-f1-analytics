import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { curveCatmullRomClosed, line as d3Line } from "d3";
import type { Driver } from "@/api";
import { fmtLap, teamColor } from "@/api";
import { useData } from "@/lib/f1";
import { secs, num, t } from "@/lib/i18n";
import { useSite } from "@/lib/site";
import { ChartEmpty, DataNote, SelectField, driverOptions } from "@/components/dashboard";
import { PageShell, titleCase } from "@/components/site";
import { Row, Rows, Ticks } from "@/components/widgets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const W = 800;
const H = 480;

export function CircuitView({ drivers, sessionKey, laps }: { drivers: Driver[]; sessionKey?: number; laps: any[] }) {
  const { winner } = useSite();
  const [driver, setDriver] = useState<number>();
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const d = drivers.find((x) => x.driver_number === (driver ?? winner?.driver_number)) ?? drivers[0];

  // One lap is enough to draw the track: use the driver's fastest.
  const lap = laps
    .filter((l) => l.driver_number === d?.driver_number && l.lap_duration && l.date_start)
    .reduce<any>((best, l) => (!best || l.lap_duration < best.lap_duration ? l : best), undefined);
  const start = lap && new Date(lap.date_start).getTime();
  const q = useData<any[]>([lap?.lap_number], "/location", {
    session_key: sessionKey,
    driver_number: d?.driver_number,
    "date>": lap && new Date(start).toISOString(),
    "date<": lap && new Date(start + lap.lap_duration * 1000).toISOString(),
  });
  const points = (q.data ?? []).filter((p) => p.x || p.y);
  // Turn tall tracks on their side to make the most of the wide panel.
  const range = (key: "x" | "y") => Math.max(...points.map((p) => p[key])) - Math.min(...points.map((p) => p[key]));
  const turned = range("y") > range("x");
  const xOf = (p: any) => (turned ? p.y : p.x);
  const yOf = (p: any) => (turned ? -p.x : p.y);
  const xs = points.map(xOf);
  const ys = points.map(yOf);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((W - 40) / (maxX - minX || 1), (H - 40) / (maxY - minY || 1));
  const coords = points.map((p) => ({ x: W / 2 + (xOf(p) - (minX + maxX) / 2) * scale, y: H / 2 - (yOf(p) - (minY + maxY) / 2) * scale }));
  const at = Math.min(frame, coords.length - 1);
  const current = coords[at];
  const elapsed = points[at] ? new Date(points[at].date).getTime() - start : 0;

  useEffect(() => setFrame(0), [lap?.lap_number, d?.driver_number]);
  useEffect(() => {
    if (!playing || !coords.length) return;
    // Real time at 1x: spread the lap over its recorded duration.
    const timer = window.setInterval(() => setFrame((i) => (i >= coords.length - 1 ? 0 : i + 1)), (lap.lap_duration * 1000) / coords.length / speed);
    return () => window.clearInterval(timer);
  }, [playing, coords.length, speed, lap?.lap_duration]);

  const path =
    d3Line<(typeof coords)[number]>()
      .x((p) => p.x)
      .y((p) => p.y)
      .curve(curveCatmullRomClosed)(coords) ?? "";

  return (
    <PageShell
      variant="tall"
      title={t("Circuit analysis")}
      team={teamColor(d)}
      controls={
        <SelectField
          label={t("Driver")}
          value={d ? String(d.driver_number) : ""}
          onValueChange={(v) => setDriver(Number(v))}
          options={driverOptions(drivers)}
        />
      }
      stats={[
        { label: t("Fastest lap"), value: lap ? fmtLap(lap.lap_duration * 1000) : "—" },
        { label: t("Set on lap"), value: lap?.lap_number ?? "—" },
        { label: t("Speed trap"), value: lap?.st_speed ? `${lap.st_speed} km/h` : "—" },
      ]}
      art={
        coords.length > 2 && (
          <svg className="ph-track" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("Track outline drawn from recorded car positions")}>
            <path d={path} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="20" strokeLinejoin="round" />
            <path d={path} fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
            <circle cx={current?.x} cy={current?.y} r="11" fill="var(--deep)" stroke="#fff" strokeWidth="5" />
          </svg>
        )
      }
    >
      <div className="board board-3">
        <Card className="wide">
        <CardHeader>
          <CardTitle>{t("Lap replay")}</CardTitle>
          <CardDescription>{d ? t("{name}, lap {lap}", { name: titleCase(d.full_name), lap: lap?.lap_number }) : t("Select a driver")}</CardDescription>
        </CardHeader>
        <CardContent>
          {coords.length > 2 ? (
            <div className="flex flex-wrap items-center gap-4">
              <Button onClick={() => setPlaying(!playing)}>
                {playing ? <Pause data-icon="inline-start" /> : <Play data-icon="inline-start" />}
                {playing ? t("Pause") : t("Play lap")}
              </Button>
              <Slider aria-label={t("Position in lap")} min={0} max={coords.length - 1} value={[at]} onValueChange={(v) => setFrame(v[0] ?? 0)} className="min-w-40 flex-1" />
              <span className="w-20 text-right font-medium tabular-nums">{fmtLap(elapsed)}</span>
              <ToggleGroup type="single" variant="outline" size="sm" spacing={0} value={String(speed)} onValueChange={(v) => v && setSpeed(Number(v))} aria-label={t("Replay speed")}>
                {[1, 2, 4, 8].map((v) => (
                  <ToggleGroupItem key={v} value={String(v)}>
                    {v}×
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <div className="rows w-full mx-0!">
                {[1, 2, 3].map((n) => {
                  const time = lap[`duration_sector_${n}`];
                  const others = laps.map((l) => l[`duration_sector_${n}`]).filter(Boolean);
                  const best = Math.min(...others);
                  return (
                    <Row key={n} title={t("Sector {n}", { n })} note={time ? (time <= best ? t("Fastest of anyone") : t("+{gap}s to the best sector", { gap: num(time - best, 3) })) : undefined}>
                      <Ticks value={time ?? 0} max={lap.lap_duration} count={24} className="only-wide" />
                      <b className="w-20 text-right">{time ? secs(time, 3) : "—"}</b>
                    </Row>
                  );
                })}
              </div>
            </div>
          ) : (
            <ChartEmpty loading={q.isLoading || !laps.length} text={t("Location samples are not available for this session.")} />
          )}
        </CardContent>
      </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("Speed on this lap")}</CardTitle>
            <CardDescription>{t("km/h at each measuring point")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Rows>
              {[[t("First sector line"), "i1_speed"], [t("Second sector line"), "i2_speed"], [t("Speed trap"), "st_speed"]].map(([name, key]) => (
                <Row key={key} title={name}>
                  <Ticks value={lap?.[key] ?? 0} max={Math.max(1, ...laps.map((l) => l[key] ?? 0))} count={12} />
                  <b className="w-9 text-right">{lap?.[key] ?? "—"}</b>
                </Row>
              ))}
            </Rows>
            <p className="mt-3 text-xs text-muted-foreground">{t("Full meter: the fastest anyone went there in the session.")}</p>
          </CardContent>
        </Card>
      </div>
      <DataNote>{t("The outline follows OpenF1’s approximate car positions, so it is not an exact map of the track edges.")}</DataNote>
    </PageShell>
  );
}
