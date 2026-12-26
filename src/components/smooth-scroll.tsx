import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

let lenis: Lenis | undefined;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Eased wheel scrolling for the whole page. Off for people who ask for reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    if (calm()) return;
    const instance = new Lenis({
      autoRaf: true,
      lerp: 0.09,
      // Lists that scroll by themselves keep doing so.
      allowNestedScroll: true,
      // Radix locks the page behind an open menu or dropdown; without this the page would scroll underneath it.
      prevent: () => document.body.hasAttribute("data-scroll-locked"),
    });
    lenis = instance;
    return () => {
      instance.destroy();
      lenis = undefined;
    };
  }, []);

  return null;
}

export function scrollToId(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  if (lenis) lenis.scrollTo(target, { duration: 1.2 });
  else target.scrollIntoView();
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  else window.scrollTo(0, 0);
}
