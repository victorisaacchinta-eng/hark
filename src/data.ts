import { useEffect, useState } from "react";

export interface Night {
  id: string;
  title: string;
  church?: string | null;
  startsAt?: string | null;
  minutesPerHome?: number | null;
}

export interface Stop {
  id: string;
  nightId: string;
  position: number;
  family: string;
  area?: string | null;
  state?: "waiting" | "singing" | "sung" | "skipped" | null;
  reply?: "none" | "ready" | "skip" | null;
  arrivedAt?: string | null;
  leftAt?: string | null;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "content-type": "application/json" },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Request failed (${res.status})`);
  return res.json();
}

export function useNight(id: string) {
  const [night, setNight] = useState<Night | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    api<Night>(`/nights/${id}`)
      .then((n) => live && setNight(n))
      .catch(() => live && setNight(null));
    return () => {
      live = false;
    };
  }, [id]);
  return night;
}

/** The round's homes, re-read every few seconds so every phone stays current. */
export function useStops(nightId: string, everyMs = 3000) {
  const [stops, setStops] = useState<Stop[] | undefined>(undefined);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () =>
      api<Stop[]>(`/nights/${nightId}/stops`)
        .then((s) => live && setStops([...s].sort((a, b) => a.position - b.position)))
        .catch(() => {});
    load();
    const t = setInterval(load, everyMs);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [nightId, everyMs, tick]);
  return { stops, refresh: () => setTick((n) => n + 1) };
}

export function updateStop(id: string, change: Partial<Pick<Stop, "state" | "reply">>) {
  return api<Stop>(`/stops/${id}`, { method: "PATCH", body: JSON.stringify(change) });
}

/** Re-render on an interval so ETAs and timers move without data changes. */
export function useNow(everyMs = 20000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export interface NewRound {
  title: string;
  church: string;
  startsAt: string | null;
  minutesPerHome: number;
  homes: { family: string; area: string }[];
}

export async function createRound(r: NewRound): Promise<string> {
  const { id } = await api<{ id: string }>("/nights", { method: "POST", body: JSON.stringify(r) });
  return id;
}

/** "Joseph family, Nagole" per line. Commas after the first stay in the area. */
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
