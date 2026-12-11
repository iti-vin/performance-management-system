/** The button of the auth forms: 48 px tall, in the blue of the design. */
export const AUTH_BUTTON_CLASS =
  "min-h-12 w-full bg-(--pms-auth-action) text-white hover:bg-(--pms-auth-action-hover) active:bg-(--pms-auth-action-pressed) tabular-nums";

/** A text field of the auth forms. */
export const AUTH_INPUT_CLASS = "min-h-12 px-4";

export const AUTH_LINK_CLASS =
  "rounded-sm text-sm font-medium text-(color:--pms-auth-link) underline-offset-4 hover:underline";

/** The line colors of the Scanner on the auth panel: the `--pms-auth-line*` tokens of colors.css. */
export const SCANNER_COLORS = { color1: "#3988d0", color2: "#7badff", color3: "#ffffff" } as const;
