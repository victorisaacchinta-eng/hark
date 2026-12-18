/**
 * In-memory stand-in for src/data.ts, used only by `vite --config dev/vite.mock.config.ts`
 * to look at the screens without an AWS backend. Never part of the production build.
 */
import { useEffect, useState } from "react";

type Rec = Record<string, any>;
const nights = new Map<string, Rec>();
const stops = new Map<string, Rec>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let seq = 0;
const uid = () => `m${++seq}`;

const minsAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();

// Seed a round in progress.
(function seed() {
  nights.set("demo", {
    id: "demo",
    title: "Christmas Eve carols",
    church: "Youth choir, Nagole",
    startsAt: minsAgo(70),
    minutesPerHome: 15,
  });
  const homes: [string, string, Rec][] = [
    ["Joseph family", "Nagole", { state: "sung", arrivedAt: minsAgo(70), leftAt: minsAgo(52) }],
    ["Samuel family", "Nagole X Roads", { state: "sung", arrivedAt: minsAgo(48), leftAt: minsAgo(29) }],
    ["Pastor Daniel's home", "Bandlaguda", { state: "singing", arrivedAt: minsAgo(8), reply: "ready" }],
    ["Thomas family", "Uppal", { reply: "ready" }],
    ["Grace Reddy", "Uppal Depot", { reply: "skip" }],
    ["Kumar family", "Ramanthapur", {}],
    ["Abraham family", "Ramanthapur", { reply: "ready" }],
    ["Prakash home", "Habsiguda", {}],
  ];
  homes.forEach(([family, area, extra], i) => {
    const id = `s${i + 1}`;
    stops.set(id, { id, nightId: "demo", position: i + 1, family, area, state: "waiting", reply: "none", ...extra });
  });
})();

const ok = (data: Rec | null) => Promise.resolve({ data, errors: undefined });

export const client = {
  models: {
    Night: {
      get: ({ id }: { id: string }) => ok(nights.get(id) ?? null),
      create: (r: Rec) => {
        const id = uid();
        nights.set(id, { id, ...r });
        emit();
        return ok(nights.get(id)!);
      },
      onUpdate: () => ({ subscribe: () => ({ unsubscribe() {} }) }),
    },
    Stop: {
      create: (r: Rec) => {
        const id = uid();
        stops.set(id, { id, ...r });
        emit();
        return ok(stops.get(id)!);
      },
      update: (r: Rec) => {
        stops.set(r.id, { ...stops.get(r.id), ...r });
        emit();
        return ok(stops.get(r.id)!);
      },
    },
  },
};

export type Night = Rec;
export type Stop = Rec & { id: string; position: number; family: string };

export function useNight(id: string) {
  const [n, setN] = useState<Rec | null | undefined>(undefined);
  useEffect(() => setN(nights.get(id) ?? null), [id]);
  return n as any;
}

export function useStops(nightId: string) {
  const read = () => [...stops.values()].filter((s) => s.nightId === nightId).sort((a, b) => a.position - b.position);
  const [list, setList] = useState<Stop[]>(read() as Stop[]);
  useEffect(() => {
    const l = () => setList(read() as Stop[]);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, [nightId]);
  return { stops: list as any[], synced: true };
}

export function useNow(everyMs = 20000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export async function createRound(r: Rec): Promise<string> {
  const { data } = await client.models.Night.create({
    title: r.title,
    church: r.church,
    startsAt: r.startsAt,
    minutesPerHome: r.minutesPerHome,
  });
  r.homes.forEach((h: Rec, i: number) =>
    client.models.Stop.create({ nightId: data!.id, position: i + 1, ...h, state: "waiting", reply: "none" }),
  );
  return data!.id;
}

export function parseHomes(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [family, ...rest] = l.split(",");
      return { family: family.trim(), area: rest.join(",").trim() };
    })
    .filter((h) => h.family.length > 0);
}
