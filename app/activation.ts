export type FirstLogTemplate = {
  label: string;
  title: string;
  category: string;
};

/** One-tap first-log starters for the people upby actually serves. */
export const FIRST_LOG_TEMPLATES: FirstLogTemplate[] = [
  { label: "Bounty paid", title: "Bounty paid", category: "Bounties" },
  { label: "Campaign post", title: "Campaign post", category: "Content" },
  { label: "Airdrop", title: "Airdrop received", category: "Airdrops" },
  { label: "X payout", title: "X payout", category: "X Monetization" },
  { label: "Trading win", title: "Trading win", category: "Trading" },
  { label: "Other win", title: "First win", category: "Other" },
];

export const AMOUNT_PRESETS = [10, 50, 100, 250];

export type UsernameStatus = "idle" | "checking" | "available" | "taken" | "error";

/**
 * Decide what onboarding may claim about a username. Only a completed
 * database check with no other owner counts as available. A failed check
 * is an error state, never a false "available".
 */
export function usernameStatusFor(input: {
  username: string;
  checkedUsername: string | null;
  ownerId: string | null;
  currentUserId: string | null;
  checking: boolean;
  failed: boolean;
}): UsernameStatus {
  const name = input.username.trim().toLowerCase();
  if (name.length < 3) return "idle";
  if (input.checking || input.checkedUsername !== name) return "checking";
  if (input.failed) return "error";
  if (input.ownerId && input.ownerId !== input.currentUserId) return "taken";
  return "available";
}

export function canContinueIdentity(displayName: string, status: UsernameStatus) {
  return displayName.trim().length > 1 && status === "available";
}
