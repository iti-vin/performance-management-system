/* The boxes that the Reports page and its skeleton share. */
export const REPORT_GRID_CLASS = "grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3";
export const REPORT_CARD_CLASS =
  "grid min-h-44 w-full min-w-0 content-start justify-items-center gap-3 rounded-pms-card border border-border bg-card p-6 text-center transition-[box-shadow,border-color] duration-(--pms-motion-tooltip) hover:border-primary hover:shadow-pms-float motion-reduce:transition-none";
/* The dark toolbar of the PDF viewer in the design. Its focus ring is light, so it shows on the dark bar. */
export const PDF_TOOLBAR_CLASS =
  "flex flex-wrap items-center justify-between gap-x-2 bg-(--pms-pdf-toolbar) px-3 py-1 text-pms-label text-(color:--pms-pdf-text) [--pms-focus:var(--pms-pdf-focus)] md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]";
export const PDF_BUTTON_CLASS =
  "grid min-h-pms-touch min-w-10 place-items-center rounded-pms-control hover:bg-(--pms-pdf-field) disabled:opacity-40";
