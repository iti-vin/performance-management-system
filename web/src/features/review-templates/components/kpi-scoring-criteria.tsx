import { InfoIcon } from "lucide-react";

import { DefinitionGrid } from "@/components/molecules/definition-grid";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { KPI_DIRECTION_LABELS } from "@/constants/domain-labels";
import { MatrixReference } from "@/features/review-templates/components/matrix-reference";
import {
  SCORE_BELOW_LABEL,
  SCORE_MET_LABEL,
  type Indicator,
} from "@/features/review-templates/services/kpi-goal-template-model";
import { TIERS, type Borders } from "@/features/review-templates/services/scoring-tiers";

/* The tone of each level, as the design colors them, with tones the app already has. */
const TONES: Record<number, { box: string; note: string }> = {
  5: { box: "bg-(--pms-review-complete-surface) text-(color:--pms-review-complete-ink)", note: "text-(color:--pms-review-complete-ink) dark:text-muted-foreground" },
  4: { box: "bg-(--pms-review-active-surface) text-(color:--pms-review-active-ink)", note: "text-(color:--pms-review-active-ink) dark:text-muted-foreground" },
  3: { box: "bg-(--pms-journal-observation-surface) text-(color:--pms-journal-observation-ink)", note: "text-(color:--pms-journal-observation-ink) dark:text-muted-foreground" },
  2: { box: "bg-(--pms-review-queued-surface) text-(color:--pms-review-queued-ink)", note: "text-(color:--pms-review-queued-ink) dark:text-muted-foreground" },
  1: { box: "bg-(--pms-review-alert-surface) text-(color:--pms-review-alert-ink)", note: "text-(color:--pms-review-alert-ink) dark:text-muted-foreground" },
};

/** The border of a level: one of the four, the fixed zero at the bottom, or none (no limit). */
type Edge = number | "zero" | null;

const EDGES: Record<Indicator["direction"], Record<number, [Edge, Edge]>> = {
  higher_is_better: { 5: [3, null], 4: [2, 3], 3: [1, 2], 2: [0, 1], 1: ["zero", 0] },
  lower_is_better: { 5: [null, 0], 4: [0, 1], 3: [1, 2], 2: [2, 3], 1: [3, null] },
};

const SUFFIXES: Readonly<Record<string, string>> = { Percentage: "%", Days: "days", Hours: "hrs" };

const withBorder = (borders: Borders, index: number, value: string): Borders =>
  borders.map((border, at) => (at === index ? value : border)) as Borders;

interface KpiScoringCriteriaProps {
  indicator: Indicator;
  isPreview: boolean;
  /** A saved version that is scored another way is shown as it is stored. */
  showStored: boolean;
  error?: string;
  onChange: (changes: Partial<Indicator>) => void;
}

/** The setup of a version that is not the five levels: the direction, the two scores, and the matrix. */
function StoredScoring({ indicator }: { indicator: Indicator }) {
  const isScored = indicator.matrix.kind === "scale" && indicator.matrix.scoring;
  return (
    <div className="grid min-w-0 gap-3">
      <DefinitionGrid
        columns={1}
        items={[
          { label: "Achievement Direction", value: KPI_DIRECTION_LABELS[indicator.direction] },
          ...(isScored
            ? []
            : [
                { label: SCORE_MET_LABEL, value: indicator.scoreMet || null },
                { label: SCORE_BELOW_LABEL, value: indicator.scoreBelow || null },
              ]),
        ]}
      />
      {indicator.matrix.kind !== "none" && <MatrixReference indicator={indicator} />}
    </div>
  );
}

function Level({ score, indicator, isPreview, error, onChange }: Omit<KpiScoringCriteriaProps, "showStored"> & { score: number }) {
  const tier = TIERS.find((item) => item.score === score)!;
  const [from, to] = EDGES[indicator.direction][score]!;
  const suffix = SUFFIXES[indicator.unit] ?? "";
  const valueOf = (edge: Edge) => (edge === "zero" ? "0" : edge === null ? "" : indicator.borders[edge]!);
  // Levels 5 to 2 each own the number that earns them. Every other box is a copy of a neighbor's number.
  const own = score === 1 ? null : indicator.direction === "higher_is_better" ? from : to;

  const box = (edge: Edge, label: string) => {
    if (edge === null) return null;
    if (isPreview) return <span className="tabular-nums">{valueOf(edge)}</span>;
    const isOwn = edge === own;
    return (
      <Input
        // The box of the first level takes the focus of an error.
        id={isOwn && score === 5 ? `${indicator.id}-tiers` : undefined}
        type="number"
        min={0}
        step="any"
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${indicator.id}-tiers-error` : undefined}
        disabled={!isOwn}
        value={valueOf(edge)}
        // A narrow box with no spin buttons, so a level stays on one line as in the design.
        className="min-h-pms-touch w-16 rounded-pms-control px-1 text-center text-foreground tabular-nums [appearance:textfield]"
        onChange={(event) => {
          if (typeof edge === "number") onChange({ borders: withBorder(indicator.borders, edge, event.currentTarget.value) });
        }}
      />
    );
  };

  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-pms-card border border-border px-3 py-2">
      <span className="flex min-w-0 items-center gap-3">
        <span className={`grid size-8 shrink-0 place-items-center rounded-pms-control text-pms-label font-semibold ${TONES[score]!.box}`}>{score}</span>
        <span className="grid min-w-0">
          <span className="text-pms-label font-semibold">{tier.label}</span>
          <span className={`text-xs ${TONES[score]!.note}`}>{tier.note}</span>
        </span>
      </span>
      <span className="flex items-center gap-1.5 text-pms-label text-muted-foreground">
        {box(from, `${tier.label} from`)}
        {from !== null && to !== null && (
          <>
            <span aria-hidden="true" className="h-px w-2 bg-muted-foreground" />
            <span className="sr-only">to</span>
          </>
        )}
        {box(to, from === null ? `${tier.label} up to` : `${tier.label} to`)}
        {to === null && <span>and above</span>}
        {from === null && <span>and below</span>}
        {suffix && <span>{suffix}</span>}
      </span>
    </li>
  );
}

/** The five levels of one indicator, best first. A shared border shows in both of its levels and is typed in one. */
export function KpiScoringCriteria({ indicator, isPreview, showStored, error, onChange }: KpiScoringCriteriaProps) {
  const headingId = `${indicator.id}-scoring`;
  return (
    <section aria-labelledby={headingId} className="grid min-w-0 content-start gap-3">
      <div className="grid gap-1">
        <h4 id={headingId} className="text-pms-body font-semibold">
          Scoring Criteria
        </h4>
        <p className="text-pms-label text-muted-foreground">Assign scores based on whether the target is achieved.</p>
      </div>
      {showStored ? (
        <StoredScoring indicator={indicator} />
      ) : (
        <>
          {indicator.isOtherScoring && !isPreview && (
            <Alert role="note">
              <InfoIcon aria-hidden="true" />
              <AlertDescription>
                This indicator was scored another way. Saving replaces it with these five levels for new review cycles.
              </AlertDescription>
            </Alert>
          )}
          <ol className="grid min-w-0 gap-2">
            {TIERS.map((tier) => (
              <Level key={tier.score} score={tier.score} indicator={indicator} isPreview={isPreview} error={error} onChange={onChange} />
            ))}
          </ol>
          {error && <FieldError id={`${indicator.id}-tiers-error`}>{error}</FieldError>}
        </>
      )}
    </section>
  );
}
