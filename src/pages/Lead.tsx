import { useState } from "react";
import { updateStop, useNight, useNow, useStops, type Stop } from "../data";
import { isOut, pace } from "../eta";
import { lookOf, minutesSince, stateWords } from "../look";
import { Star } from "../Star";
import { Frame } from "../Goo";

export function LeadPage({ id }: { id: string }) {
  const night = useNight(id);
  const { stops, refresh } = useStops(id);
  const now = useNow(15000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (night === null) return <NotFound />;
  if (!night || !stops) return <Loading />;
  if (!night.isLead) return <NotLead id={id} />;

  const planned = night.minutesPerHome ?? 15;
  const p = pace(stops, planned);
  const current = stops.find((s) => s.state === "singing");
  const next = stops.find((s) => (s.state === "waiting" || s.state == null) && !isOut(s));
  const done = stops.filter((s) => s.state === "sung").length;
  const upcoming = stops.filter((s) => s !== current && s.state !== "sung" && s.state !== "skipped");

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That tap did not go through. Check the signal and try again.");
    } finally {
      setBusy(false);
    }
  }

  const arrive = (s: Stop) =>
    run(() => updateStop(s.id, { state: "singing" }));
  const finish = (s: Stop) =>
    run(() => updateStop(s.id, { state: "sung" }));
  const skip = (s: Stop) => run(() => updateStop(s.id, { state: "skipped" }));
  const undoSkip = (s: Stop) => run(() => updateStop(s.id, { state: "waiting" }));

  return (
    <main className="page page--lead">
      <header className="top">
        <a className="wordmark wordmark--small" href="#/">
          Hark
        </a>
        <span className="top__meta">Choir lead</span>
      </header>

      <section className="lead-head">
        <h1 className="page-title">{night.title}</h1>
        <p className="lede">
          {done} of {stops.length} homes sung.{" "}
          {p.measured
            ? `Your real pace is about ${Math.round(p.minutes)} min a home.`
            : `Planned at ${planned} min a home until the first one is done.`}
        </p>
      </section>

      <Frame cols={10} rows={12} className="now-frame">
      <section className="now" aria-live="polite">
        {current ? (
          <>
            <Star look="lit" size={88} className="now__star" />
            <p className="now__kicker">Singing at</p>
            <h2 className="now__family">{current.family}</h2>
            {current.area && <p className="now__area">{current.area}</p>}
            <p className="now__timer">{minutesSince(current.arrivedAt, now)} min here so far</p>
            <button className="button button--primary button--big" disabled={busy} onClick={() => finish(current)}>
              Done here
            </button>
            {next && <p className="now__then">Then {next.family}{next.reply === "ready" ? ", who say they are ready" : ""}.</p>}
          </>
        ) : next ? (
          <>
            <Star look="unlit" size={88} className="now__star" />
            <p className="now__kicker">{done === 0 ? "First home" : "Walking to"}</p>
            <h2 className="now__family">{next.family}</h2>
            {next.area && <p className="now__area">{next.area}</p>}
            <p className={`now__reply now__reply--${next.reply ?? "none"}`}>{stateWords(next)}</p>
            <button className="button button--primary button--big" disabled={busy} onClick={() => arrive(next)}>
              We have arrived
            </button>
            <button className="button button--ghost" disabled={busy} onClick={() => skip(next)}>
              Skip this home
            </button>
          </>
        ) : (
          <>
            <Star look="sung" size={88} className="now__star" />
            <h2 className="now__family">Round complete</h2>
            <p className="now__area">
              {done} homes sung. Merry Christmas to the choir.
            </p>
          </>
        )}
        {error && (
          <p className="form__error" role="alert">
            {error}
          </p>
        )}
      </section>
      </Frame>

      <section aria-labelledby="list-title" className="list-wrap">
        <h2 id="list-title" className="section-title">
          The rest of the round
        </h2>
        <ul className="homes">
          {upcoming
            .filter((s) => s !== next || !!current)
            .map((s) => (
              <li key={s.id} className={`home home--${lookOf(s)}`}>
                <Star look={lookOf(s)} size={30} />
                <div className="home__text">
                  <span className="home__family">{s.family}</span>
                  {s.area && <span className="home__area">{s.area}</span>}
                </div>
                <span className={`home__state home__state--${s.reply ?? "none"}`}>{stateWords(s)}</span>
              </li>
            ))}
          {stops
            .filter((s) => s.state === "skipped")
            .map((s) => (
              <li key={s.id} className="home home--out">
                <Star look="out" size={30} />
                <div className="home__text">
                  <span className="home__family">{s.family}</span>
                  {s.area && <span className="home__area">{s.area}</span>}
                </div>
                <button className="link-button" disabled={busy} onClick={() => undoSkip(s)}>
                  Put back
                </button>
              </li>
            ))}
        </ul>
      </section>
    </main>
  );
}

function NotLead({ id }: { id: string }) {
  return (
    <main className="page page--center">
      <Star look="out" size={64} />
      <h1 className="page-title">Only the choir lead can run this round.</h1>
      <p className="lede">Open the lead link that was shown when the round was created. Families can follow along here.</p>
      <a className="button button--ghost" href={`#/n/${id}`}>
        Follow the round
      </a>
    </main>
  );
}

export function Loading() {
  return (
    <main className="page page--center">
      <Star look="unlit" size={64} />
      <p className="lede">Finding the round…</p>
    </main>
  );
}

export function NotFound() {
  return (
    <main className="page page--center">
      <Star look="out" size={64} />
      <h1 className="page-title">This round could not be found.</h1>
      <p className="lede">Check the link with whoever shared it.</p>
      <a className="button button--ghost" href="#/">
        Plan a new round
      </a>
    </main>
  );
}
