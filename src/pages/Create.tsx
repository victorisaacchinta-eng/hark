import { useState, type FormEvent } from "react";
import { createRound, parseHomes } from "../data";
import { Garland } from "../Star";

const SAMPLE_HOMES = [
  "Joseph family, Nagole",
  "Samuel family, Nagole X Roads",
  "Pastor Daniel's home, Bandlaguda",
  "Thomas family, Uppal",
  "Grace Reddy, Uppal Depot",
  "Kumar family, Ramanthapur",
  "Abraham family, Ramanthapur",
  "Prakash home, Habsiguda",
].join("\n");

function tonightAt(hour: number) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`;
}

export function CreatePage() {
  const [title, setTitle] = useState("");
  const [church, setChurch] = useState("");
  const [startsAt, setStartsAt] = useState(tonightAt(19));
  const [minutes, setMinutes] = useState(15);
  const [homesText, setHomesText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const homes = parseHomes(homesText);

  function fillSample() {
    setTitle("Christmas Eve carols");
    setChurch("Youth choir, Nagole");
    setHomesText(SAMPLE_HOMES);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || homes.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const id = await createRound({
        title: title.trim(),
        church: church.trim(),
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        minutesPerHome: Math.max(3, Math.min(90, minutes || 15)),
        homes,
      });
      window.location.hash = `#/ready/${id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="page page--home">
      <header className="hero">
        <Garland looks={["sung", "sung", "sung", "lit", "unlit", "unlit", "unlit", "unlit"]} />
        <p className="wordmark">Hark</p>
        <h1 className="hero__title">Know when the carols reach your door.</h1>
        <p className="hero__lede">
          On carol nights the choir walks house to house until past midnight, and every family on the list waits
          with the snacks out, not knowing if they are next or two hours away. Hark gives the choir lead one button
          per home and gives every family a live link: who is being sung to now, how many homes are before yours,
          and roughly when you will hear them at the gate.
        </p>
      </header>

      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title" className="section-title">
          How a round works
        </h2>
        <ol className="how__list">
          <li>
            <span>
              <strong>Paste your list of homes.</strong> One per line, the way it is already written in the choir's
            WhatsApp group.
            </span>
          </li>
          <li>
            <span>
              <strong>Share one link with the families.</strong> They tap their own home once, then the page keeps
            itself up to date.
            </span>
          </li>
          <li>
            <span>
              <strong>The lead taps "arrived" and "done".</strong> Hark learns the choir's real pace from those taps and
            corrects every family's estimate as the night goes on.
            </span>
          </li>
        </ol>
      </section>

      <section className="panel" aria-labelledby="create-title">
        <div className="panel__head">
          <h2 id="create-title" className="section-title">
            Plan a carol round
          </h2>
          <button type="button" className="link-button" onClick={fillSample}>
            Fill in a sample round
          </button>
        </div>
        <form onSubmit={submit} className="form">
          <label className="field">
            <span className="field__label">Name of the round</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Christmas Eve carols"
              required
              maxLength={80}
            />
          </label>
          <label className="field">
            <span className="field__label">Church or choir</span>
            <input
              value={church}
              onChange={(e) => setChurch(e.target.value)}
              placeholder="Youth choir, St. Mark's"
              maxLength={80}
            />
          </label>
          <div className="field-row">
            <label className="field">
              <span className="field__label">Starts at</span>
              <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </label>
            <label className="field field--narrow">
              <span className="field__label">Minutes a home</span>
              <input
                type="number"
                inputMode="numeric"
                min={3}
                max={90}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="field">
            <span className="field__label">
              Homes, in visiting order
              <span className="field__hint">One per line: family, area</span>
            </span>
            <textarea
              value={homesText}
              onChange={(e) => setHomesText(e.target.value)}
              rows={8}
              placeholder={"Joseph family, Nagole\nSamuel family, Uppal"}
              required
            />
          </label>
          <p className="form__count" aria-live="polite">
            {homes.length === 0
              ? "No homes yet."
              : `${homes.length} ${homes.length === 1 ? "home" : "homes"}, about ${Math.round(
                  (homes.length * (minutes || 15)) / 60 * 10,
                ) / 10} hours of singing.`}
          </p>
          {error && (
            <p className="form__error" role="alert">
              {error}
            </p>
          )}
          <button className="button button--primary" disabled={busy || homes.length === 0 || !title.trim()}>
            {busy ? "Creating the round…" : "Create the round"}
          </button>
        </form>
      </section>

      <footer className="foot">
        Built for Winter Hacks 2026. Every change is checked by Cedar, the open-source policy language from AWS.
      </footer>
    </main>
  );
}
