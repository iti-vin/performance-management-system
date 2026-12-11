-- KPI indicators keep the order the builder shows them in (2026-12-11).
--
-- What it does: adds a nullable pms.kpi_indicators.sort_order and fills it, per template version,
-- in the order the screens show today (the stored order of the rows). Only empty rows are filled,
-- so running it again changes nothing. The column stays nullable: the running backend keeps saving
-- until the release that writes it. Run this before that backend release.
--
--   psql "<your connection>" -v ON_ERROR_STOP=1 -f packages/database/migrations/2026-12-11-kpi-indicator-sort-order.sql

BEGIN;

ALTER TABLE pms.kpi_indicators ADD COLUMN IF NOT EXISTS sort_order integer;

UPDATE pms.kpi_indicators AS indicator
SET sort_order = ordered.position
FROM (
    SELECT indicator_id, ROW_NUMBER() OVER (PARTITION BY version_id ORDER BY ctid) - 1 AS position
    FROM pms.kpi_indicators
    WHERE sort_order IS NULL
) AS ordered
WHERE indicator.indicator_id = ordered.indicator_id AND indicator.sort_order IS NULL;

COMMIT;
