// A support request's stages, as the player and admins see them.

export type SupportStatus = "OPEN" | "LOOKING" | "RESOLVED" | "DECLINED";

export const STATUS_LABEL: Record<SupportStatus, string> = {
  OPEN: "Sent",
  LOOKING: "Looking Into It",
  RESOLVED: "Resolved",
  DECLINED: "Declined",
};

export const STATUS_COLOR: Record<SupportStatus, string> = {
  OPEN: "#fbbf24",
  LOOKING: "#67e8f9",
  RESOLVED: "#4ade80",
  DECLINED: "#fca5a5",
};

/** Sent → Looking Into It → Resolved or Declined: which step is reached. */
export function stageSteps(status: SupportStatus) {
  const last = status === "DECLINED" ? "Declined" : "Resolved";
  const reached = { OPEN: 1, LOOKING: 2, RESOLVED: 3, DECLINED: 3 }[status];
  return ["Sent", "Looking Into It", last].map((label, i) => ({ label, done: i < reached }));
}
