import type { ReactNode } from "react";
import { t, type Text } from "@/lib/i18n";
import { cars } from "@/lib/grid-2026";
import { spa } from "@/lib/spa";
import { useSite } from "@/lib/site";
import { CarArt, PageShell, teamStyle } from "@/components/site";
import { TeamLogo } from "@/components/widgets";
import "./credits.css";

type Section = { title: Text; text: Text[]; links?: [Text, string][]; /** Card colour. */ team?: string; art: ReactNode };

const colourOf = (team?: string) => cars.find((c) => c.team === team)?.colour ?? "#5b46b0";

/** Keeps "Formula 1" and "BY-NC-SA 4.0" on one line. */
const unbroken = (text: string) => text.replace(/ (?=1\b|4\.0)/g, "\u00a0");

/** Three made-up speed traces, purely decorative. */
const traces = [
  "M0 62C30 62 38 20 66 20s30 74 56 74 30-58 60-58 26 44 50 44 34-66 68-66 30 50 60 50",
  "M0 84C34 84 40 44 70 44s28 66 54 66 34-50 62-50 24 34 48 34 36-52 68-52 28 38 58 38",
  "M0 108c36 0 42-34 72-34s26 50 52 50 36-36 64-36 22 22 46 22 38-34 68-34 26 24 58 24",
];

const sections: Section[] = [
  {
    title: "An unofficial fan project",
    // No team colour here: this card is about not belonging to one.
    art: (
      <svg className="credit-track" viewBox={spa.viewBox} aria-hidden>
        <path d={spa.path} />
        <path d={spa.path} />
      </svg>
    ),
    text: ["APEX is a free, non-commercial project for people who enjoy Formula 1. It is not associated with, endorsed by or sponsored by Formula 1, the FIA, or any team, driver or sponsor."],
  },
  {
    title: "Trademarks",
    team: "Red Bull Racing",
    art: <div className="credit-logos">{cars.slice(0, 9).map((c) => <TeamLogo key={c.team} team={c.team} white />)}</div>,
    text: [
      "F1, FORMULA ONE, FORMULA 1, FIA FORMULA ONE WORLD CHAMPIONSHIP, GRAND PRIX and related marks are trade marks of Formula One Licensing B.V.",
      "Team names, team logos, car liveries and sponsor logos belong to the teams and companies concerned. They appear here only to identify them.",
    ],
  },
  {
    title: "Photos and artwork",
    team: "Ferrari",
    art: (
      <div className="credit-people">
        <img src="/home/drivers/charles-leclerc.webp" alt="" />
        <img src="/home/drivers/lewis-hamilton.webp" alt="" />
      </div>
    ),
    text: [
      "Photos and images of drivers, cars, garages and circuits belong to their respective owners, including Formula 1, the teams and the photographers. APEX claims no rights to them.",
      "Some images load directly from Formula 1’s website.",
    ],
  },
  {
    title: "Data",
    team: "Aston Martin",
    art: (
      <svg className="credit-traces" viewBox="0 0 360 140" preserveAspectRatio="none" aria-hidden>
        {traces.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    ),
    text: [
      "Race data comes from OpenF1, an independent community project, under the CC BY-NC-SA 4.0 licence. APEX sorts, combines and summarises it.",
      "The data can be incomplete or wrong. For official results, see formula1.com or fia.com.",
    ],
    links: [
      ["Visit OpenF1", "https://openf1.org"],
      ["Read the licence", "https://creativecommons.org/licenses/by-nc-sa/4.0/"],
    ],
  },
  {
    title: "Something here is yours?",
    team: "McLaren",
    art: <img src="/home/cars/mclaren.webp" alt="" className="credit-car" />,
    text: ["If you own something shown here and want it credited differently or removed, open an issue on GitHub and it will be dealt with."],
    links: [["Contact on GitHub", "https://github.com/Habeeb9731/apex-f1-analytics/issues"]],
  },
];

export function CreditsView() {
  const { winner } = useSite();
  return (
    <PageShell title={t("Credits & disclaimer")} lead={t("Who owns what you see on this site")} context="none" art={<CarArt driver={winner} />}>
      <div className="board board-2">
        {sections.map(({ title, text, links, team, art }) => (
          <article key={title} className="credit" style={teamStyle(colourOf(team))}>
            <div className="credit-copy">
              <h2>{t(title)}</h2>
              {text.map((p) => (
                <p key={p}>{unbroken(t(p))}</p>
              ))}
              {links && (
                <div className="credit-links">
                  {links.map(([label, href]) => (
                    <a key={href} href={href} target="_blank" rel="noreferrer" className="pill">
                      {t(label)}
                    </a>
                  ))}
                </div>
              )}
            </div>
            <div className="credit-art" aria-hidden>
              {art}
            </div>
          </article>
        ))}
      </div>
    </PageShell>
  );
}
