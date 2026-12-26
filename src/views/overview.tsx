import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import type { Driver, Meeting, Session } from "@/api";
import { teamColor } from "@/api";
import { fmtDate, useData } from "@/lib/f1";
import { secs, nameOf, num, shortRace, t } from "@/lib/i18n";
import { ChartEmpty, DriverAvatar, tooltipCursor } from "@/components/dashboard";
import { lastName, titleCase } from "@/components/site";
import { Curve, DotMatrix, Figure, Insight, Row, Rows, TeamLogo, TeamMark, Ticks, endDot, inkOf } from "@/components/widgets";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ScrollArea } from "@/components/ui/scroll-area";

const OUT = 11;

// "+1 LAP" or "+2 LAPS" from the timing data.
const lapGap = (text: string) => {
  const m = /^\+(\d+) LAPS?$/i.exec(text);
  return m ? t(m[1] === "1" ? "+{n} Lap" : "+{n} Laps", { n: m[1] }) : text;
};

export type OverviewProps = {
  year: number;
  meeting?: Meeting;
  grandPrixMeetings: Meeting[];
  completedCount: number;
  completedKeys: Set<number>;
  nextMeeting?: Meeting;
  champ: any[];
  champLoading: boolean;
  constructors: any[];
  standingsDrivers: Driver[];
  recentMeeting?: Meeting;
  recentResults: any[];
  recentResultsLoading: boolean;
  recentResultsError: unknown;
  recentDrivers: Driver[];
  byLap: { lap: number; lap_duration?: number }[];
  lapsLoading: boolean;
  raceSessions: Session[];
  onSelectMeeting: (key: number) => void;
};

