import { Fragment, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import type { Driver, Session } from "@/api";
import { teamColor } from "@/api";
import { useData } from "@/lib/f1";
import { ChartEmpty, DataNote, SelectField, driverOptions, tooltipCursor } from "@/components/dashboard";
import { CarArt, PageShell, lastName } from "@/components/site";
import { TickStrip, Versus, pairInk, type VersusRow } from "@/components/widgets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { fmtTime } from "@/lib/f1";
import { secs, locale, t, type Text, unit } from "@/lib/i18n";

const WINDOW_MS = 5 * 60 * 1000;
const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
// Names and units are translated where they are rendered. An empty unit is "" and is not looked up.
const channels: readonly (readonly [Text, Text | "", string])[] = [
  ["Speed", "km/h", "speed"],
  ["Throttle", "% open", "throttle"],
  ["Brake", "", "brake"],
  ["Engine RPM", "rpm", "rpm"],
  ["Gear", "1 to 8", "n_gear"],
  ["DRS", "OpenF1 status code", "drs"],
];

export function TelemetryView({ drivers, sessionKey }: { drivers: Driver[]; sessionKey?: number }) {
  const [a, setA] = useState<number>();
  const [b, setB] = useState<number>();
  const [windowStart, setWindowStart] = useState(0);
  const d1 = drivers.find((d) => d.driver_number === a) ?? drivers[0];
  const d2 = drivers.find((d) => d.driver_number === b) ?? drivers[1];
  const session = useData<Session[]>([sessionKey], "/sessions", { session_key: sessionKey }).data?.[0];
  const dateStart = session?.date_start ? new Date(new Date(session.date_start).getTime() + windowStart * WINDOW_MS) : undefined;
  const dateEnd = dateStart ? new Date(dateStart.getTime() + WINDOW_MS) : undefined;
  // OpenF1 reads "date>=x" as the name "date>" with value x, so the "=" must not be part of the name.
  const range = { "date>": dateStart?.toISOString(), "date<": dateEnd?.toISOString() };
  const q1 = useData<any[]>([sessionKey, d1?.driver_number, windowStart], "/car_data", { session_key: sessionKey, driver_number: d1?.driver_number, ...range });
  const q2 = useData<any[]>([sessionKey, d2?.driver_number, windowStart], "/car_data", { session_key: sessionKey, driver_number: d2?.driver_number, ...range });

  const sample = (arr: any[]) =>
    arr.filter((_, i) => i % Math.max(1, Math.ceil(arr.length / 700)) === 0).map((x) => ({ t: new Date(x.date).getTime(), v: x }));
  const aa = sample(q1.data ?? []);
  const bb = sample(q2.data ?? []);
  // Align driver B to driver A by nearest source timestamp.
  const data = aa.map((x) => {
    const y = bb.reduce((best, v) => (Math.abs(v.t - x.t) < Math.abs(best.t - x.t) ? v : best), bb[0] ?? { t: 0, v: undefined });
    const row: Record<string, unknown> = { time: fmtTime(new Date(x.t).toISOString(), { minute: "2-digit", second: "2-digit" }) };
    for (const [, , key] of channels) {
      row[`${key}A`] = x.v[key];
      row[`${key}B`] = y.v?.[key];
    }
    return row;
  });

  // DRS was retired after 2025, so newer sessions have no values for it.
  const shown = channels.filter(([, , key]) => key !== "drs" || !data.length || data.some((r) => r.drsA != null));

  const [inkA, inkB] = pairInk(teamColor(d1), teamColor(d2));
  const share = (rows: any[] | undefined, test: (x: any) => boolean) => (rows?.length ? (rows.filter(test).length / rows.length) * 100 : null);
  const top = (rows: any[] | undefined, key: string) => (rows?.length ? Math.max(...rows.map((x) => x[key] ?? 0)) : null);
  const percent = (v: number) => unit(Math.round(v), "%");
  const both = (f: (rows: any[] | undefined) => number | null) => ({ a: f(q1.data), b: f(q2.data) });
  const summary: VersusRow[] = [
    { label: t("Top speed"), ...both((r) => top(r, "speed")), format: (v) => `${v} km/h`, gap: (v) => `${v} km/h` },
    { label: t("Full throttle"), ...both((r) => share(r, (x) => x.throttle >= 99)), format: percent, meter: true },
    { label: t("On the brakes"), ...both((r) => share(r, (x) => x.brake > 0)), format: percent, lower: true, meter: true },
    { label: t("Highest revs"), ...both((r) => top(r, "rpm")), format: (v) => v.toLocaleString(locale()), gap: (v) => `${v.toLocaleString(locale())} ${t("rpm")}` },
  ];
  // Braking is on or off, so it reads better as a strip of moments than as a line.
  const SLOTS = 72;
  const braking = (key: "brakeA" | "brakeB", color: string) =>
    Array.from({ length: SLOTS }, (_, i) => {
      const part = data.slice(Math.floor((i * data.length) / SLOTS), Math.floor(((i + 1) * data.length) / SLOTS));
      return part.some((r) => Number(r[key]) > 0) ? color : "var(--grid)";
    });

  return (
    <PageShell
      title={t("Telemetry lab")}
      team={teamColor(d1)}
      art={<CarArt driver={d1} />}
      controls={
        <>
          <SelectField label={t("First driver")} value={d1 ? String(d1.driver_number) : ""} onValueChange={(v) => setA(Number(v))} options={driverOptions(drivers)} />
          <SelectField label={t("Second driver")} value={d2 ? String(d2.driver_number) : ""} onValueChange={(v) => setB(Number(v))} options={driverOptions(drivers)} />
          <SelectField
            label={t("Time from session start")}
            value={String(windowStart)}
            onValueChange={(v) => setWindowStart(Number(v))}
            options={Array.from({ length: 24 }, (_, i) => ({ value: String(i), label: `${hhmm(i * 5)}–${hhmm(i * 5 + 5)}` }))}
          />
        </>
      }
    >
      <div className="board board-3">
        {shown.map(([channel, unit, key]) => {
          const name = t(channel);
          const config = {
            [`${key}A`]: { label: d1?.name_acronym ?? "A", color: inkA },
            [`${key}B`]: { label: d2?.name_acronym ?? "B", color: inkB },
          } satisfies ChartConfig;
          const main = key === "speed";
          if (key === "brake")
            return (
              <Card key={key}>
                <CardHeader>
                  <CardTitle>{name}</CardTitle>
                  <CardDescription>{t("Coloured when the brakes were on")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {data.length ? (
                    <>
                      {([[d1, "brakeA", inkA], [d2, "brakeB", inkB]] as const).map(([d, k, ink]) => (
                        <div key={k} className="space-y-2">
                          <p className="text-sm">{lastName(d)}</p>
                          <TickStrip colors={braking(k, ink)} label={t("{name}: moments on the brakes", { name: lastName(d) })} />
                        </div>
                      ))}
                      <div className="axis-x pt-0!">
                        <span>{hhmm(windowStart * 5)}</span>
                        <span>{hhmm(windowStart * 5 + 5)}</span>
                      </div>
                    </>
                  ) : (
                    <ChartEmpty loading={q1.isLoading || q2.isLoading} text={t("Telemetry is unavailable for this session.")} />
                  )}
                </CardContent>
              </Card>
            );
          return (
            <Fragment key={key}>
            <Card className={main || key === "throttle" || (key === "n_gear" && !shown.some((c) => c[2] === "drs")) ? "wide" : undefined}>
              <CardHeader>
                <CardTitle>{name}</CardTitle>
                <CardDescription>{unit && t(unit)}</CardDescription>
              </CardHeader>
              <CardContent>
                {data.length ? (
                  <ChartContainer config={config} className={main ? "aspect-auto h-80 w-full" : "aspect-auto h-48 w-full"}>
                    <LineChart data={data} syncId="telemetry" margin={{ left: 0, right: 4 }}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="time" hide />
                      <YAxis width={44} tickLine={false} axisLine={false} domain={key === "throttle" ? [0, 100] : undefined} allowDataOverflow={key === "throttle"} />
                      {main && <ChartLegend content={<ChartLegendContent />} />}
                      <ChartTooltip cursor={tooltipCursor} content={<ChartTooltipContent indicator="line" />} />
                      <Line dataKey={`${key}A`} stroke={`var(--color-${key}A)`} dot={false} strokeWidth={2} connectNulls isAnimationActive={false} />
                      <Line dataKey={`${key}B`} stroke={`var(--color-${key}B)`} dot={false} strokeWidth={2} connectNulls isAnimationActive={false} />
                    </LineChart>
                  </ChartContainer>
                ) : (
                  <ChartEmpty loading={q1.isLoading || q2.isLoading} text={t("Telemetry is unavailable for this session.")} />
                )}
              </CardContent>
            </Card>
            {main && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("These five minutes")}</CardTitle>
                  <CardDescription>{t("{from} to {to} into the session", { from: hhmm(windowStart * 5), to: hhmm(windowStart * 5 + 5) })}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Versus a={lastName(d1)} b={lastName(d2)} colors={[inkA, inkB]} rows={summary} />
                </CardContent>
              </Card>
            )}
            </Fragment>
          );
        })}
      </div>
      <DataNote>{t("The two traces are lined up by the nearest recorded moment and thinned out for display.")}</DataNote>
    </PageShell>
  );
}
