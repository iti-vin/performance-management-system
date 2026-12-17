"use client";

import { endOfMonth, format, parse, startOfMonth, subDays, subMonths } from "date-fns";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";

import { Button, buttonVariants } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/** Calendar days, "YYYY-MM-DD", both ends included. */
export interface DateRangeValue {
  from: string;
  to: string;
}

interface DateRangeFieldProps {
  /** The accessible name of the box. */
  label: string;
  /** Today in Manila, "YYYY-MM-DD": the presets count from it. */
  today: string;
  value: DateRangeValue | null;
  onChange: (value: DateRangeValue | null) => void;
}

// Local midnight in both directions: `new Date(text)` and `toISOString()` read UTC and shift the day.
const dayOf = (value: string) => parse(value, "yyyy-MM-dd", new Date());
const textOf = (day: Date) => format(day, "yyyy-MM-dd");
const shown = (value: string) => format(dayOf(value), "MMM d, yyyy");
const rangeOf = (value: DateRangeValue | null): DateRange | undefined =>
  value ? { from: dayOf(value.from), to: dayOf(value.to) } : undefined;

/** The blue of the design: solid ends and a light middle. */
const RANGE_CLASS =
  "**:data-[range-start=true]:bg-(--pms-button) **:data-[range-end=true]:bg-(--pms-button) **:data-[range-middle=true]:bg-(--pms-review-complete-surface) **:data-[range-middle=true]:text-(color:--pms-review-complete-ink)";

/** A box that picks a range of days in two months. Nothing changes before Apply or Reset. */
export function DateRangeField({ label, today, value, onChange }: DateRangeFieldProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>(() => rangeOf(value));
  const isMobile = useIsMobile();
  const now = dayOf(today);
  const words = value ? `${shown(value.from)} - ${shown(value.to)}` : "Select Date";
  const presets = [
    { label: "This month", range: { from: startOfMonth(now), to: endOfMonth(now) } },
    { label: "Last 30 days", range: { from: subDays(now, 29), to: now } },
  ];

  function apply() {
    // One picked day is a range of that day.
    if (draft?.from) onChange({ from: textOf(draft.from), to: textOf(draft.to ?? draft.from) });
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(rangeOf(value));
        setOpen(next);
      }}
    >
      <PopoverTrigger
        aria-label={`${label}: ${words}`}
        className={cn(buttonVariants({ variant: "outline" }), "min-h-pms-touch w-full min-w-0 justify-start gap-2 rounded-pms-control border-input bg-card font-normal")}
      >
        <CalendarIcon aria-hidden="true" className="text-primary" />
        <span className="truncate">{words}</span>
        <ChevronDownIcon aria-hidden="true" className="ms-auto" />
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-(--available-height) w-auto max-w-(--available-width) overflow-auto p-0">
        <Calendar
          mode="range"
          min={1}
          resetOnSelect
          numberOfMonths={isMobile ? 1 : 2}
          today={now}
          defaultMonth={draft?.from ?? (isMobile ? now : subMonths(now, 1))}
          selected={draft}
          onSelect={setDraft}
          className={RANGE_CLASS}
        />
        <div className="flex flex-wrap items-center gap-1 border-t border-border p-2">
          {presets.map((preset) => (
            <Button key={preset.label} type="button" variant="ghost" className="min-h-pms-touch" onClick={() => setDraft(preset.range)}>
              {preset.label}
            </Button>
          ))}
          <Button
            type="button"
            variant="ghost"
            className="ms-auto min-h-pms-touch"
            onClick={() => {
              setDraft(undefined);
              onChange(null);
            }}
          >
            Reset
          </Button>
          <Button type="button" className="min-h-pms-touch" disabled={!draft?.from} onClick={apply}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
