"use client";

import Image from "next/image";
import { SCANNER_COLORS } from "@/constants/auth-visual";
import Scanner from "@/features/auth/components/scanner";
import { useIsWide } from "@/hooks/use-mobile";

const PILLS = ["Aligned goals", "Collaborative reviews", "Team growth"];

/** The blue panel beside the auth forms. The picture and the moving lines are decoration. */
export function AuthShowcase() {
  const isWide = useIsWide();

  return (
    <aside className="sticky top-0 hidden h-svh min-w-0 flex-col overflow-hidden bg-(image:--pms-auth-panel) lg:flex">
      {isWide && (
        <div aria-hidden="true" className="absolute inset-0">
          <Scanner
            {...SCANNER_COLORS}
            speed={0.4}
            sweepSpeed={0.18}
            scale={1.5}
            frequency={1.5}
            ripple={0.36}
            bandDensity={8}
            lineWidth={1.1}
            glow={0.4}
            trail={0.8}
            brightness={1.7}
            colorSpread={0}
            vignette={0}
            scanline={false}
            grain={false}
            opacity={0.6}
          />
        </div>
      )}
      <div className="pointer-events-none relative px-20 pt-[clamp(3rem,21.5svh,15rem)]">
        <div className="relative isolate w-fit">
          <div
            aria-hidden="true"
            className="absolute -inset-x-16 -inset-y-12 -z-10 rounded-3xl bg-(--pms-auth-scrim) blur-2xl"
          />
          <p className="text-pms-auth-headline text-(color:--pms-auth-on-panel)">
            Built for clarity, accountability, and growth.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {PILLS.map((pill) => (
              <li
                key={pill}
                className="rounded-full bg-(--pms-auth-pill) px-4 py-1.5 text-xs font-medium text-(color:--pms-auth-pill-text)"
              >
                {pill}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {/* At the bottom right as in the design. A short window cuts it off below, never over the text. */}
      <div className="pointer-events-none relative mt-auto flex shrink-0 justify-end pt-8">
        <Image src="/login/floating-dashboard.svg" alt="" width={1008} height={588} unoptimized className="h-auto w-[97%]" />
      </div>
    </aside>
  );
}
