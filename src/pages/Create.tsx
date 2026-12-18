import { useState, type FormEvent } from "react";
import { createRound, parseHomes } from "../data";
import { Frame, Goo } from "../Goo";
import { Star } from "../Star";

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

const TICKER = [
  "One tap per home",
  "Live arrival times",
  "We are home and ready",
  "Skip us tonight",
  "Paper stars",
  "Shared on WhatsApp",
  "Checked by Cedar",
  "No app to install",
];

const BIG = ["Open the gate", "Not on guesswork", "Every home counted", "Carols on time"];

function localInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function tonightAt(hour: number) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return localInput(d);
}

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

function Cta({ href, children, large = false }: { href: string; children: React.ReactNode; large?: boolean }) {
  return (
    <a className={`cta${large ? " cta--lg" : ""}`} href={href}>
      <span className="cta-ico" aria-hidden>
        <Goo cols={3} rows={3} small />
        <Star look="lit" size={large ? 30 : 18} />
      </span>
      <span>{children}</span>
    </a>
  );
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
    setStartsAt(localInput(new Date())); // the sample round starts now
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
    <div className="site">
      <nav className="nav">
        <div className="nav-in">
          <a className="wordmark" href="#/">
            Hark
          </a>
          <div className="nav-links">
            <a href="#how">How it works</a>
            <a href="#rules">The rules</a>
            <a href="#plan">Plan a round</a>
          </div>
          <Cta href="#plan">Plan a round</Cta>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-metas">
          <div className="hero-meta tl">
            <small>For</small>
            <strong>Carol rounds</strong>
          </div>
          <div className="hero-meta tr">
            <small>Season</small>
            <strong>Advent 2026</strong>
          </div>
          <div className="hero-meta bl">
            <small>Rules by</small>
            <strong>Cedar, from AWS</strong>
          </div>
          <div className="hero-meta br">
            <small>Built in</small>
            <strong>Hyderabad</strong>
          </div>
        </div>
        <div className="hero-word">
          <div>
            <h1>Hark</h1>
            <span className="hero-deco hero-deco--main">the carols</span>
            <span className="hero-deco hero-deco--year">'26</span>
          </div>
        </div>
        <p className="hero-sub">Know when the choir will reach your door.</p>
      </header>

      <div className="ticker" aria-hidden>
        <div className="ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <div className="ticker-item" key={i}>
              <span className="micro">{t}</span>
              <span className="ticker-rule" />
            </div>
          ))}
        </div>
      </div>

      <section className="sec" aria-label="Plan a round">
        <div className="art art--hero">
          <Goo cols={12} rows={8} slow everyMs={7000} />
          <span className="art-note">Every home a paper star · tap to re-cut</span>
          <div className="hero-cta">
            <Cta href="#plan" large>
              Plan a carol round
            </Cta>
          </div>
        </div>
      </section>

      <section className="sec sec-tall" id="about">
        <div className="row-between">
          <p className="micro">
            For church choirs
            <br />
            and the homes they visit
          </p>
          <p className="micro muted">Christmas week</p>
        </div>
        <div className="about-mid">
          <div className="about-floats" aria-hidden>
            <div className="float-card a">
              <Frame cols={8} rows={10} className="tile" tag="Family view">
                <div className="pv pv--light">
                  <Star look="unlit" size={40} />
                  <p className="pv-dim">Kumar family</p>
                  <p className="pv-big">2 homes before yours</p>
                  <p>About 35 min, around 9:40 pm</p>
                </div>
              </Frame>
            </div>
            <div className="float-card b">
              <Frame cols={8} rows={10} className="tile" tag="Lead">
                <div className="pv">
                  <Star look="lit" size={40} />
                  <p className="pv-dim">Singing at</p>
                  <p className="pv-big">Pastor Daniel's home</p>
                  <p className="pv-dim">8 min here so far</p>
                </div>
              </Frame>
            </div>
            <div className="float-card c">
              <Frame cols={8} rows={10} className="tile" tag="Cedar">
                <div className="pv pv--code">
                  <code>
                    <span className="ok">ALLOW</span> Reply
                    <br />
                    Kumar family
                    <br />
                    <span className="pv-dim">family-answers-for-own-home</span>
                    <br />
                    <br />
                    <span className="bad">DENY</span> Reply
                    <br />
                    Kumar family
                    <br />
                    <span className="pv-dim">another phone</span>
                  </code>
                </div>
              </Frame>
            </div>
          </div>
          <div className="about-inner">
            <h2 className="display h-sec">Families stop waiting at the gate. The choir stops singing to locked doors.</h2>
          </div>
        </div>
        <div className="row-between row-between--end">
          <p className="micro">Two taps a home</p>
          <div className="about-copy">
            <p className="body-lg">
              On carol nights the choir walks house to house until past midnight. Hark turns the WhatsApp list into one
              live round that every family can follow.
            </p>
            <a className="linkr" href="#how">
              How a round works <Arrow />
            </a>
          </div>
        </div>
      </section>

      <section className="process" id="how" aria-labelledby="how-title">
        <p className="hand">How it works</p>
        <h2 id="how-title" className="display h-mid">
          A round in three steps
        </h2>
        <ol className="steps">
          <li>
            <p>Paste the list of homes</p>
            <span>One per line, the way it is already written in the choir's WhatsApp group.</span>
          </li>
          <li>
            <p>Share one link</p>
            <span>Each family taps their own home once. The page keeps itself up to date.</span>
          </li>
          <li>
            <p>The lead taps arrived, then done</p>
            <span>Hark learns the choir's real pace from those taps and corrects every arrival time.</span>
          </li>
        </ol>
      </section>

      <section className="gate" id="rules">
        <div className="gate-in">
          <div className="gate-copy">
            <p className="micro muted">The rules, as Cedar reads them</p>
            <h2 className="display h-mid">Only the lead moves the round</h2>
            <p className="body-lg">
              Links get forwarded. So every tap is checked against three policies written in Cedar, the open-source
              policy language from AWS. A family can only answer for its own home, and nobody but the lead can mark a
              home as sung.
            </p>
          </div>
          <Frame cols={16} rows={12} className="gate-frame">
            <figure className="gate-ui" aria-label="Hark's Cedar policies">
              <div className="gate-bar">
                <span className="gate-path">
                  hark / <b>policies/hark.cedar</b>
                </span>
                <span className="gate-pill">3 policies</span>
              </div>
              <pre className="gate-code">
                <span className="k">permit</span>(principal <span className="k">is</span> Hark::Phone,{"\n"}
                {"       "}action == Hark::Action::<span className="s">"MoveRound"</span>,{"\n"}
                {"       "}resource <span className="k">is</span> Hark::Stop){"\n"}
                <span className="k">when</span> {"{"} principal.leadOf.contains(resource.round) {"}"};{"\n\n"}
                <span className="k">permit</span>(principal <span className="k">is</span> Hark::Phone,{"\n"}
                {"       "}action == Hark::Action::<span className="s">"Reply"</span>,{"\n"}
                {"       "}resource <span className="k">is</span> Hark::Stop){"\n"}
                <span className="k">when</span> {"{"} resource.claimedBy == <span className="s">""</span>
                {"\n"}
                {"    "}|| resource.claimedBy == principal.phone {"}"};{"\n\n"}
                <span className="k bad">forbid</span>(principal, action == Hark::Action::<span className="s">"Reply"</span>,
                resource){"\n"}
                <span className="k">when</span> {"{"} resource.state == <span className="s">"sung"</span> {"}"};
              </pre>
              <div className="gate-foot">
                <span className="lbl">Example decisions</span>
                <code>
                  <span className="ok">ALLOW</span> MoveRound · Joseph family · lead-moves-the-round
                </code>
                <code>
                  <span className="ok">ALLOW</span> Reply · Kumar family · family-answers-for-own-home
                </code>
                <code>
                  <span className="bad">DENY </span> Reply · Kumar family · no permit matched
                </code>
              </div>
            </figure>
          </Frame>
        </div>
      </section>

      <div className="ticker ticker--big" aria-hidden>
        <div className="ticker-track">
          {[...BIG, ...BIG].map((t, i) => (
            <span key={i} className="ticker-pair">
              {i % 2 === 1 && <span className="swatch" />}
              <span className="word">{t}</span>
              <span className="sep" />
            </span>
          ))}
        </div>
      </div>

      <section className="sec" id="plan" aria-labelledby="create-title">
        <div className="contact-row">
          <div className="contact-col left">
            <div className="plan-head">
              <p className="hand">Get started</p>
              <h2 id="create-title" className="display h-mid">
                Plan a carol round
              </h2>
              <button type="button" className="linkr" onClick={fillSample}>
                Fill in a sample round <Arrow />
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
                <label className="field">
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
                  : `${homes.length} ${homes.length === 1 ? "home" : "homes"}, about ${
                      Math.round(((homes.length * (minutes || 15)) / 60) * 10) / 10
                    } hours of singing.`}
              </p>
              {error && (
                <p className="form__error" role="alert">
                  {error}
                </p>
              )}
              <button className="bar" disabled={busy || homes.length === 0 || !title.trim()}>
                {busy ? "Creating…" : "Create the round"}
                <Arrow />
              </button>
            </form>
          </div>
          <div className="contact-col right" aria-hidden>
            <Frame cols={12} rows={16} className="contact-frame">
              <div className="pv pv--light pv--phone">
                <p className="pv-dim">Youth choir, Nagole</p>
                <p className="pv-title">Christmas Eve carols</p>
                <ul className="pv-homes">
                  {[
                    ["sung", "Joseph family"],
                    ["sung", "Samuel family"],
                    ["lit", "Pastor Daniel's home"],
                    ["unlit", "Thomas family"],
                    ["out", "Grace Reddy"],
                    ["unlit", "Kumar family"],
                  ].map(([look, name]) => (
                    <li key={name}>
                      <Star look={look as "sung"} size={22} />
                      <span>{name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Frame>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="footer-top">
          <a className="wordmark" href="#/">
            Hark
          </a>
          <p className="body-lg">Built for Winter Hacks 2026 by Victor Isaac. Every change is checked by Cedar.</p>
        </div>
        <div className="footer-bottom micro">
          <span>Open source, MIT</span>
          <span>Goo art adapted from an MIT template by instalanding.ai</span>
        </div>
      </footer>
    </div>
  );
}
