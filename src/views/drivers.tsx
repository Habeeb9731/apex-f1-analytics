import { Search, Star } from "lucide-react";
import type { Driver } from "@/api";
import { cn } from "@/lib/utils";
import { num, t } from "@/lib/i18n";
import { ChartEmpty, DataNote } from "@/components/dashboard";
import { DriverTile, PageShell, Podium } from "@/components/site";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";

export function DriversView({
  drivers,
  results,
  year,
  fav,
  onToggleFav,
  search,
  onSearch,
}: {
  drivers: Driver[];
  results: any[];
  year: number;
  fav: number[];
  onToggleFav: (n: number) => void;
  search: string;
  onSearch: (search: string) => void;
}) {
  const filtered = drivers
    .filter((d) => `${d.full_name} ${d.team_name} ${d.name_acronym}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => Number(fav.includes(b.driver_number)) - Number(fav.includes(a.driver_number)));
  const resultOf = (n: number) => results.find((r) => r.driver_number === n);

  return (
    <PageShell
      title={t("Drivers")}
      context="session"
      art={<Podium drivers={[...results].sort((a, b) => (a.position ?? 99) - (b.position ?? 99)).slice(0, 3).map((r) => drivers.find((d) => d.driver_number === r.driver_number))} />}
      controls={
        <InputGroup className="h-8 w-52">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput value={search} onChange={(e) => onSearch(e.target.value)} placeholder={t("Name or team")} aria-label={t("Find a driver")} />
        </InputGroup>
      }
    >
      {search && (
        <p className="text-sm text-muted-foreground" role="status">
          {filtered.length === 1 ? t("{n} driver matching “{search}”", { n: filtered.length, search }) : t("{n} drivers matching “{search}”", { n: filtered.length, search })}
        </p>
      )}
      {filtered.length ? (
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => {
            const r = resultOf(d.driver_number);
            const isFav = fav.includes(d.driver_number);
            return (
              <DriverTile
                key={d.driver_number}
                driver={d}
                action={
                  <Toggle size="sm" pressed={isFav} onPressedChange={() => onToggleFav(d.driver_number)} aria-label={isFav ? t("Remove {name} from favorites", { name: d.full_name }) : t("Add {name} to favorites", { name: d.full_name })}>
                    <Star className={cn(isFav && "fill-current")} />
                  </Toggle>
                }
              >
                <dl>
                  {[
                    [t("Finish"), r?.dsq ? "DSQ" : r?.dns ? "DNS" : r?.dnf ? "DNF" : r?.position ? `P${r.position}` : "—"],
                    [t("Points"), r?.points == null ? "—" : num(r.points)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </DriverTile>
            );
          })}
        </div>
      ) : (
        <ChartEmpty loading={!drivers.length} text={t("No drivers match the search.")} />
      )}
      <DataNote>{t("Profile stats come from the selected session classification, not a driver's career history. Year: {year}.", { year })}</DataNote>
    </PageShell>
  );
}
