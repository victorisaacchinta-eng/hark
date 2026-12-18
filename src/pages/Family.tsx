import { useState } from "react";
import { updateStop, useNight, useNow, useStops, type Stop } from "../data";
import { clockAt, etaFor, humanMinutes } from "../eta";
import { lookOf, stateWords } from "../look";
import { Star } from "../Star";
import { Frame } from "../Goo";
import { Loading, NotFound } from "./Lead";

const KEY = (nightId: string) => `hark:home:${nightId}`;

function readMine(nightId: string): string | null {
  try {
    return localStorage.getItem(KEY(nightId));
  } catch {
    return null;
  }
}

function saveMine(nightId: string, stopId: string | null) {
  try {
    if (stopId) localStorage.setItem(KEY(nightId), stopId);
    else localStorage.removeItem(KEY(nightId));
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
}

export function FamilyPage({ id }: { id: string }) {
  const night = useNight(id);
  const { stops, refresh } = useStops(id);
  const now = useNow(20000);
  const [mineId, setMineId] = useState<string | null>(() => readMine(id));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (night === null) return <NotFound />;
  if (!night || !stops) return <Loading />;

  const mine = stops.find((s) => s.id === mineId) ?? null;
  const current = stops.find((s) => s.state === "singing");
  const planned = night.minutesPerHome ?? 15;

  function choose(s: Stop | null) {
    saveMine(id, s?.id ?? null);
    setMineId(s?.id ?? null);
  }

  async function reply(r: "ready" | "skip" | "none") {
    if (!mine) return;
    setSending(true);
    setError(null);
    try {
      await updateStop(mine.id, { reply: r });
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="page page--family">
      <header className="top">
        <a className="wordmark wordmark--small" href="#/">
          Hark
        </a>
        {night.church && <span className="top__meta">{night.church}</span>}
      </header>

      <section className="fam-head">
        <h1 className="page-title">{night.title}</h1>
        <p className="lede">
          {current
            ? `The choir is singing for ${current.family}${current.area ? `, ${current.area}` : ""}.`
            : stops.some((s) => s.state === "sung")
              ? stops.every((s) => s.state === "sung" || s.state === "skipped")
                ? "The round is over. Merry Christmas."
                : "The choir is walking to the next home."
              : night.startsAt
                ? `The round starts at ${new Date(night.startsAt).toLocaleTimeString("en-IN", {
                    hour: "numeric",
                    minute: "2-digit",
                  }).toLowerCase()}.`
                : "The round has not started yet."}
        </p>
      </section>

      {mine ? (
        <MyHome stop={mine} stops={stops} planned={planned} now={now} startsAt={night.startsAt} />
      ) : (
        <section className="pick" aria-labelledby="pick-title">
          <h2 id="pick-title" className="section-title">
            Which home is yours?
          </h2>
          <p className="lede">Tap your family once. This phone will remember it.</p>
        </section>
      )}

      {mine && mine.state !== "sung" && mine.state !== "singing" && (
        <section className="replies" aria-label="Tell the choir">
          <button
            className={`choice${mine.reply === "ready" ? " choice--on" : ""}`}
            aria-pressed={mine.reply === "ready"}
            disabled={sending}
            onClick={() => reply(mine.reply === "ready" ? "none" : "ready")}
          >
            We are home and ready
          </button>
          <button
            className={`choice${mine.reply === "skip" ? " choice--on" : ""}`}
            aria-pressed={mine.reply === "skip"}
            disabled={sending}
            onClick={() => reply(mine.reply === "skip" ? "none" : "skip")}
          >
            Skip us tonight
          </button>
          {error && (
            <p className="form__error replies__error" role="alert">
              {error}
            </p>
          )}
        </section>
      )}

      <section className="list-wrap" aria-labelledby="round-title">
        <h2 id="round-title" className="section-title">
          The round tonight
        </h2>
        <ul className="homes">
          {stops.map((s) => {
            const isMine = s.id === mine?.id;
            return (
              <li key={s.id} className={`home home--${lookOf(s)}${isMine ? " home--mine" : ""}`}>
                <button
                  className="home__pick"
                  onClick={() => choose(isMine ? null : s)}
                  aria-label={isMine ? `${s.family}, your home. Tap to change.` : `${s.family}. Tap if this is your home.`}
                >
                  <Star look={lookOf(s)} size={30} />
                  <div className="home__text">
                    <span className="home__family">
                      {s.family}
                      {isMine && <span className="home__you">your home</span>}
                    </span>
                    {s.area && <span className="home__area">{s.area}</span>}
                  </div>
                  <span className="home__state">{stateWords(s)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <footer className="foot">Updates every few seconds. No need to refresh.</footer>
    </main>
  );
}

function MyHome({
  stop,
  stops,
  planned,
  now,
  startsAt,
}: {
  stop: Stop;
  stops: Stop[];
  planned: number;
  now: number;
  startsAt: string | null | undefined;
}) {
  const raw = etaFor(stops, stop.id, planned, now);
  // Before the first home, count from the planned start time, not from now.
  const notStarted = stops.every((s) => s.state === "waiting" || s.state == null || s.state === "skipped");
  const wait = notStarted && startsAt ? Math.max(0, (Date.parse(startsAt) - now) / 60000) : 0;
  const eta = raw ? { ...raw, minutes: Math.round(raw.minutes + wait) } : null;

  let headline: string;
  let detail: string | null = null;
  let look = lookOf(stop);

  if (stop.state === "singing") {
    headline = "They are at your door.";
    detail = "Open the gate.";
  } else if (stop.state === "sung") {
    headline = "The choir has been to your home.";
    detail = "Thank you for having them.";
  } else if (stop.state === "skipped" || stop.reply === "skip") {
    headline = "You are skipped tonight.";
    detail = stop.state === "skipped" ? "The lead marked your home as skipped." : "Changed your mind? Tap “Skip us tonight” again.";
    look = "out";
  } else if (eta) {
    headline =
      eta.homesAhead === 0
        ? stops.some((s) => s.state === "singing")
          ? "You are next."
          : "The choir is on its way to you."
        : `${eta.homesAhead} ${eta.homesAhead === 1 ? "home" : "homes"} before yours.`;
    detail = `${humanMinutes(eta.minutes)[0].toUpperCase()}${humanMinutes(eta.minutes).slice(1)}, around ${clockAt(eta.minutes, now)}.`;
  } else {
    headline = "Waiting for the round to start.";
  }

  return (
    <Frame cols={10} rows={12} className="mine-frame">
    <section className={`mine mine--${look}`} aria-live="polite">
      <Star look={look} size={96} className="mine__star" />
      <p className="mine__who">{stop.family}</p>
      <h2 className="mine__headline">{headline}</h2>
      {detail && <p className="mine__detail">{detail}</p>}
    </section>
    </Frame>
  );
}
