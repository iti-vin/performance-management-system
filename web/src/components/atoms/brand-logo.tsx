import { cn } from "cn";
import { useId, type ComponentProps, type CSSProperties } from "react";
import { BRAND_LOGO } from "@/constants/brand-logo";

/** The turn of the icon: once as the logo appears, or in step with the sidebar opening or closing. */
const TURN_CLASS = { build: "logo-spin", turn: "logo-turn-once", open: "logo-turn-sidebar", close: "logo-turn-sidebar" } as const;

const TONE_CLASS = { blue: "fill-(--pms-logo-blue)", orange: "fill-(--pms-logo-orange)" } as const;

/** A square about the middle of the icon, for the icon alone: it holds the icon at every angle. */
const ICON_VIEW_BOX = "19.3 9.7 432 432";

/** The place of a shape among its kind: `motion.css` turns it into a delay. */
const at = (index: number) => ({ "--pms-logo-index": index }) as CSSProperties;

interface BrandLogoProps extends Omit<ComponentProps<"svg">, "viewBox"> {
  /** `build` is the story of the sign in splash. The others turn the icon once (`TURN_CLASS`). */
  motion?: keyof typeof TURN_CLASS;
  isIconOnly?: boolean;
}

/**
 * The HRDotNet Performance logo as shapes, so its parts can move on their own. The caller names
 * it (`role="img"` with a label) or hides it from screen readers.
 */
export function BrandLogo({ motion, isIconOnly = false, className, ...props }: BrandLogoProps) {
  const sweep = useId();
  const { x, y } = BRAND_LOGO.center;
  const isBuilding = motion === "build";
  /** A class of the build-up, which a still logo does not carry. */
  const part = (name: string) => (isBuilding ? name : undefined);

  return (
    <svg
      viewBox={isIconOnly ? ICON_VIEW_BOX : BRAND_LOGO.viewBox}
      className={cn("block h-auto overflow-visible", motion === "close" && "logo-shrink", className)}
      {...props}
    >
      {isBuilding && (
        <mask id={sweep} maskUnits="userSpaceOnUse" x="0" y="0" width="480" height="453">
          {/* A stroke as wide as the circle, drawn round from the top: a clock hand that uncovers. */}
          <circle
            cx={x}
            cy={y}
            r="155"
            fill="none"
            stroke="white"
            strokeWidth="310"
            pathLength="1"
            transform={`rotate(-90 ${x} ${y})`}
            className="logo-sweep"
          />
        </mask>
      )}
      {/* The icon turns as one. The words never move with it. */}
      <g className={motion && TURN_CLASS[motion]}>
        <g className={part("logo-weave")}>
          <path d={BRAND_LOGO.weave} mask={isBuilding ? `url(#${sweep})` : undefined} fillRule="evenodd" className={TONE_CLASS.blue} />
        </g>
        {BRAND_LOGO.rings.map((shape, index) => (
          <path key={shape} d={shape} fillRule="evenodd" style={at(index)} className={cn(part("logo-ring"), TONE_CLASS.orange)} />
        ))}
      </g>
      {!isIconOnly && (
        <>
          {BRAND_LOGO.letters.map(({ tone, d }, index) => (
            <path key={d} d={d} fillRule="evenodd" style={at(index)} className={cn(part("logo-letter"), TONE_CLASS[tone])} />
          ))}
          <path d={BRAND_LOGO.rule} className={cn(part("logo-rule"), TONE_CLASS.blue)} />
          {BRAND_LOGO.tagline.map((shape, index) => (
            <path key={shape} d={shape} fillRule="evenodd" style={at(index)} className={cn(part("logo-tagline"), "fill-(--pms-logo-gray)")} />
          ))}
        </>
      )}
    </svg>
  );
}