export function OverviewView(p: OverviewProps) {
  const navigate = useNavigate();
  const leader = p.champ[0];
  const driverOf = (n?: number) => p.standingsDrivers.find((d) => d.driver_number === n);
  const leaderDriver = driverOf(leader?.driver_number);
  const second = p.champ[1];
  const lead = (leader?.points_current ?? 0) - (second?.points_current ?? 0);
  const total = p.grandPrixMeetings.length;
  const finished = total > 0 && p.completedCount === total;
  const recentPodium = p.recentResults.filter((r) => r.position && r.position <= 3).sort((a, b) => a.position - b.position);
  const paceConfig = { lap_duration: { label: t("Fastest lap (s)"), color: "var(--chart-1)" } } satisfies ChartConfig;

  // The leader's season, race by race.
  const leaderQ = useData<any[]>([leader?.driver_number], "/session_result", { driver_number: leader?.driver_number });
  const rounds = p.grandPrixMeetings.flatMap((m, i) => {
    const session = p.raceSessions.find((s) => s.meeting_key === m.meeting_key);
    const result = leaderQ.data?.find((r) => r.session_key === session?.session_key);
    return result ? [{ round: i + 1, name: shortRace(m.meeting_name), result }] : [];
  });
  const wins = rounds.filter((r) => r.result.position === 1).length;
  let sum = 0;
  const running = rounds.map((r) => (sum += Number(r.result.points ?? 0)));
  const finishText = (r: any) => (r.dsq ? t("Disqualified") : r.dns ? t("Did not start") : r.dnf || !r.position ? t("Did not finish") : `P${r.position}`);
  // The record under the leader's card, one whole sentence per case.
  const recordValues = { wins, n: rounds.length, lead, name: second ? lastName(driverOf(second.driver_number)) : "" };
  const record =
    rounds.length === 0
      ? ""
      : !second
        ? wins === 1
          ? t("{wins} win from {n} Grands Prix.", recordValues)
          : t("{wins} wins from {n} Grands Prix.", recordValues)
        : wins === 1
          ? t("{wins} win from {n} Grands Prix, {lead} points ahead of {name}.", recordValues)
          : t("{wins} wins from {n} Grands Prix, {lead} points ahead of {name}.", recordValues);

  return (
    <div className="stack">
      <section className="board board-3">
        <div className="stack">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <DriverAvatar driver={leaderDriver} className="size-10" />
                {leaderDriver ? titleCase(leaderDriver.full_name) : t("Championship leader")}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-[auto_1fr] items-end gap-6">
              <Figure value={leader?.points_current ?? "—"} note={second ? t("points, {lead} clear of {name}", { lead, name: lastName(driverOf(second.driver_number)) }) : t("points")} />
              <Curve values={running} labels={["R1", `R${rounds.at(-1)?.round}`]} label={t("Points from Grands Prix, building to {sum}", { sum })} />
            </CardContent>
          </Card>
          <Card className="grow">
            <CardHeader>
              <CardTitle>{t("Constructors")}</CardTitle>
              <CardDescription>{t("Points against the leading team")}</CardDescription>
              <CardAction>
                <Button variant="outline" size="sm" onClick={() => navigate("/standings?tab=teams")}>
                  {t("View all")}
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {p.constructors.length ? (
                <Rows>
                  {p.constructors.slice(0, 6).map((team) => (
                    <Row
                      key={team.team_name}
                      lead={<TeamMark team={team.team_name} drivers={p.standingsDrivers} />}
                      title={team.team_name}
                      note={`P${team.position_current}`}
                    >
                      <Ticks value={team.points_current ?? 0} max={p.constructors[0].points_current || 1} count={12} />
                      <b className="w-9 text-right">{team.points_current ?? "—"}</b>
                    </Row>
                  ))}
                </Rows>
              ) : (
                <ChartEmpty loading={p.champLoading} text={t("Constructor snapshot unavailable for this session.")} />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <CardHeader>
              <CardTitle>{leaderDriver ? t("Where {name} finished", { name: lastName(leaderDriver) }) : t("Race finishes")}</CardTitle>
              <CardDescription>{t("Finishing position in each Grand Prix")}</CardDescription>
            </CardHeader>
            <CardContent>
              {rounds.length ? (
                <DotMatrix
                  rows={12}
                  yLabels={{ 0: "P1", 4: "P5", 9: "P10", [OUT]: t("Out") }}
                  xLabels={[`R${rounds[0].round}`, `R${rounds[Math.floor(rounds.length / 2)].round}`, `R${rounds.at(-1)!.round}`]}
                  label={rounds.map((r) => `${r.name} ${finishText(r.result)}`).join(", ")}
                  columns={rounds.map(({ round, name, result: r }) => {
                    const out = r.dnf || r.dns || r.dsq || !r.position;
                    const row = out ? OUT : Math.min(10, r.position - 1);
                    return {
                      key: round,
                      tip: `${name}: ${finishText(r)}`,
                      dots: out
                        ? [{ row, color: "var(--muted-foreground)" }]
                        : [0, 1, 2].filter((k) => row + k < OUT).map((k) => ({ row: row + k, opacity: [1, 0.5, 0.25][k] })),
                    };
                  })}
                />
              ) : (
                <ChartEmpty loading={leaderQ.isLoading || p.champLoading} text={t("No race results yet this season.")} />
              )}
            </CardContent>
          </Card>
          <Card className="grow">
            <CardHeader>
              <CardTitle>{p.recentMeeting?.meeting_name ? nameOf(p.recentMeeting.meeting_name) : t("Latest race")}</CardTitle>
              <CardDescription>{p.recentMeeting ? t("Podium, {date}", { date: fmtDate(p.recentMeeting.date_end ?? p.recentMeeting.date_start, { day: "numeric", month: "long" }) }) : t("Podium")}</CardDescription>
              <CardAction>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (p.recentMeeting) p.onSelectMeeting(p.recentMeeting.meeting_key);
                    navigate("/race");
                  }}
                >
                  {t("Full result")}
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {recentPodium.length ? (
                <Rows>
                  {recentPodium.map((r) => {
                    const d = p.recentDrivers.find((x) => x.driver_number === r.driver_number);
                    return (
                      <Row key={r.driver_number} lead={<DriverAvatar driver={d} className="size-10" />} title={d ? titleCase(d.full_name) : t("Driver {n}", { n: r.driver_number })} note={d?.team_name}>
                        <b>{r.position === 1 ? t("Winner") : typeof r.gap_to_leader === "number" ? `+${secs(r.gap_to_leader, 3)}` : r.gap_to_leader == null ? "—" : lapGap(String(r.gap_to_leader))}</b>
                      </Row>
                    );
                  })}
                </Rows>
              ) : (
                <ChartEmpty loading={p.recentResultsLoading} text={p.recentResultsError ? String((p.recentResultsError as Error).message) : t("Race results are unavailable.")} />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="stack max-[1179px]:col-span-full">
          {leaderDriver ? (
            <Insight
              title={finished ? t("{name} is the {year} champion.", { name: lastName(leaderDriver), year: p.year }) : t("{name} leads the {year} championship.", { name: lastName(leaderDriver), year: p.year })}
              team={leaderDriver.team_name}
              to="/standings"
              action={t("View standings")}
            >
              {record}
              {p.nextMeeting && ` ${t("Next up: {meeting}, {date}.", { meeting: nameOf(p.nextMeeting.meeting_name), date: fmtDate(p.nextMeeting.date_start, { day: "numeric", month: "long" }) })}`}
            </Insight>
          ) : (
            <Insight title={p.nextMeeting ? t("Next up: {meeting}", { meeting: nameOf(p.nextMeeting.meeting_name) }) : t("The {year} season", { year: p.year })} to="/race" action={t("Race weekend")}>
              {p.nextMeeting && `${p.nextMeeting.location}, ${fmtDate(p.nextMeeting.date_start, { day: "numeric", month: "long" })}.`}
            </Insight>
          )}
          <Card className="grow">
            <CardHeader>
              <CardTitle>{t("Race calendar")}</CardTitle>
              <CardDescription>{t("{done} of {total} rounds completed. Pick one to load it.", { done: p.completedCount, total })}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
              <Ticks value={p.completedCount} max={total || 1} count={total || 24} />
              <ScrollArea className="h-80 min-[1180px]:h-0 min-[1180px]:min-h-72 min-[1180px]:flex-[1_1_0px]">
                <div className="rows mx-0! pr-3">
                  {p.grandPrixMeetings.map((m, i) => (
                    <button key={m.meeting_key} type="button" className="row" aria-pressed={m.meeting_key === p.meeting?.meeting_key} onClick={() => p.onSelectMeeting(m.meeting_key)}>
                      <span className="pos">{i + 1}</span>
                      <span className="row-text">
                        <strong>{shortRace(m.meeting_name)}</strong>
                      </span>
                      <span className="text-sm">{p.completedKeys.has(m.meeting_key) ? fmtDate(m.date_end ?? m.date_start, { day: "numeric", month: "short" }) : t("Upcoming, {date}", { date: fmtDate(m.date_end ?? m.date_start, { day: "numeric", month: "short" }) })}</span>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="board board-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("Drivers’ championship")}</CardTitle>
            <CardDescription>{t("After the {race}", { race: p.recentMeeting?.meeting_name ? nameOf(p.recentMeeting.meeting_name) : t("latest available round") })}</CardDescription>
            <CardAction>
              <Button variant="outline" size="sm" onClick={() => navigate("/standings")}>
                {t("Full standings")} <ChevronRight data-icon="inline-end" />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {p.champ.length ? (
              <Rows>
                {p.champ.slice(0, 8).map((row, i) => {
                  const d = driverOf(row.driver_number);
                  return (
                    <Row
                      key={row.driver_number}
                      lead={
                        <>
                          <span className="pos">{row.position_current ?? i + 1}</span>
                          <DriverAvatar driver={d} className="size-10" />
                        </>
                      }
                      title={d ? titleCase(d.full_name) : row.full_name || t("Driver {n}", { n: row.driver_number })}
                      note={row.team_name || d?.team_name}
                    >
                      <TeamLogo team={d?.team_name} className="max-sm:hidden" />
                      <Ticks value={row.points_current ?? 0} max={leader?.points_current || 1} count={12} color={inkOf(teamColor(d))} />
                      <b className="w-9 text-right">{row.points_current ?? "—"}</b>
                    </Row>
                  );
                })}
              </Rows>
            ) : (
              <ChartEmpty loading={p.champLoading} text={t("Championship snapshots are unavailable.")} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Fastest lap by lap")}</CardTitle>
            <CardDescription>{t("The quickest time anyone set on each lap, in seconds")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {p.byLap.length ? (
              <ChartContainer config={paceConfig} className="aspect-auto h-72 w-full lg:h-0 lg:min-h-72 lg:flex-[1_1_0px]">
                <AreaChart data={p.byLap} margin={{ left: -12, right: 14, top: 12 }}>
                  <defs>
                    <linearGradient id="fillPace" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-lap_duration)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="var(--color-lap_duration)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="lap" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} domain={["dataMin - 1", "dataMax + 1"]} tickFormatter={(v) => Number(v).toFixed(0)} />
                  <ChartTooltip cursor={tooltipCursor} content={<ChartTooltipContent labelFormatter={(_, pl) => t("Lap {n}", { n: pl?.[0]?.payload?.lap })} />} />
                  <Area dataKey="lap_duration" type="monotone" stroke="var(--color-lap_duration)" fill="url(#fillPace)" strokeWidth={2.5} connectNulls isAnimationActive={false} dot={endDot(p.byLap.length - 1, "var(--primary)")} />
                </AreaChart>
              </ChartContainer>
            ) : (
              <ChartEmpty loading={p.lapsLoading} text={t("Lap timing is not available for this session.")}className="h-full" />
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
