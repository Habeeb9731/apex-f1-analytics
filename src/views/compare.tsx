import { useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import type { Driver, Session } from "@/api";
import { fmtLap, teamColor, timeMs } from "@/api";
import { useData } from "@/lib/f1";
import { ChartEmpty, SelectField, driverOptions, tooltipCursor } from "@/components/dashboard";
import { PageShell, Person, lastName } from "@/components/site";
import { DotMatrix, Insight, Versus, endDot, pairInk, type VersusRow } from "@/components/widgets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { num, t } from "@/lib/i18n";

export function CompareView({ drivers, sessionKey, laps }: { drivers: Driver[]; sessionKey?: number; laps: any[] }) {
  const [a, setA] = useState<number>();
  const [b, setB] = useState<number>();
  const da = drivers.find((d) => d.driver_number === a) ?? drivers[0];
  const db = drivers.find((d) => d.driver_number === b) ?? drivers[1];

  const lapsOf = (d?: Driver) => new Map(laps.filter((l) => l.driver_number === d?.driver_number && l.lap_duration).map((l) => [l.lap_number as number, timeMs(l.lap_duration)!]));
  const mapA = lapsOf(da);
  const mapB = lapsOf(db);
  const la = [...mapA.values()];
  const lb = [...mapB.values()];
  const data = Array.from({ length: Math.max(0, ...mapA.keys(), ...mapB.keys()) }, (_, i) => ({
    lap: i + 1,
    A: mapA.has(i + 1) ? mapA.get(i + 1)! / 1000 : null,
    B: mapB.has(i + 1) ? mapB.get(i + 1)! / 1000 : null,
  }));
  const [inkA, inkB] = pairInk(teamColor(da), teamColor(db));
  const nameA = lastName(da);
  const nameB = lastName(db);
  const config = {
    A: { label: nameA, color: inkA },
    B: { label: nameB, color: inkB },
  } satisfies ChartConfig;
  // Laps both drivers set a time on. Height steps with the size of the gap, up for A and down for B.
  const shared = data.flatMap((l) => (l.A != null && l.B != null ? [{ lap: l.lap, gap: l.B - l.A }] : []));
  const wonA = shared.filter((l) => l.gap > 0).length;
  const wonB = shared.filter((l) => l.gap < 0).length;
  const [ahead, behind, won] = wonA >= wonB ? [nameA, nameB, wonA] : [nameB, nameA, wonB];
  // One full sentence per case: the German needs its own plural forms.
  const lapsLine =
    wonA === 1
      ? wonB === 1
        ? t("{a} was quicker on 1 lap and {b} on 1 lap.", { a: nameA, b: nameB })
        : t("{a} was quicker on 1 lap and {b} on {y} laps.", { a: nameA, b: nameB, y: wonB })
      : wonB === 1
        ? t("{a} was quicker on {x} laps and {b} on 1 lap.", { a: nameA, x: wonA, b: nameB })
        : t("{a} was quicker on {x} laps and {b} on {y} laps.", { a: nameA, x: wonA, b: nameB, y: wonB });
  const headline = shared.length
    ? shared.length === 1
      ? t("{ahead} was quicker on {won} of 1 lap.", { ahead, won })
      : t("{ahead} was quicker on {won} of {n} laps.", { ahead, won, n: shared.length })
    : t("{a} against {b}", { a: nameA, b: nameB });

  const topSpeed = (d?: Driver) => {
    const v = laps.filter((l) => l.driver_number === d?.driver_number && l.st_speed != null).map((l) => l.st_speed);
    return v.length ? Math.max(...v) : null;
  };
  const bestSector = (d: Driver | undefined, field: string) => {
    const v = laps.filter((l) => l.driver_number === d?.driver_number && l[field] != null).map((l) => Number(l[field]));
    return v.length ? Math.min(...v) : null;
  };

  const pitQ = useData<any[]>([sessionKey], "/pit", { session_key: sessionKey });
  const pitA = (pitQ.data ?? []).filter((p) => p.driver_number === da?.driver_number);
  const pitB = (pitQ.data ?? []).filter((p) => p.driver_number === db?.driver_number);
  const resultsQ = useData<any[]>([sessionKey], "/session_result", { session_key: sessionKey });
  const sessionQ = useData<Session[]>([sessionKey], "/sessions", { session_key: sessionKey });
  const meetingKey = sessionQ.data?.[0]?.meeting_key;
  const weekendQ = useData<Session[]>([meetingKey], "/sessions", { meeting_key: meetingKey });
  const qualifying = weekendQ.data?.find((s) => s.session_name === "Qualifying");
  const gridQ = useData<any[]>([qualifying?.session_key], "/starting_grid", { session_key: qualifying?.session_key });
  const resultOf = (d?: Driver) => resultsQ.data?.find((r) => r.driver_number === d?.driver_number);
  const gridOf = (d?: Driver) => gridQ.data?.find((g) => g.driver_number === d?.driver_number);
  const laneTime = (rows: any[]) => rows.reduce((sum, p) => sum + (p.lane_duration ?? p.pit_duration ?? 0), 0);
  const bestA = la.length ? Math.min(...la) : null;
  const bestB = lb.length ? Math.min(...lb) : null;

  const seconds = (v: number) => t("{v}s", { v: num(v, 3) });
  const bestMargin = bestA != null && bestB != null && bestA !== bestB ? { name: bestA < bestB ? nameA : nameB, gap: num(Math.abs(bestA - bestB) / 1000, 3) } : null;
  const pace: VersusRow[] = [
    { label: t("Fastest lap"), a: bestA, b: bestB, format: fmtLap, lower: true, gap: (v) => seconds(v / 1000) },
    ...[1, 2, 3].map((n) => ({
      label: t("Best sector {n}", { n }),
      a: bestSector(da, `duration_sector_${n}`),
      b: bestSector(db, `duration_sector_${n}`),
      format: seconds,
      lower: true,
      gap: seconds,
    })),
    { label: t("Best speed trap"), a: topSpeed(da), b: topSpeed(db), format: (v) => `${v} km/h`, gap: (v) => `${v} km/h` },
  ];
  const race: VersusRow[] = [
    { label: t("Starting position"), a: gridOf(da)?.position, b: gridOf(db)?.position, format: (v) => `P${v}`, lower: true },
    { label: t("Finishing position"), a: resultOf(da)?.position, b: resultOf(db)?.position, format: (v) => `P${v}`, lower: true },
    { label: t("Laps with a time"), a: la.length, b: lb.length, format: String, meter: true },
    { label: t("Pit stops"), a: pitA.length || null, b: pitB.length || null, format: String, lower: true, meter: true },
    { label: t("Time in the pit lane"), a: pitA.length ? laneTime(pitA) : null, b: pitB.length ? laneTime(pitB) : null, format: (v) => t("{v}s", { v: num(v, 1) }), lower: true, meter: true },
  ];

  return (
    <PageShell
      variant="duel"
      title={t("{a} vs {b}", { a: lastName(da), b: lastName(db) })}
      team={teamColor(da)}
      teamB={teamColor(db)}
      controls={
        <>
          <SelectField label={t("First driver")} value={da ? String(da.driver_number) : ""} onValueChange={(v) => setA(Number(v))} options={driverOptions(drivers)} />
          <SelectField label={t("Second driver")} value={db ? String(db.driver_number) : ""} onValueChange={(v) => setB(Number(v))} options={driverOptions(drivers)} />
        </>
      }
      hero={
        <dl className="duel">
          <Duel label={t("Best lap")} a={bestA} b={bestB} format={fmtLap} lower />
          <Duel label={t("Speed trap")} a={topSpeed(da)} b={topSpeed(db)} format={(v) => `${v} km/h`} />
          <Duel label={t("Finish")} a={resultOf(da)?.position} b={resultOf(db)?.position} format={(v) => `P${v}`} lower />
        </dl>
      }
      art={
        <>
          <Person driver={da} />
          <Person driver={db} />
        </>
      }
    >
      <div className="board board-3">
        <Card className="wide">
          <CardHeader>
            <CardTitle>{t("Who was quicker, lap by lap")}</CardTitle>
            <CardDescription>{t("More dots, bigger gap: under 0.1s, 0.25s, 0.5s, 1s, then anything over")}</CardDescription>
          </CardHeader>
          <CardContent>
            {shared.length ? (
              <DotMatrix
                rows={11}
                yLabels={{ 2: da?.name_acronym ?? "A", 5: t("Level"), 8: db?.name_acronym ?? "B" }}
                xLabels={[t("Lap {n}", { n: shared[0].lap }), t("Lap {n}", { n: shared.at(-1)!.lap })]}
                label={lapsLine}
                columns={shared.map(({ lap, gap }) => {
                  const size = Math.abs(gap);
                  const steps = gap === 0 ? 0 : 1 + [0.1, 0.25, 0.5, 1].filter((t) => size >= t).length;
                  return {
                    key: lap,
                    tip: gap === 0 ? t("Lap {n}: level", { n: lap }) : t("Lap {n}: {name} by {gap}", { n: lap, name: gap > 0 ? nameA : nameB, gap: seconds(size) }),
                    dots: [
                      { row: 5, color: "var(--muted-foreground)", opacity: 0.35 },
                      ...Array.from({ length: steps }, (_, k) => ({ row: gap > 0 ? 4 - k : 6 + k, color: gap > 0 ? inkA : inkB, opacity: 1 - k * 0.13 })),
                    ],
                  };
                })}
              />
            ) : (
              <ChartEmpty loading={!laps.length} text={t("These two have no timed laps in common in this session.")} />
            )}
          </CardContent>
        </Card>
        <Insight title={headline} team={(wonA >= wonB ? da : db)?.team_name} color={teamColor(wonA >= wonB ? da : db)} to="/telemetry" action={t("Open telemetry")}>
          {bestMargin && (bestMargin.name === ahead ? t("{name} also has the best single lap of the two, by {gap}s.", bestMargin) : t("{name} has the best single lap of the two, by {gap}s.", bestMargin))}
        </Insight>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("Lap times")}</CardTitle>
          <CardDescription>{t("Seconds per lap, lower is faster. The spikes are pit stops and safety cars.")}</CardDescription>
        </CardHeader>
        <CardContent>
          {data.length ? (
            <ChartContainer config={config} className="aspect-auto h-80 w-full">
              <LineChart data={data} margin={{ left: -8, right: 14, top: 10 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="lap" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} domain={["dataMin - 1", "dataMax + 1"]} tickFormatter={(v) => Number(v).toFixed(0)} />
                <ChartTooltip cursor={tooltipCursor} content={<ChartTooltipContent labelFormatter={(_, pl) => t("Lap {n}", { n: pl?.[0]?.payload?.lap })} />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Line dataKey="A" type="monotone" stroke="var(--color-A)" strokeWidth={2.5} dot={endDot(data.length - 1, inkA)} connectNulls isAnimationActive={false} />
                <Line dataKey="B" type="monotone" stroke="var(--color-B)" strokeWidth={2.5} dot={endDot(data.length - 1, inkB)} connectNulls isAnimationActive={false} />
              </LineChart>
            </ChartContainer>
          ) : (
            <ChartEmpty loading={!laps.length} text={t("Lap times are not available in this session.")} />
          )}
        </CardContent>
      </Card>

      <div className="board board-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("Pace")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Versus a={nameA} b={nameB} colors={[inkA, inkB]} rows={pace} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("Session")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Versus a={nameA} b={nameB} colors={[inkA, inkB]} rows={race} />
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}

// Dims the weaker of the two values.
function Duel({ label, a, b, format, lower }: { label: string; a?: number | null; b?: number | null; format: (v: number) => string; lower?: boolean }) {
  const better = (x?: number | null, y?: number | null) => x == null || y == null || x === y || x < y === !!lower;
  return (
    <div>
      <dd data-better={better(a, b)}>{a == null ? "—" : format(a)}</dd>
      <dt>{label}</dt>
      <dd data-better={better(b, a)}>{b == null ? "—" : format(b)}</dd>
    </div>
  );
}
