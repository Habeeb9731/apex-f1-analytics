import type { ComponentType, CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { Driver } from "@/api";
import { teamColor } from "@/api";
import { artworkFor } from "@/lib/grid-2026";
import { nameOf, t, type Text } from "@/lib/i18n";
import { useSite } from "@/lib/site";
import { DriverAvatar } from "@/components/dashboard";
import { Logo } from "@/components/logo";
import { teamStyle, titleCase } from "@/components/site";
import { TeamLogo, Ticks } from "@/components/widgets";
import "./site-menu.css";

export type NavItem = { name: Text; path: string; icon: ComponentType };

/** Full-screen menu: every page, the title fight, and the season switch. */
export function SiteMenu({
  open,
  onOpenChange,
  nav,
  activePath,
  instant,
  completed,
  total,
  leaders,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nav: readonly NavItem[];
  activePath: string;
  /** Skip the closing animation: the page wipe is covering the screen. */
  instant: boolean;
  completed: number;
  total: number;
  leaders: { driver: Driver; points?: number }[];
}) {
  const { year, years, onYearChange, meeting, winner } = useSite();
  // The car belongs to the title list above it, so it is the championship leader's.
  const leader = leaders[0]?.driver ?? winner;
  const { car, sideOn } = artworkFor(leader, year);
  // Links to another page leave the menu up; it goes once the page wipe has covered it.
  const closeOn = (path: string) => () => activePath === path && onOpenChange(false);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Unstyled: the menu covers everything, but this is what stops the page scrolling behind it. */}
        <Dialog.Overlay />
        <Dialog.Content className="menu" data-instant={instant || undefined} style={teamStyle(teamColor(leader))} aria-describedby={undefined}>
          <Dialog.Title className="sr-only">{t("Menu")}</Dialog.Title>
          <div className="menu-inner">
            <div className="menu-top">
              <Link to="/" onClick={closeOn("/")} aria-label={t("APEX home")}>
                <Logo />
              </Link>
              <Dialog.Close className="menu-close">
                {t("Close")}
                <span>
                  <X />
                </span>
              </Dialog.Close>
            </div>

            <nav aria-label={t("All pages")}>
              {nav.map(({ name, path }, i) => (
                <Link key={path} style={{ "--i": i } as CSSProperties} to={path} onClick={closeOn(path)} aria-current={activePath === path ? "page" : undefined}>
                  {t(name)}
                  <ArrowUpRight />
                </Link>
              ))}
            </nav>

            <aside>
              {leaders.length > 0 && (
                <>
                  <h2>{t("{year} title fight", { year })}</h2>
                  <ol>
                    {leaders.map(({ driver, points }, i) => (
                      <li key={driver.driver_number} style={{ "--i": i } as CSSProperties}>
                        <DriverAvatar driver={driver} className="menu-face" />
                        <div>
                          <strong>{titleCase(driver.full_name)}</strong>
                          <span>{t("{n} points", { n: points })}</span>
                        </div>
                        <TeamLogo team={driver.team_name} white />
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </aside>

            {car && <img src={car} alt="" className={sideOn ? "menu-car menu-car-side" : "menu-car"} />}

            <footer>
              <div className="menu-season">
                <h2>{t("Season")}</h2>
                <div role="group" aria-label={t("Season")}>
                  {years.map((y) => (
                    <button key={y} type="button" aria-pressed={y === year} onClick={() => onYearChange(y)}>
                      {y}
                    </button>
                  ))}
                </div>
              </div>
              <div className="menu-rounds">
                <h2>
                  {t("{done} of {total} rounds completed", { done: completed, total: total || "—" })}
                </h2>
                <Ticks value={completed} max={total || 1} count={total || 24} />
              </div>
              <Link to="/race" onClick={closeOn("/race")} className="menu-race">
                {meeting ? nameOf(meeting.meeting_name) : t("Race explorer")}
                <span>
                  <ArrowRight />
                </span>
              </Link>
            </footer>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
