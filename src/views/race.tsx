import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import type { Driver, Meeting, Session } from "@/api";
import { teamColor } from "@/api";
import { downloadCsv, fmtDate, fmtTime, useData } from "@/lib/f1";
import { nameOf, num, t } from "@/lib/i18n";
import { ChartEmpty, DriverAvatar, SelectField, driverOptions, tooltipCursor } from "@/components/dashboard";
import { PageShell, Podium, lastName, titleCase } from "@/components/site";
import { Insight, Row, Rows, TeamMark, Ticks, endDot } from "@/components/widgets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function RaceView({
  meeting,
  sessions,
  session,
  onSession,
  results,
  drivers,
}: {
  meeting?: Meeting;
  sessions: Session[];
  session?: Session;
  onSession: (s: Session) => void;
  results: any[];
  drivers: Driver[];
}) {
  const [query, setQuery] = useState("");
  const sessionKey = session?.session_key;
  const gridSession = sessions.find((s) => s.session_name === "Qualifying");
  const gridQ = useData<any[]>([gridSession?.session_key], "/starting_grid", { session_key: gridSession?.session_key });
  const gridMap = new Map((gridQ.data ?? []).map((g: any) => [g.driver_number, g.position]));
  const driverOf = (n: number) => drivers.find((x) => x.driver_number === n);
  const top = results.slice(0, 3).map((r) => driverOf(r.driver_number));
  const visible = results.filter((r) => {
    const d = driverOf(r.driver_number);
    return `${d?.full_name} ${d?.team_name}`.toLowerCase().includes(query.toLowerCase());
  });

  const posQ = useData<any[]>([sessionKey], "/position", { session_key: sessionKey });
  const [followed, setFollowed] = useState<number>();
  const focus = driverOf(followed ?? -1) ?? top[0] ?? drivers[0];
  // Positions are recorded only when they change, so carry each one forward from lights out.
  const { chart, numbers } = useMemo(() => {
    const start = session ? new Date(session.date_start).getTime() : 0;
    const points = [...(posQ.data ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    const now: Record<string, number> = {};
    const byMinute = new Map<number, Record<string, number>>();
    for (const p of points) {
      now[`d${p.driver_number}`] = p.position;
      const minute = Math.max(0, Math.round((new Date(p.date).getTime() - start) / 6000) / 10);
      byMinute.set(minute, { minute, ...now });
    }
    return { chart: [...byMinute.values()], numbers: [...new Set(points.map((p) => p.driver_number as number))] };
  }, [posQ.data, session]);
  const config = Object.fromEntries(numbers.map((n) => [`d${n}`, { label: driverOf(n)?.name_acronym ?? `#${n}`, color: "var(--primary)" }])) satisfies ChartConfig;

  const isRace = session?.session_type === "Race";
  const climbers = isRace
    ? results
        .flatMap((r) => {
          const from = Number(gridMap.get(r.driver_number));
          return from && r.position ? [{ r, from, gain: from - r.position }] : [];
        })
        .filter((x) => x.gain > 0)
        .sort((x, y) => y.gain - x.gain)
        .slice(0, 4)
    : [];
  const gapOf = (r: any) => (Array.isArray(r?.gap_to_leader) ? r.gap_to_leader.at(-1) : r?.gap_to_leader);
  const margin = gapOf(results[1]);
  const out = results.filter((r) => r.dnf).length;

  return (
    <PageShell
      title={meeting?.meeting_name ? nameOf(meeting.meeting_name) : t("Race explorer")}
      lead={[meeting?.circuit_short_name || meeting?.location, meeting && fmtDate(session?.date_start ?? meeting.date_start, { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(" · ")}
      context="race"
      team={top[0] && teamColor(top[0])}
      controls={
        sessions.length > 0 && (
          <Tabs
            value={sessionKey == null ? undefined : String(sessionKey)}
            onValueChange={(v) => {
              const s = sessions.find((x) => String(x.session_key) === v);
              if (s) onSession(s);
            }}
          >
            <TabsList aria-label={t("Session")}>
              {sessions.map((s) => (
                <TabsTrigger key={s.session_key} value={String(s.session_key)}>
                  {nameOf(s.session_name)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )
      }
      stats={top[0] ? top.map((d, i) => ({ label: t((["First", "Second", "Third"] as const)[i]), value: lastName(d) })) : undefined}
      art={<Podium drivers={top} />}
    >
      <div className="board board-main">
        <Card>
          <CardHeader>
            <CardTitle>{isRace ? t("Race result") : t("{session} result", { session: session ? nameOf(session.session_name) : t("Session") })}</CardTitle>
            <CardDescription>{results.length ? t("{n} drivers, in finishing order", { n: results.length }) : t("Official order")}</CardDescription>
            <CardAction className="flex gap-2">
              <InputGroup className="w-40">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Find")} aria-label={t("Filter drivers")} />
              </InputGroup>
              <Button variant="outline" size="icon" aria-label={t("Download result as CSV")} title={t("Download CSV")} disabled={!visible.length} onClick={() => downloadCsv("classification.csv", visible)}>
                <Download />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0">
            {visible.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Pos")}</TableHead>
                    <TableHead>{t("Driver")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("Team")}</TableHead>
                    {isRace && <TableHead className="hidden text-right sm:table-cell">{t("Grid")}</TableHead>}
                    <TableHead className="text-right">{t("Gap")}</TableHead>
                    {isRace && <TableHead className="text-right">{t("Points")}</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((r, i) => {
                    const d = driverOf(r.driver_number);
                    const grid = gridMap.get(r.driver_number);
                    const gain = grid && r.position ? Number(grid) - r.position : 0;
                    const status = r.dsq ? "DSQ" : r.dns ? "DNS" : r.dnf ? "DNF" : null;
                    const gap = gapOf(r);
                    return (
                      <TableRow key={r.driver_number}>
                        <TableCell className="tabular-nums text-muted-foreground">{r.position ?? (status ? "–" : i + 1)}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-3 font-medium">
                            <DriverAvatar driver={d} className="size-10" />
                            {d ? titleCase(d.full_name) : `#${r.driver_number}`}
                          </span>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground md:table-cell">
                          <span className="flex items-center gap-3">
                            <TeamMark team={d?.team_name} drivers={drivers} />
                            {d?.team_name || "—"}
                          </span>
                        </TableCell>
                        {isRace && (
                          <TableCell className="hidden text-right tabular-nums sm:table-cell">
                            {gain !== 0 && <span className={gain > 0 ? "up mr-2 text-xs" : "down mr-2 text-xs"}>{gain > 0 ? `▲${gain}` : `▼${-gain}`}</span>}
                            {grid ?? "—"}
                          </TableCell>
                        )}
                        <TableCell className="text-right tabular-nums">
                          {status ? <Badge variant="destructive">{status}</Badge> : gap == null ? "—" : gap === 0 ? t("Leader") : typeof gap === "number" ? `+${num(gap, 3)}` : lapGap(String(gap))}
                        </TableCell>
                        {isRace && <TableCell className="text-right font-semibold tabular-nums">{r.points ?? "—"}</TableCell>}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <ChartEmpty loading={!results.length} text={t("No classification data is available.")}className="mx-(--card-spacing) w-auto" />
            )}
          </CardContent>
        </Card>

        <div className="stack">
          {top[0] && (
            <Insight
              title={
                isRace
                  ? typeof margin === "number"
                    ? t("{name} won by {gap} seconds.", { name: lastName(top[0]), gap: num(margin, 3) })
                    : t("{name} won the race.", { name: lastName(top[0]) })
                  : typeof margin === "number"
                    ? t("{name} was fastest by {gap} seconds.", { name: lastName(top[0]), gap: num(margin, 3) })
                    : t("{name} was fastest.", { name: lastName(top[0]) })
              }
              team={top[0].team_name}
              to="/strategy"
              action={t("See the strategy")}
            >
              {isRace && climbers[0] && `${t("{name} made up the most ground, from P{from} to P{to}.", { name: lastName(driverOf(climbers[0].r.driver_number)), from: climbers[0].from, to: climbers[0].r.position })} `}
              {isRace && (out ? (out === 1 ? t("{n} car retired.", { n: out }) : t("{n} cars retired.", { n: out })) : t("Every car reached the finish."))}
            </Insight>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("Position through the session")}</CardTitle>
              <CardDescription>{t("Minutes from the start. Everyone else in grey.")}</CardDescription>
              <CardAction>
                <SelectField hideLabel label={t("Driver to follow")} value={focus ? String(focus.driver_number) : ""} onValueChange={(v) => setFollowed(Number(v))} options={driverOptions(drivers)} className="w-40" />
              </CardAction>
            </CardHeader>
            <CardContent>
              {chart.length ? (
                <ChartContainer config={config} className="aspect-auto h-80 w-full">
                  <LineChart data={chart} margin={{ left: -24, right: 14, top: 10 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="minute" type="number" domain={[0, "dataMax"]} tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(v) => Math.round(v).toString()} />
                    <YAxis reversed domain={[1, numbers.length]} ticks={[1, 5, 10, 15, 20].filter((t) => t <= numbers.length)} tickLine={false} axisLine={false} />
                    <ChartTooltip cursor={tooltipCursor} content={<ChartTooltipContent labelFormatter={(_, pl) => t("{n} min", { n: Math.floor(pl?.[0]?.payload?.minute ?? 0) })} />} />
                    {[...numbers].sort((x, y) => Number(x === focus?.driver_number) - Number(y === focus?.driver_number)).map((n) => {
                      const on = n === focus?.driver_number;
                      return (
                        <Line
                          key={n}
                          dataKey={`d${n}`}
                          type="stepAfter"
                          stroke={on ? "var(--primary)" : "var(--grid)"}
                          strokeWidth={on ? 3 : 1.5}
                          dot={on ? endDot(chart.length - 1, "var(--primary)") : false}
                          activeDot={on}
                          tooltipType={on ? undefined : "none"}
                          isAnimationActive={false}
                        />
                      );
                    })}
                  </LineChart>
                </ChartContainer>
              ) : (
                <ChartEmpty loading={posQ.isLoading} text={t("Position history is not available for this session.")} />
              )}
            </CardContent>
          </Card>
          {climbers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t("Biggest climbers")}</CardTitle>
                <CardDescription>{t("Places made up from the starting grid")}</CardDescription>
              </CardHeader>
              <CardContent>
                <Rows>
                  {climbers.map(({ r, from, gain }) => {
                    const d = driverOf(r.driver_number);
                    return (
                      <Row key={r.driver_number} lead={<DriverAvatar driver={d} className="size-10" />} title={d ? titleCase(d.full_name) : `#${r.driver_number}`} note={t("P{from} to P{to}", { from, to: r.position })}>
                        <Ticks value={gain} max={climbers[0].gain} count={Math.min(16, climbers[0].gain)} />
                        <b className="up w-9 text-right">+{gain}</b>
                      </Row>
                    );
                  })}
                </Rows>
              </CardContent>
            </Card>
          )}
          <Card className="grow">
            <CardHeader>
              <CardTitle>{t("Race control")}</CardTitle>
              <CardDescription>{t("Official messages, in order")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <Timeline sessionKey={sessionKey} />
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}

// "+1 LAP" or "+2 LAPS" from the timing data.
const lapGap = (text: string) => {
  const m = /^\+(\d+) LAPS?$/i.exec(text);
  return m ? t(m[1] === "1" ? "+{n} Lap" : "+{n} Laps", { n: m[1] }) : titleCase(text);
};

// Race control writes in capitals; sentence case reads better but driver codes in brackets keep theirs.
const sentence = (text = "") => text.toLowerCase().replace(/\([a-z]{3}\)|\b(drs|fia|pu|sc|vsc)\b/g, (m) => m.toUpperCase()).replace(/^\w/, (c) => c.toUpperCase());

function Timeline({ sessionKey }: { sessionKey?: number }) {
  const q = useData<any[]>([sessionKey], "/race_control", { session_key: sessionKey });
  const rows = q.data ?? [];
  if (!rows.length) return <ChartEmpty loading={q.isLoading} text={t("Race control messages are unavailable.")} />;
  return (
    <ScrollArea className="h-96 min-[1180px]:h-0 min-[1180px]:min-h-72 min-[1180px]:flex-[1_1_0px]">
      <ol className="rows mx-0! pr-3">
        {rows.map((e, i) => (
          <li key={i} className="row">
            <i aria-hidden className="flag" data-flag={(e.flag ?? "").toLowerCase()} />
            <div className="min-w-0 flex-1">
              <p className="text-sm">{sentence(e.message)}</p>
              <time className="text-xs text-muted-foreground">
                {fmtTime(e.date)}
                {e.lap_number != null && `, ${t("lap {n}", { n: e.lap_number })}`}
              </time>
            </div>
          </li>
        ))}
      </ol>
    </ScrollArea>
  );
}
