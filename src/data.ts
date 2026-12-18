import { useEffect, useState } from "react";
import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../amplify/data/resource";
import outputs from "../amplify_outputs.json";

Amplify.configure(outputs);

export const client = generateClient<Schema>();

export type Night = Schema["Night"]["type"];
export type Stop = Schema["Stop"]["type"];

export function useNight(id: string) {
  const [night, setNight] = useState<Night | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    client.models.Night.get({ id }).then(({ data }) => live && setNight(data ?? null));
    const sub = client.models.Night.onUpdate({ filter: { id: { eq: id } } }).subscribe({
      next: (n) => setNight(n),
    });
    return () => {
      live = false;
      sub.unsubscribe();
    };
  }, [id]);
  return night;
}

/**
 * Live list of homes for a round. observeQuery loads the list, then keeps it
 * in sync through AppSync subscriptions, so the lead's tap shows up on every
 * family's phone within a second or two.
 */
export function useStops(nightId: string) {
  const [stops, setStops] = useState<Stop[] | undefined>(undefined);
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    const sub = client.models.Stop.observeQuery({ filter: { nightId: { eq: nightId } } }).subscribe({
      next: ({ items, isSynced }) => {
        setStops([...items].sort((a, b) => a.position - b.position));
        setSynced(isSynced);
      },
    });
    return () => sub.unsubscribe();
  }, [nightId]);
  return { stops, synced };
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
  const { data: night, errors } = await client.models.Night.create({
    title: r.title,
    church: r.church || null,
    startsAt: r.startsAt,
    minutesPerHome: r.minutesPerHome,
  });
  if (!night) throw new Error(errors?.[0]?.message ?? "Could not create the round");
  await Promise.all(
    r.homes.map((h, i) =>
      client.models.Stop.create({
        nightId: night.id,
        position: i + 1,
        family: h.family,
        area: h.area || null,
        state: "waiting",
        reply: "none",
      }),
    ),
  );
  return night.id;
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
