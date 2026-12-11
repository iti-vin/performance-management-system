import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MATRIX_KIND_LABELS } from "@/constants/domain-labels";
import { BoundaryPreview } from "@/features/review-templates/components/matrix-boundary-preview";
import type { Indicator } from "@/features/review-templates/services/kpi-goal-template-model";

const NO_UPPER_LIMIT = "No upper limit";

/** A stored matrix as text: an older scoring setup on the read-only pages. */
export function MatrixReference({
  indicator,
}: {
  indicator: Pick<Indicator, "id" | "direction" | "target" | "matrix">;
}) {
  const { matrix } = indicator;
  const isScale = matrix.kind === "scale";
  const isMaximum = matrix.bound === "maximum";
  const thresholdLabel = isMaximum ? "Maximum actual (inclusive)" : "Minimum actual";

  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid gap-1">
        <h4 className="text-pms-label font-semibold">
          {matrix.title || MATRIX_KIND_LABELS[matrix.kind]}
        </h4>
        <p className="text-pms-label text-muted-foreground">
          {isScale && matrix.scoring ? "Used for scoring" : "Reference only"}
        </p>
      </div>
      <Table scrollRegionLabel={`${MATRIX_KIND_LABELS[matrix.kind]} of the indicator`} className="text-pms-table">
        <TableHeader>
          <TableRow>
            {isScale ? (
              <>
                <TableHead scope="col">{thresholdLabel}</TableHead>
                <TableHead scope="col">Rating label</TableHead>
                <TableHead scope="col">Score</TableHead>
              </>
            ) : (
              matrix.columns.map((column, index) => (
                <TableHead key={index} scope="col">
                  {column}
                </TableHead>
              ))
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isScale
            ? matrix.scaleRows.map((row, index) => (
                <TableRow key={index}>
                  <TableCell>{row.threshold ?? NO_UPPER_LIMIT}</TableCell>
                  <TableCell>{row.label}</TableCell>
                  <TableCell>{row.score}</TableCell>
                </TableRow>
              ))
            : matrix.rows.map((cells, index) => (
                <TableRow key={index}>
                  {cells.map((cell, at) => (
                    <TableCell key={at}>{cell}</TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
      {isScale && <BoundaryPreview indicator={indicator} />}
    </div>
  );
}
