"use client";

import type { ReactElement, RefObject } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface DialogIconTooltipProps {
  label: string;
  render: ReactElement;
  container: RefObject<HTMLElement | null>;
}

/** Keep the tooltip inside the modal's accessible subtree. */
export function DialogIconTooltip({ label, render, container }: DialogIconTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger aria-label={label} render={render} />
      <TooltipContent container={container} role="tooltip">{label}</TooltipContent>
    </Tooltip>
  );
}
