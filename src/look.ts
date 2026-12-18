import type { Stop } from "./data";
import type { StarLook } from "./Star";
import { isOut } from "./eta";

export function lookOf(s: Stop): StarLook {
  if (s.state === "singing") return "lit";
  if (s.state === "sung") return "sung";
  if (isOut(s)) return "out";
  return "unlit";
}

export function stateWords(s: Stop): string {
  if (s.state === "singing") return "Singing now";
  if (s.state === "sung") return "Sung";
  if (s.state === "skipped") return "Skipped";
  if (s.reply === "skip") return "Not home tonight";
  if (s.reply === "ready") return "Home and ready";
  return "Waiting";
}

export function minutesSince(iso: string | null | undefined, now: number) {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
}
