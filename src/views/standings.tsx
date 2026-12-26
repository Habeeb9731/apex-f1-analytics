import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import type { Driver, Meeting, Session } from "@/api";
import { api, teamColor } from "@/api";
import { isPast, useData } from "@/lib/f1";
import { num, t } from "@/lib/i18n";
import { ChartEmpty, DataNote, DriverAvatar, tooltipCursor } from "@/components/dashboard";
import { ARTWORK_YEAR, cars } from "@/lib/grid-2026";
import { CarArt, PageShell, Podium, TeamPoster, lastName, titleCase } from "@/components/site";
import { Bars, Insight, TeamLogo, TeamMark, Ticks, endDot, inkOf } from "@/components/widgets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type Tab = "drivers" | "teams";
// Series keys become CSS variable names in ChartContainer, so strip spaces and punctuation from team names.
const teamKey = (name: string) => `t${String(name).replace(/\W+/g, "_")}`;

export function StandingsView({ drivers: latest, champ, teams, year }: { drivers: Driver[]; champ: any[]; teams: any[]; year: number }) {
  const location = useLocation();
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get("tab") === "teams" ? "teams" : "drivers"));
  const [selected, setSelected] = useState<string[]>([]);
  const sessionsQ = useData<Session[]>([year], "/sessions", { year });
  const meetingsQ = useData<Meeting[]>([year], "/meetings", { year });
  const gpKeys = new Set((meetingsQ.data ?? []).filter((m) => m.meeting_name.toLowerCase().includes("grand prix") && !m.is_cancelled).map((m) => m.meeting_key));
  const races = (sessionsQ.data ?? []).filter((s) => s.session_name === "Race" && gpKeys.has(s.meeting_key) && isPast(s.date_end || s.date_start));
  // Drivers who were replaced during the season are missing from the latest race, so look their numbers up.
  const missing = latest.length ? champ.map((r) => r.driver_number).filter((n) => !latest.some((d) => d.driver_number === n)) : [];
  const replacedQ = useQuery({
    queryKey: ["replaced-drivers", year, missing],
    enabled: missing.length > 0 && !!sessionsQ.data,
    queryFn: async () => {
      const season = new Set(sessionsQ.data!.map((s) => s.session_key));
      const rows = await Promise.all(missing.map((n) => api<(Driver & { session_key: number })[]>("/drivers", { driver_number: n })));
      return rows.map((r) => r.filter((d) => season.has(d.session_key)).at(-1)).filter((d): d is Driver & { session_key: number } => !!d);
    },
  });
  const drivers: Driver[] = [...latest, ...(replacedQ.data ?? [])];

  const progressionQ = useQuery({
    queryKey: ["championship-progression", year, tab, races.map((r) => r.session_key)],
    enabled: races.length > 0,
    staleTime: 1000 * 60 * 60,
    queryFn: async () => {
      const endpoint = tab === "drivers" ? "/championship_drivers" : "/championship_teams";
      const keyOf = (x: any) => (tab === "drivers" ? `d${x.driver_number}` : teamKey(x.team_name));
      return Promise.all(
        races.map(async (r, i) => {
          try {
            const values = await api<any[]>(endpoint, { session_key: r.session_key });
            return { round: `R${i + 1}`, ...Object.fromEntries(values.map((v) => [keyOf(v), v.points_current])) };
          } catch {
            return { round: `R${i + 1}` };
          }
        }),
      );
    },
  });

  const teamColorOf = (name: string) => "#" + (drivers.find((d) => d.team_name === name)?.team_colour || "9298a5");
  const base =
    tab === "drivers"
      ? champ.slice(0, 8).map((x) => {
          const d = drivers.find((v) => v.driver_number === x.driver_number);
          return { key: `d${x.driver_number}`, label: d?.name_acronym || `#${x.driver_number}`, color: teamColor(d) };
        })
      : teams.slice(0, 8).map((x) => ({ key: teamKey(x.team_name), label: x.team_name as string, color: teamColorOf(x.team_name) }));
  // Teammates share a colour, so the second one gets a dashed line.
  const choices = base.map((c, i) => ({ ...c, color: inkOf(c.color), dash: base.slice(0, i).some((x) => x.color === c.color) }));
  const selectedKeys = selected.length ? selected : choices.slice(0, 4).map((c) => c.key);
  const config = Object.fromEntries(choices.map((c) => [c.key, { label: c.label, color: c.color }])) satisfies ChartConfig;
  const rows = tab === "drivers" ? champ : teams;
  const lead = rows[0]?.points_current ?? 0;
  const leaders = rows.slice(0, 3).map((r) => drivers.find((d) => (tab === "drivers" ? d.driver_number === r.driver_number : d.team_name === r.team_name)));
  const nameOf = (i: number) => (tab === "drivers" ? lastName(drivers.find((d) => d.driver_number === rows[i]?.driver_number)) : (rows[i]?.team_name ?? "—"));
  // The smallest gap between neighbours in the top ten.
  const tight = rows
    .slice(0, 9)
    .flatMap((r, i) => (rows[i + 1] ? [{ position: i + 1, gap: (r.points_current ?? 0) - (rows[i + 1].points_current ?? 0) }] : []))
    .sort((a, b) => a.gap - b.gap)[0];

  return (
    <PageShell
      title={tab === "drivers" ? t("Drivers’ championship") : t("Constructors’ championship")}
      lead={t("{year} season", { year })}
      context="none"
      team={leaders[0] && teamColor(leaders[0])}
      controls={
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as Tab);
            setSelected([]);
          }}
        >
          <TabsList aria-label={t("Championship")}>
            <TabsTrigger value="drivers">{t("Drivers")}</TabsTrigger>
            <TabsTrigger value="teams">{t("Constructors")}</TabsTrigger>
          </TabsList>
        </Tabs>
      }
      stats={
        rows.length > 1
          ? [
              { label: t("Leader"), value: tab === "drivers" ? lastName(leaders[0]) : rows[0].team_name },
              { label: t("Points"), value: num(lead) },
              { label: t("Lead"), value: `+${num(lead - (rows[1].points_current ?? 0))}` },
            ]
          : undefined
      }
      art={tab === "drivers" ? <Podium drivers={leaders} /> : <CarArt driver={leaders[0]} />}
    >
        {tab === "teams" && year === ARTWORK_YEAR && (
          <section className="posters" aria-label={t("Teams in championship order")}>
            {teams.map((t, i) => {
              const car = cars.find((c) => c.team === t.team_name);
              const crew = drivers.filter((d) => d.team_name === t.team_name).slice(0, 2).map(lastName);
              return car && <TeamPoster key={car.team} car={car} position={t.position_current ?? i + 1} points={t.points_current ?? 0} drivers={crew} />;
            })}
          </section>
        )}
        {tab === "teams" && rows.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t("Points by team")}</CardTitle>
              <CardDescription>{t("Championship total, {year}", { year })}</CardDescription>
            </CardHeader>
            <CardContent>
              <Bars
                label={t("Points by team")}
                format={(v) => t("{n} pts", { n: num(v) })}
                bars={teams.map((t, i) => ({ key: t.team_name, name: t.team_name, value: t.points_current ?? 0, highlight: i === 0, label: <TeamMark team={t.team_name} drivers={drivers} /> }))}
              />
            </CardContent>
          </Card>
        )}
        <div className="board board-main">
        <Card>
          <CardHeader>
            <CardTitle>{t("Full standings")}</CardTitle>
            <CardDescription>{t("Latest OpenF1 snapshot for {year}", { year })}</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            {rows.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Pos")}</TableHead>
                    <TableHead>{tab === "drivers" ? t("Driver") : t("Constructor")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("Share of leader")}</TableHead>
                    <TableHead className="text-right">{t("Points")}</TableHead>
                    <TableHead className="text-right">{t("Gap")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((x, i) => {
                    const d = drivers.find((v) => v.driver_number === x.driver_number);
                    const team = x.team_name || d?.team_name;
                    return (
                      <TableRow key={x.driver_number ?? x.team_name ?? i}>
                        <TableCell className="tabular-nums text-muted-foreground">{x.position_current ?? i + 1}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-3">
                            {tab === "drivers" && <DriverAvatar driver={d} className="size-10" />}
                            {tab === "teams" && <TeamMark team={team} drivers={drivers} />}
                            <span>
                              <span className="block font-medium">{tab === "drivers" ? (d ? titleCase(d.full_name) : x.full_name || `#${x.driver_number}`) : team}</span>
                              {tab === "drivers" && <span className="block text-xs text-muted-foreground">{team || "—"}</span>}
                            </span>
                          </span>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <span className="flex items-center gap-4">
                            <Ticks value={x.points_current ?? 0} max={lead || 1} color={inkOf(tab === "drivers" ? teamColor(d) : teamColorOf(team))} />
                            {tab === "drivers" && <TeamLogo team={team} className="max-md:hidden" />}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{x.points_current == null ? "—" : num(x.points_current)}</TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{i ? `−${num(Math.max(0, lead - (x.points_current ?? 0)))}` : "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <ChartEmpty loading={false} text={t("Historical championship snapshots are not available for this session.")} className="mx-(--card-spacing) w-auto" />
            )}
          </CardContent>
        </Card>

        <div className="stack stay">
        {rows.length > 1 && (
          <Insight
            title={
              tab === "drivers"
                ? t("{name} is {n} points clear.", { name: nameOf(0), n: num(lead - (rows[1].points_current ?? 0)) })
                : t("{name} are {n} points clear.", { name: nameOf(0), n: num(lead - (rows[1].points_current ?? 0)) })
            }
            team={leaders[0]?.team_name}
            to={tab === "teams" ? "/garage" : "/compare"}
            action={tab === "teams" ? t("Visit the garage") : t("Compare drivers")}
          >
            {tight &&
              (tight.gap === 0
                ? t("The closest fight is for P{position}: {a} is level with {b}.", { position: tight.position, a: nameOf(tight.position - 1), b: nameOf(tight.position) })
                : tight.gap === 1
                  ? t("The closest fight is for P{position}: {a} is 1 point ahead of {b}.", { position: tight.position, a: nameOf(tight.position - 1), b: nameOf(tight.position) })
                  : t("The closest fight is for P{position}: {a} is {gap} points ahead of {b}.", { position: tight.position, a: nameOf(tight.position - 1), gap: num(tight.gap), b: nameOf(tight.position) }))}
          </Insight>
        )}
        <Card>
          <CardHeader>
            <CardTitle>{t("How the points built up")}</CardTitle>
            <CardDescription>{t("Total after each Grand Prix. Tap a name to add or remove it.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ToggleGroup type="multiple" size="sm" value={selectedKeys} onValueChange={setSelected} className="flex-wrap">
              {choices.map((c) => (
                <ToggleGroupItem key={c.key} value={c.key} aria-label={t("Toggle {name}", { name: c.label })}>
                  <svg width="16" height="4" aria-hidden>
                    <line x1="0" x2="16" y1="2" y2="2" stroke={c.color} strokeWidth="3" strokeDasharray={c.dash ? "4 2" : undefined} />
                  </svg>
                  {c.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {progressionQ.data?.length ? (
              <ChartContainer config={config} className="aspect-auto h-96 w-full">
                <LineChart data={progressionQ.data} margin={{ left: -14, right: 14, top: 10 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="round" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
                  <YAxis tickLine={false} axisLine={false} />
                  <ChartTooltip cursor={tooltipCursor} content={<ChartTooltipContent labelFormatter={(_, pl) => t("Round {n}", { n: String(pl?.[0]?.payload?.round).slice(1) })} />} />
                  {selectedKeys.map((key) => {
                    const c = choices.find((x) => x.key === key);
                    const color = c?.color ?? "var(--muted-foreground)";
                    return <Line key={key} dataKey={key} type="monotone" stroke={color} strokeWidth={2.5} strokeDasharray={c?.dash ? "7 4" : undefined} dot={endDot(progressionQ.data.length - 1, color)} connectNulls isAnimationActive={false} />;
                  })}
                </LineChart>
              </ChartContainer>
            ) : (
              <ChartEmpty
                loading={progressionQ.isLoading || sessionsQ.isLoading || meetingsQ.isLoading}
                text={t("Historical championship snapshots are not available for these rounds.")}
              />
            )}
            <DataNote>{t("Rounds OpenF1 has no snapshot for are left out, not estimated.")}</DataNote>
          </CardContent>
        </Card>
        </div>
        </div>
    </PageShell>
  );
}
