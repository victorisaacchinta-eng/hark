/**
 * ETA for a carol round.
 *
 * The plan says "15 minutes a home", but real rounds drift: a family insists
 * on snacks, a lane is blocked, the guitarist retunes. So once the choir has
 * finished at least one home, Hark stops trusting the plan and measures the
 * real pace: minutes from the first arrival to the latest departure, divided
 * by homes finished. Early in the night the plan and the measurement are
 * blended, so one long first stop does not swing every estimate.
 *
 * Homes that replied "skip us tonight" (or that the lead skipped) are not
 * counted in the queue ahead of anyone.
 */

export type StopState = "waiting" | "singing" | "sung" | "skipped";
export type Reply = "none" | "ready" | "skip";

export interface EtaStop {
  id: string;
  position: number;
  state?: StopState | null;
  reply?: Reply | null;
  arrivedAt?: string | null;
  leftAt?: string | null;
}

export interface Pace {
  /** minutes per home, used for estimates */
  minutes: number;
  /** homes finished so far (sung only) */
  finished: number;
  /** true once the estimate leans on measured pace rather than the plan */
  measured: boolean;
}

const ms = (iso?: string | null) => (iso ? Date.parse(iso) : NaN);

export function isOut(s: EtaStop): boolean {
  return s.state === "skipped" || (s.reply === "skip" && s.state !== "sung" && s.state !== "singing");
}

export function ordered<T extends EtaStop>(stops: T[]): T[] {
  return [...stops].sort((a, b) => a.position - b.position);
}

export function pace(stops: EtaStop[], plannedMinutes: number): Pace {
  const sung = stops.filter((s) => s.state === "sung" && s.arrivedAt && s.leftAt);
  if (sung.length === 0) return { minutes: plannedMinutes, finished: 0, measured: false };

  const firstArrival = Math.min(...sung.map((s) => ms(s.arrivedAt)));
  const lastLeft = Math.max(...sung.map((s) => ms(s.leftAt)));
  const measuredMinutes = (lastLeft - firstArrival) / 60000 / sung.length;

  // Blend: after 1 home, 50% measured; after 2, 67%; after 3, 75% ...
  const w = sung.length / (sung.length + 1);
  const minutes = Math.max(3, w * measuredMinutes + (1 - w) * plannedMinutes);
  return { minutes, finished: sung.length, measured: true };
}

export interface StopEta {
  /** homes still to be visited before this one (0 = next) */
  homesAhead: number;
  /** estimated minutes until the choir reaches this home */
  minutes: number;
}

/**
 * Estimate for one home. Returns null when the home is done, skipped, or
 * the choir is singing there right now.
 */
export function etaFor(
  stops: EtaStop[],
  targetId: string,
  plannedMinutes: number,
  now: number = Date.now(),
): StopEta | null {
  const list = ordered(stops);
  const target = list.find((s) => s.id === targetId);
  if (!target || target.state === "sung" || target.state === "singing" || isOut(target)) return null;

  const p = pace(list, plannedMinutes);
  const current = list.find((s) => s.state === "singing");

  // Homes still to come before the target, in order. The home being sung
  // right now is counted separately below.
  const ahead = list.filter(
    (s) => s.position < target.position && (s.state == null || s.state === "waiting") && !isOut(s),
  ).length;

  let minutes = ahead * p.minutes;

  if (current) {
    // Remainder of the current home, never below 2 minutes.
    const spent = (now - ms(current.arrivedAt)) / 60000;
    minutes += Math.max(2, p.minutes - (Number.isFinite(spent) ? spent : 0));
  } else if (list.some((s) => s.state === "sung")) {
    // Between homes: walking to the next one, assume a third of a stop.
    minutes += p.minutes / 3;
  }

  return { homesAhead: ahead, minutes: Math.round(minutes) };
}

/** "about 35 min", rounded to 5 so it does not read falsely precise. */
export function humanMinutes(m: number): string {
  if (m < 5) return "any minute now";
  if (m < 60) return `about ${Math.round(m / 5) * 5} min`;
  const h = Math.floor(m / 60);
  const rest = Math.round((m % 60) / 15) * 15;
  if (rest === 0) return `about ${h} hr`;
  if (rest === 60) return `about ${h + 1} hr`;
  return `about ${h} hr ${rest} min`;
}

/** Clock time for an ETA, e.g. "9:40 pm". */
export function clockAt(minutesFromNow: number, now: number = Date.now()): string {
  const d = new Date(now + minutesFromNow * 60000);
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
}
