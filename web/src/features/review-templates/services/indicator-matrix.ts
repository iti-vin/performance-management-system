import { type IndicatorMatrixInput, type MatrixKind, type ScaleBound } from "@pms/shared-types";

/**
 * The matrix of one indicator in the editor: no matrix, a custom reference table,
 * or a numeric threshold scale. The editor keeps what the user types as text.
 * `toMatrixInput` turns it into the shape of the shared rules, which the API uses
 * too, so a matrix the editor accepts is a matrix the API accepts.
 */
export interface IndicatorMatrix {
  kind: MatrixKind;
  title: string;
  /** A scale only. */
  bound: ScaleBound;
  /** True: the scale sets the score. A scale only. */
  scoring: boolean;
  /**
   * A scale only. `threshold` is the minimum actual on a minimum scale and the maximum
   * actual on a maximum scale. The final row of a maximum scale has none (null).
   */
  scaleRows: { threshold: string | null; label: string; score: string }[];
  /** A reference table only. */
  columns: string[];
  rows: string[][];
}

export function noMatrix(): IndicatorMatrix {
  return {
    kind: "none",
    title: "",
    bound: "minimum",
    scoring: false,
    scaleRows: [],
    columns: [],
    rows: [],
  };
}

/** A blank field is not a number. `Number("")` is 0, which would hide a half-typed threshold. */
function toNumber(text: string): number {
  return text.trim() === "" ? Number.NaN : Number(text);
}

/** The matrix in the shape of the shared rules. Only a scale may score. */
export function toMatrixInput(indicator: { matrix: IndicatorMatrix }): IndicatorMatrixInput {
  const { matrix } = indicator;
  if (matrix.kind === "none") {
    return {
      matrixKind: "none",
      matrixTitle: null,
      scaleBound: null,
      useForScoring: false,
      scales: [],
      matrixColumns: [],
      matrixRows: [],
    };
  }
  if (matrix.kind === "table") {
    return {
      matrixKind: "table",
      matrixTitle: matrix.title,
      scaleBound: null,
      useForScoring: false,
      scales: [],
      matrixColumns: matrix.columns.map((label) => ({ label })),
      matrixRows: matrix.rows.map((cells) => ({ cells })),
    };
  }
  const isMaximum = matrix.bound === "maximum";
  return {
    matrixKind: "scale",
    matrixTitle: matrix.title,
    scaleBound: matrix.bound,
    useForScoring: matrix.scoring,
    scales: matrix.scaleRows.map((row) => {
      const threshold = row.threshold === null ? null : toNumber(row.threshold);
      return {
        lowerBound: isMaximum ? null : threshold,
        upperBound: isMaximum ? threshold : null,
        label: row.label,
        score: toNumber(row.score),
      };
    }),
    matrixColumns: [],
    matrixRows: [],
  };
}
