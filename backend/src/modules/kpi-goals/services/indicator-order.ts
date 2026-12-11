import type { KpiIndicator } from '../entities/kpi-indicator.entity.js';

const placeOf = ({ sortOrder }: Pick<KpiIndicator, 'sortOrder'>) => sortOrder ?? Number.MAX_SAFE_INTEGER;

/** The order of the builder, for rows read without an ORDER BY. A row with no place comes last, as in SQL. */
export const byPlace = (a: Pick<KpiIndicator, 'sortOrder'>, b: Pick<KpiIndicator, 'sortOrder'>) => placeOf(a) - placeOf(b);
