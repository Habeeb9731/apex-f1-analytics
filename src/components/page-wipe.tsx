import { useEffect, useState, type CSSProperties } from "react";
import { useNavigationType } from "react-router-dom";
import type { Driver } from "@/api";
import { teamColor } from "@/api";
import { artworkFor } from "@/lib/grid-2026";
import { scrollToTop } from "@/components/smooth-scroll";
import "./page-wipe.css";

const COVER = 620;
const REVEAL = 700;

type Phase = "cover" | "reveal" | undefined;

/** Holds the old page until the wipe covers the screen, then swaps in the new one behind it. */
export function usePageWipe<T extends string>(target: T): [page: T, phase: Phase] {
  const [page, setPage] = useState(target);
  const [phase, setPhase] = useState<Phase>();
  const navigation = useNavigationType();

  useEffect(() => {
    if (target === page && !phase) return;
    // Back and Forward stay instant: the browser restores the scroll position, and swipes have their own animation.
    if (navigation === "POP" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPage(target);
      setPhase(undefined);
      if (navigation !== "POP") scrollToTop();
      return;
    }
    setPhase("cover");
    let done = 0;
    const swap = window.setTimeout(() => {
      scrollToTop();
      setPage(target);
      setPhase("reveal");
      done = window.setTimeout(() => setPhase(undefined), REVEAL);
    }, COVER);
    return () => {
      clearTimeout(swap);
      clearTimeout(done);
    };
    // Only a new destination starts a wipe; page and phase change as part of it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return [page, phase];
}

/** The winner's car drives across, pulling a team-coloured panel over the page. */
export function PageWipe({ phase, driver, year, name }: { phase: Phase; driver?: Driver; year: number; name: string }) {
  if (!phase) return null;
  const { car, sideOn } = artworkFor(driver, year);
  // Side-on cars face right and ours face left, so each drives forwards.
  return (
    <div aria-hidden className={`wipe wipe-${phase}`} style={{ "--team": driver ? teamColor(driver) : "#5b46b0", "--dir": car && sideOn ? -1 : 1 } as CSSProperties}>
      <div className="wipe-trail" />
      <div className="wipe-panel" />
      <p>{name}</p>
      {phase === "cover" && car && <img src={car} alt="" />}
    </div>
  );
}
