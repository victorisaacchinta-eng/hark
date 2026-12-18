import { useState } from "react";
import { linkTo } from "../App";
import { useNight, useStops } from "../data";
import { Star } from "../Star";

function CopyRow({ label, url, note }: { label: string; url: string; note: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="share">
      <p className="share__label">{label}</p>
      <p className="share__note">{note}</p>
      <div className="share__row">
        <code className="share__url">{url}</code>
        <button
          type="button"
          className="button button--quiet"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
            } catch {
              // Clipboard API needs https; fall back to a hidden textarea on plain http.
              const t = document.createElement("textarea");
              t.value = url;
              document.body.appendChild(t);
              t.select();
              document.execCommand("copy");
              t.remove();
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

export function ReadyPage({ id }: { id: string }) {
  const night = useNight(id);
  const { stops } = useStops(id);
  const familyUrl = linkTo("n", id);
  const leadUrl = linkTo("lead", id);

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `${night?.title ?? "Carol round"}${night?.church ? `, ${night.church}` : ""}\n\nFollow the choir live tonight and see when they will reach your home:\n${familyUrl}`,
  )}`;

  return (
    <main className="page">
      <header className="top">
        <a className="wordmark wordmark--small" href="#/">
          Hark
        </a>
      </header>
      <section className="ready">
        <Star look="lit" size={72} className="ready__star" />
        <h1 className="page-title">{night?.title ?? "Your round is ready"}</h1>
        <p className="lede">
          {stops ? `${stops.length} homes are on the list.` : "Loading the list…"} Send the family link to the
          choir's WhatsApp group, and keep the lead link on the phone of whoever walks in front.
        </p>
        <CopyRow
          label="For families"
          url={familyUrl}
          note="Anyone on the list opens this, taps their own home, and follows the choir live."
        />
        <a className="button button--primary" href={whatsapp} target="_blank" rel="noreferrer">
          Share the family link on WhatsApp
        </a>
        <CopyRow
          label="For the choir lead"
          url={leadUrl}
          note="This one moves the choir along and carries a secret key. Share it only with the lead."
        />
        <a className="button button--ghost" href={leadUrl.slice(leadUrl.indexOf("#"))}>
          Open the lead's console
        </a>
      </section>
    </main>
  );
}
