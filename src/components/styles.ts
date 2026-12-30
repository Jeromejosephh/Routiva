export const CARD = "rounded-2xl bg-card p-4";
export const FIELD =
  "w-full h-12 rounded-xl border border-line bg-raised px-3 text-base placeholder:text-muted focus:border-brand-text focus:outline-none";
const PRESS = "transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100";
export const BUTTON = `h-11 min-w-11 px-4 rounded-xl bg-raised hover:bg-line inline-flex items-center justify-center gap-2 text-sm font-medium ${PRESS}`;
export const PRIMARY = `h-12 px-6 rounded-xl bg-brand hover:bg-brand-hover inline-flex items-center justify-center gap-2 font-semibold ${PRESS}`;
//for a choice that's switched on
export const ON = "bg-brand! hover:bg-brand-hover!";
export const LINK = "text-brand-text hover:underline underline-offset-4";
//the bar with a page's main button: above the tabs on phones, at the bottom on desktop
export const ACTION_BAR =
  "sticky z-10 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] sm:bottom-0 -mx-4 -mb-6 px-4 py-3 bg-ink border-t border-line flex items-center gap-3";
