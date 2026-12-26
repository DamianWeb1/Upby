"use client";
import { Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { recapTeaser, recapTeaserDismissKey } from "./recap-teaser";
import { trackProductEvent } from "./upby-core";

/**
 * December teaser for the Jan 1 year recap. Dismissing hides it for that
 * day only, so it can remind again as the year closes. The recap popup
 * rules themselves are untouched.
 */
export default function YearRecapTeaser({ userId, today, dates, onLog }: {
  userId?: string;
  today: string;
  dates: Array<string | undefined>;
  onLog: () => void;
}) {
  const teaser = recapTeaser(today, dates);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (!teaser || !userId) return;
    const key = recapTeaserDismissKey(userId, today);
    const hidden = window.localStorage.getItem(key) === "1";
    setDismissed(hidden);
    if (!hidden) {
      void trackProductEvent(userId, "recap_teaser_seen", "recap", { variant: teaser.variant });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, today]);

  if (!teaser || !userId || dismissed) return null;

  const dismiss = () => {
    window.localStorage.setItem(recapTeaserDismissKey(userId, today), "1");
    setDismissed(true);
  };
  const log = () => {
    void trackProductEvent(userId, "recap_teaser_clicked", "recap", { variant: teaser.variant });
    onLog();
  };
  const days = teaser.daysLeft === 0
    ? "Last day of the year."
    : `${teaser.daysLeft} day${teaser.daysLeft === 1 ? "" : "s"} left in ${teaser.year}.`;

  return (
    <section className="recap-teaser" aria-label={`${teaser.year} recap teaser`}>
      <i><Sparkles /></i>
      <div>
        <span>{teaser.year} RECAP DROPS JAN 1</span>
        <h2>{teaser.variant === "recap" ? "Your year, wrapped." : "Start your recap today."}</h2>
        <p>
          {teaser.variant === "recap"
            ? `${days} You have ${teaser.yearLogs} ${teaser.yearLogs === 1 ? "entry" : "entries"} in. Log anything missing so your recap tells the full story.`
            : `${days} Log your first win or loss now and your ${teaser.year} recap will be waiting on Jan 1.`}
        </p>
        <button className="recap-teaser-cta" onClick={log}>
          {teaser.variant === "recap" ? "LOG MISSING ENTRIES" : "LOG FIRST ENTRY"}
        </button>
      </div>
      <button className="recap-teaser-dismiss" onClick={dismiss} aria-label="Hide recap reminder for today">
        <X />
      </button>
    </section>
  );
}
