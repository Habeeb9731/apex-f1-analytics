import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { fmtTime, useData } from "@/lib/f1";
import { num, t, unit } from "@/lib/i18n";
import { ChartEmpty, tooltipCursor } from "@/components/dashboard";
import { useSite } from "@/lib/site";
import { PageShell } from "@/components/site";
import { Curve, DotMatrix, Figure, Insight, TickStrip, endDot } from "@/components/widgets";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const COLUMNS = 40;
const WIND_ROWS = 9;

export function WeatherView({ sessionKey }: { sessionKey?: number }) {
  const { meeting } = useSite();
  const temperature = { track: { label: t("Track"), color: "var(--chart-4)" }, air: { label: t("Air"), color: "var(--chart-3)" } } satisfies ChartConfig;
  const q = useData<any[]>([sessionKey], "/weather", { session_key: sessionKey });
  const rows = q.data ?? [];
  const clock = (r: any) => fmtTime(r.date);
  // A sensor dropout is logged as exactly 0 °C on the track, so leave those moments blank.
  const track = (r: any) => (r.track_temperature === 0 && r.air_temperature > 5 ? null : r.track_temperature);
  const data = rows
    .filter((_, i) => i % Math.max(1, Math.ceil(rows.length / 300)) === 0)
    .map((r) => ({ time: clock(r), air: r.air_temperature, track: track(r) }));
  const wet = rows.filter((r) => r.rainfall).length;
  const tracks = rows.map(track).filter((v): v is number => v != null);
  const change = tracks.length ? tracks[tracks.length - 1] - tracks[0] : 0;
  const humidity = rows.map((r) => r.humidity).filter((v) => v != null) as number[];
  const strongest = Math.max(0, ...rows.map((r) => r.wind_speed ?? 0));
  const step = Math.max(0.5, Math.ceil((strongest / WIND_ROWS) * 2) / 2);
  const slots = Math.min(COLUMNS, rows.length);
  const wind = Array.from({ length: slots }, (_, i) => {
    const part = rows.slice(Math.floor((i * rows.length) / slots), Math.floor(((i + 1) * rows.length) / slots));
    return { time: clock(part[0]), speed: part.reduce((sum, r) => sum + (r.wind_speed ?? 0), 0) / part.length };
  });
  const latest = rows.at(-1);
  const fmt = (v: number | null | undefined, sign: string) => (v == null ? "—" : sign.startsWith(" ") ? num(v) + sign : unit(num(v), sign));

  return (
    <PageShell
      title={t("Weather & conditions")}
      stats={[
        { label: t("Air"), value: fmt(latest?.air_temperature, "°C") },
        { label: t("Track"), value: fmt(latest?.track_temperature, "°C") },
        { label: t("Humidity"), value: fmt(latest?.humidity, "%") },
        { label: t("Wind"), value: fmt(latest?.wind_speed, " m/s") },
        { label: t("Pressure"), value: fmt(latest?.pressure, " hPa") },
        { label: t("Rain"), value: latest ? (rows.some((r) => r.rainfall) ? t("Yes") : t("Dry")) : "—" },
      ]}
      art={meeting?.circuit_image && <img src={meeting.circuit_image.replace(/ /g, "%20")} alt="" className="ph-icon" />}
    >
      {rows.length ? (
        <div className="board board-3">
          <Card className="wide">
            <CardHeader>
              <CardTitle>{t("Track and air temperature")}</CardTitle>
              <CardDescription>{t("°C through the session")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={temperature} className="aspect-auto h-64 w-full">
                <LineChart data={data} margin={{ left: -16, right: 14, top: 10 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="time" tickLine={false} axisLine={false} tickMargin={8} minTickGap={40} />
                  <YAxis tickLine={false} axisLine={false} domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]} allowDecimals={false} />
                  <ChartTooltip cursor={tooltipCursor} content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  {(["track", "air"] as const).map((key) => (
                    <Line key={key} dataKey={key} type="monotone" stroke={`var(--color-${key})`} strokeWidth={2.5} dot={endDot(data.length - 1, temperature[key].color)} connectNulls isAnimationActive={false} />
                  ))}
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>
          <Insight title={wet ? t("Rain fell during the session.") : t("It stayed dry from start to finish.")}>
            {Math.abs(change) >= 0.5
              ? change < 0
                ? t("The track cooled by {d}°C over the session.", { d: num(Math.abs(change), 1) })
                : t("The track warmed by {d}°C over the session.", { d: num(Math.abs(change), 1) })
              : t("The track temperature barely moved.")}
            {strongest > 0 && ` ${t("The strongest wind was {w} m/s.", { w: num(strongest) })}`}
          </Insight>
          <Card className="wide">
            <CardHeader>
              <CardTitle>{t("Wind")}</CardTitle>
              <CardDescription>{t("Average speed in m/s for each stretch of the session")}</CardDescription>
            </CardHeader>
            <CardContent>
              <DotMatrix
                rows={WIND_ROWS}
                yLabels={Object.fromEntries([0, 4, WIND_ROWS - 1].map((r) => [r, num((WIND_ROWS - r) * step)]))}
                xLabels={wind.length ? [wind[0].time, wind[Math.floor(wind.length / 2)].time, wind.at(-1)!.time] : []}
                label={t("Wind speed, strongest {n} metres per second", { n: num(strongest) })}
                columns={wind.map((w, i) => {
                  const height = Math.max(w.speed > 0 ? 1 : 0, Math.round(w.speed / step));
                  return { key: i, tip: `${w.time}: ${num(w.speed, 1)} m/s`, dots: Array.from({ length: height }, (_, k) => ({ row: WIND_ROWS - height + k, opacity: Math.max(0.2, 1 - k * 0.3) })) };
                })}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("Humidity")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-6">
              <Figure value={unit(num(latest.humidity), "%")} note={humidity.length > 1 ? t("from {h}% at the start", { h: num(humidity[0]) }) : undefined} />
              <Curve values={humidity} labels={[clock(rows[0]), clock(latest)]} label={t("Humidity from {from}% to {to}%", { from: num(humidity[0]), to: num(latest.humidity) })} />
            </CardContent>
          </Card>
          {wet > 0 && (
            <Card className="col-span-full">
              <CardHeader>
                <CardTitle>{t("When it rained")}</CardTitle>
                <CardDescription>{t("Coloured when the trackside sensor reported rain")}</CardDescription>
              </CardHeader>
              <CardContent>
                <TickStrip
                  label={rows.length === 1 ? t("Rain reported in {wet} of {n} reading", { wet, n: rows.length }) : t("Rain reported in {wet} of {n} readings", { wet, n: rows.length })}
                  colors={Array.from({ length: Math.min(72, rows.length) }, (_, i, n = Math.min(72, rows.length)) => (rows.slice(Math.floor((i * rows.length) / n), Math.floor(((i + 1) * rows.length) / n)).some((r) => r.rainfall) ? "var(--chart-3)" : "var(--grid)"))}
                />
                <div className="axis-x">
                  <span>{clock(rows[0])}</span>
                  <span>{clock(latest)}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Card>
          <CardContent>
            <ChartEmpty loading={q.isLoading} text={t("Weather observations are unavailable.")} />
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
