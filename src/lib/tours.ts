export const TOUR_PAGES = ["today", "routine", "history", "progress", "settings"] as const;
export type TourPage = (typeof TOUR_PAGES)[number];

export const isTourPage = (page: unknown): page is TourPage =>
  TOUR_PAGES.some((known) => known === page);

//seen is what the page loaded with, closed is what's been closed since
export const shouldShowTour = (
  page: TourPage,
  seen: readonly string[],
  closed: ReadonlySet<string>
) => !seen.includes(page) && !closed.has(page);
