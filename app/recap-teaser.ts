import { validDateKey } from './insight-periods';

/**
 * Year-end recap teaser shown on Home during the last days of December.
 * The recap itself still opens Jan 1-7 under the existing popup rules.
 * This only nudges people to log missing entries before the year closes,
 * so their recap is complete when it drops.
 */
export const TEASER_START_DAY = 26;

export type RecapTeaser = {
  year: string;
  daysLeft: number;
  yearLogs: number;
  variant: 'recap' | 'start';
};

export function recapTeaser(today: string, dates: Array<string | undefined>): RecapTeaser | null {
  if (!validDateKey(today)) return null;
  const year = today.slice(0, 4);
  const month = today.slice(5, 7);
  const day = Number(today.slice(8, 10));
  if (month !== '12' || day < TEASER_START_DAY) return null;
  const yearLogs = dates.filter((date) => validDateKey(date) && date.slice(0, 4) === year).length;
  return {
    year,
    daysLeft: 31 - day,
    yearLogs,
    variant: yearLogs > 0 ? 'recap' : 'start',
  };
}

export const recapTeaserDismissKey = (userId: string, today: string) =>
  `upby:recap-teaser:${userId}:${today}`;
