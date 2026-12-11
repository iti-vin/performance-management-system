"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { BrandLogo } from "@/components/atoms/brand-logo";
import { useSignInSplash } from "@/stores/sign-in-splash";

/** The time of the build-up (motion.css) and a short look at the finished logo. */
const STORY_MS = 2200;
/** The longest it stays: motion that starts by itself must not run on without a way to stop it. */
const LONGEST_MS = 5000;
/** The plain fade out, `--pms-motion-disclosure`. */
const FADE_MS = 240;
/** The flight of the logo to the sidebar, `--pms-motion-handoff`. */
const HANDOFF_MS = 900;

/** Keys that would act on the page behind the splash. Others, such as F5, stay the browser's. */
const PAGE_KEYS = ["Tab", "Enter", " "];

/** After a login: the logo builds itself, then moves into its place in the sidebar. */
export function SignInSplash() {
  const isOpen = useSignInSplash((state) => state.isOpen);
  return isOpen ? <Story /> : null;
}

/**
 * Stops the turning icon on the way to the sidebar. It looks the same every fifth of a turn, so
 * it goes on to the next fifth and lands as the sidebar draws it.
 */
function settleIcon(icon: SVGGElement) {
  const [, a = "1", b = "0"] = /matrix\(([^,]+),([^,]+)/.exec(getComputedStyle(icon).transform) ?? [];
  const angle = ((Math.atan2(Number(b), Number(a)) * 180) / Math.PI + 360) % 360;
  icon.style.animation = "none";
  icon.style.transform = `rotate(${angle}deg)`;
  // Reading the box applies the start angle, so the transition has somewhere to start from.
  icon.getBoundingClientRect();
  icon.style.transition = "transform var(--pms-motion-handoff) var(--ease-pms-glide)";
  // Within 2 degrees past a fifth it settles back, so an icon at rest does not start again.
  icon.style.transform = `rotate(${Math.ceil((angle - 2) / 72) * 72}deg)`;
}

/**
 * Takes the splash away: its background fades, and its logo flies onto the logo of the sidebar.
 * With no sidebar logo to land on (a phone, a closed sidebar, an error page), or when it may not
 * fly, the logo fades too. Returns the way to give the sidebar its logo back, or null for a fade.
 */
function leaveSplash(
  { backdrop, logo }: { backdrop: HTMLElement; logo: HTMLElement },
  mayFly: boolean,
): (() => void) | null {
  const target = mayFly ? document.querySelector<HTMLElement>("[data-brand-logo]") : null;
  const to = target?.getBoundingClientRect();
  const from = logo.getBoundingClientRect();
  const hasLanding = Boolean(to?.width && from.width);

  // The durations come first: anything that reads a box afterwards applies them with the styles.
  // The same one goes to the wait before the splash is removed, so nothing is cut off.
  const duration = hasLanding ? "var(--pms-motion-handoff)" : "var(--pms-motion-disclosure)";
  for (const part of [backdrop, logo]) part.style.transitionDuration = duration;
  backdrop.style.opacity = "0";
  if (!target || !to || !hasLanding) {
    logo.style.opacity = "0";
    return null;
  }

  // A flying logo stays solid until it has landed.
  logo.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
  const icon = logo.querySelector<SVGGElement>(".logo-spin");
  if (icon) settleIcon(icon);
  // One logo at a time: the real one comes back when the flying one has landed on it.
  target.style.visibility = "hidden";
  return () => {
    target.style.visibility = "";
  };
}

// Mounted anew for each login, so the build-up starts from the beginning.
function Story() {
  const isReady = useSignInSplash((state) => state.isWorkspaceReady);
  const close = useSignInSplash((state) => state.close);
  const [isStoryTold, setIsStoryTold] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const logo = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const isLeaving = isDismissed || (isStoryTold && isReady);

  useEffect(() => {
    // With less motion there is nothing to watch, so there is nothing to wait for.
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const story = window.setTimeout(() => setIsStoryTold(true), isStill ? 0 : STORY_MS);
    const longest = window.setTimeout(() => setIsDismissed(true), LONGEST_MS - FADE_MS);
    // Written after the live region exists, so a screen reader reads it.
    const announce = window.setTimeout(() => setAnnouncement("Signing you in"), 100);
    return () => {
      window.clearTimeout(announce);
      window.clearTimeout(story);
      window.clearTimeout(longest);
    };
  }, []);

  useEffect(() => {
    function skip(event: Event) {
      if (event instanceof KeyboardEvent) {
        if (!PAGE_KEYS.includes(event.key) && event.key !== "Escape") return;
        event.preventDefault();
      }
      setIsDismissed(true);
    }
    window.addEventListener("keydown", skip);
    // A click, not a press: the splash is still there when the click lands, so nothing under it gets it.
    window.addEventListener("click", skip);
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("click", skip);
    };
  }, []);

  // The exit is chosen once, as the splash starts to leave: a click or the time limit during a
  // flight changes nothing, so the flight is not cut off and two logos never show at once.
  const leave = useEffectEvent(() => {
    // A finished story hands its logo to the sidebar. A skip, or less motion, only fades.
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!backdrop.current || !logo.current) return null;
    return leaveSplash({ backdrop: backdrop.current, logo: logo.current }, !isDismissed && !isStill);
  });

  useEffect(() => {
    if (!isLeaving) return;
    const land = leave();
    const done = window.setTimeout(close, land ? HANDOFF_MS : FADE_MS);
    return () => {
      window.clearTimeout(done);
      land?.();
    };
  }, [isLeaving, close]);

  return (
    <div data-testid="sign-in-splash" data-leaving={isLeaving} className="fixed inset-0 z-100 grid place-items-center">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <div ref={backdrop} data-part="backdrop" className="absolute inset-0 bg-card transition-opacity ease-pms-glide" />
      <div
        ref={logo}
        data-part="logo"
        className="relative w-[min(32rem,80vw)] origin-top-left transition-[transform,opacity] ease-pms-glide"
      >
        <BrandLogo motion="build" aria-hidden="true" className="w-full" />
      </div>
    </div>
  );
}
