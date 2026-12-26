import type { CSSProperties } from "react";
import type { Driver } from "@/api";
import { useData } from "@/lib/f1";
import { secs, nameOf, num, t } from "@/lib/i18n";
import { ChartEmpty, DriverAvatar } from "@/components/dashboard";
import { useSite } from "@/lib/site";
import { CarArt, PageShell, lastName, titleCase } from "@/components/site";
import { Bars, Insight, TeamMark, Ticks } from "@/components/widgets";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Pirelli's sidewall colours. Every stint also carries its letter, so colour is never the only cue.
const compounds: Record<string, string> = { soft: "#e5322d", medium: "#eab308", hard: "#a9aeb8", intermediate: "#2f9e58", wet: "#2f7de0" };
const tyre = (compound?: string) => ({ "--tyre": compounds[(compound ?? "").toLowerCase()] ?? "var(--muted-foreground)" }) as CSSProperties;

export function StrategyView({ drivers, sessionKey }: { drivers: Driver[]; sessionKey?: number }) {
  const { winner } = useSite();
  const q = useData<any[]>([sessionKey], "/stints", { session_key: sessionKey });
  const pit = useData<any[]>([sessionKey], "/pit", { session_key: sessionKey });
  const resultsQ = useData<any[]>([sessionKey], "/session_result", { session_key: sessionKey });
  const stints = q.data ?? [];
  const pitRecords = pit.data ?? [];
  const numbers = [...new Set(stints.map((s) => s.driver_number))];
  const max = Math.max(...stints.map((s) => s.lap_end ?? s.lap_start ?? 0), 1);
  const avgLane = pitRecords.length
    ? pitRecords.reduce((s, p) => s + (p.lane_duration ?? p.pit_duration ?? 0), 0) / pitRecords.length
    : null;
  const driverOf = (n: number) => drivers.find((d) => d.driver_number === n);

  const order = new Map((resultsQ.data ?? []).map((r) => [r.driver_number, r.position ?? 99]));
  numbers.sort((x, y) => (order.get(x) ?? 99) - (order.get(y) ?? 99));
  const used = [...new Set(stints.map((s) => (s.compound || "").toLowerCase()).filter((c) => compounds[c]))];
  // Time standing still is only published for recent seasons; older ones have pit lane time.
  const still = pitRecords.some((p) => p.stop_duration != null);
  const timeOf = (p: any): number | null => (still ? p.stop_duration : (p.lane_duration ?? p.pit_duration)) ?? null;
  const timed = pitRecords.filter((p) => timeOf(p) != null).sort((x, y) => timeOf(x)! - timeOf(y)!);
  const quickest = timed[0];
  const best = new Map<string, any>();
  for (const p of timed) {
    const team = driverOf(p.driver_number)?.team_name;
    if (team && !best.has(team)) best.set(team, p);
  }
  const common = [1, 2, 3, 4, 5].map((n) => [n, numbers.filter((d) => stints.filter((s) => s.driver_number === d).length === n + 1).length]).sort((x, y) => y[1] - x[1])[0];

  return (
    <PageShell
      title={t("Tire strategy")}
      stats={[
        { label: t("Pit stops"), value: pitRecords.length || "—" },
        { label: t("Average pit lane time"), value: avgLane != null ? secs(avgLane, 2) : "—" },
        { label: t("Drivers"), value: numbers.length || "—" },
      ]}
      art={<CarArt driver={winner} />}
    >
      <Card>
        <CardHeader>
          <CardTitle>{t("Every stint, lap by lap")}</CardTitle>
          <CardDescription>{t("One tick is one lap. Drivers in finishing order.")}</CardDescription>
          <CardAction className="tyres only-wide">
            {used.map((name) => (
              <span key={name} className="capitalize" style={tyre(name)}>
                <i /> {nameOf(name)}
              </span>
            ))}
          </CardAction>
        </CardHeader>
        <CardContent>
          {stints.length ? (
            <div className="stints -mx-2">
              {numbers.map((n) => {
                const d = driverOf(n);
                const own = stints.filter((s) => s.driver_number === n).sort((x, y) => (x.lap_start ?? 0) - (y.lap_start ?? 0));
                return (
                  <div key={n} className="stint-row">
                    <strong>
                      <TeamMark team={d?.team_name} drivers={drivers} />
                      <span className="max-sm:hidden">{d ? lastName(d) : `#${n}`}</span>
                      <span className="sm:hidden">{d?.name_acronym ?? n}</span>
                    </strong>
                    <div className="stint-track">
                      {own.map((s, i) => {
                        const start = s.lap_start ?? 1;
                        const count = Math.max(1, (s.lap_end ?? start) - start + 1);
                        const compound = titleCase(s.compound ? nameOf(s.compound.toLowerCase()) : t("unknown tyre"));
                        const text = s.tyre_age_at_start
                          ? t("{compound}, laps {from} to {to}, already {age} laps old", { compound, from: start, to: start + count - 1, age: s.tyre_age_at_start })
                          : t("{compound}, laps {from} to {to}", { compound, from: start, to: start + count - 1 });
                        return (
                          <Tooltip key={i}>
                            <TooltipTrigger asChild>
                              <div className="stint" tabIndex={0} aria-label={`${d ? lastName(d) : n}: ${text}`} style={{ ...tyre(s.compound), width: `${(count / max) * 100}%` }}>
                                <span aria-hidden className="ticks" style={{ "--n": count } as CSSProperties} />
                                <b aria-hidden>{s.compound?.[0] ?? "?"}</b>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>{text}</TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                    <span>{((n) => t(n === 1 ? "{n} lap" : "{n} laps", { n }))(Math.max(...own.map((s) => s.lap_end ?? 0)))}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <ChartEmpty loading={q.isLoading} text={t("Tire stints are not available for this session.")} />
          )}
        </CardContent>
      </Card>

      <div className="board board-3">
        <Insight
          title={
            quickest
              ? t(still ? "{team} made the fastest stop: {time} seconds." : "{team} had the quickest pit lane visit: {time} seconds.", {
                  team: driverOf(quickest.driver_number)?.team_name ?? t("The quickest crew"),
                  time: num(timeOf(quickest)!, 1),
                })
              : t("No timed pit stops in this session.")
          }
          team={driverOf(quickest?.driver_number)?.team_name}
          to="/race"
          action={t("Race result")}
        >
          {quickest && t("{name} came in on lap {lap}. ", { name: lastName(driverOf(quickest.driver_number)), lap: quickest.lap_number })}
          {stints.length > 0 &&
            common[1] > 0 &&
            (common[0] === 1
              ? t("{done} of {total} drivers stopped once.", { done: common[1], total: numbers.length })
              : common[0] === 2
                ? t("{done} of {total} drivers stopped twice.", { done: common[1], total: numbers.length })
                : t("{done} of {total} drivers stopped {n} times.", { done: common[1], total: numbers.length, n: common[0] }))}
        </Insight>
        <Card className="wide">
          <CardHeader>
            <CardTitle>{t("Best stop by team")}</CardTitle>
            <CardDescription>{still ? t("Seconds standing still, quickest first") : t("Seconds in the pit lane, quickest first")}</CardDescription>
          </CardHeader>
          <CardContent>
            {best.size ? (
              <Bars
                label={t("Best stop by team")}
                format={(v) => secs(v, 1)}
                bars={[...best].map(([team, p], i) => ({ key: team, name: team, value: timeOf(p)!, highlight: i === 0, label: <TeamMark team={team} drivers={drivers} /> }))}
              />
            ) : (
              <ChartEmpty loading={pit.isLoading} text={t("Pit stop records are not available.")} />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("All pit stops")}</CardTitle>
          <CardDescription>{t("In the order they happened")}</CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {pitRecords.length ? (
            <div className="scroll-table">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Lap")}</TableHead>
                  <TableHead>{t("Driver")}</TableHead>
                  <TableHead className="hidden md:table-cell">{t("Team")}</TableHead>
                  <TableHead className="text-right">{t("Pit lane")}</TableHead>
                  {still && <TableHead className="text-right">{t("Standing still")}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pitRecords.map((p, i) => {
                  const d = driverOf(p.driver_number);
                  const lane = p.lane_duration ?? p.pit_duration;
                  return (
                    <TableRow key={i}>
                      <TableCell className="tabular-nums text-muted-foreground">{p.lap_number ?? "—"}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-3 font-medium">
                          <DriverAvatar driver={d} className="size-10" />
                          {d ? titleCase(d.full_name) : `#${p.driver_number}`}
                        </span>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        <span className="flex items-center gap-3">
                          <TeamMark team={d?.team_name} drivers={drivers} />
                          {d?.team_name}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{lane != null ? secs(lane, 1) : "—"}</TableCell>
                      {still && (
                        <TableCell className="text-right font-semibold tabular-nums">
                          <span className="flex items-center justify-end gap-4">
                            <Ticks value={p.stop_duration ?? 0} max={Math.max(...timed.map((x) => timeOf(x)!))} className="only-wide" />
                            <span className="w-10">{p.stop_duration != null ? secs(p.stop_duration, 1) : "—"}</span>
                          </span>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          ) : (
            <ChartEmpty loading={pit.isLoading} text={t("Pit stop records are not available.")} className="mx-(--card-spacing) w-auto" />
          )}
        </CardContent>
      </Card>
    </PageShell>
  );
}
