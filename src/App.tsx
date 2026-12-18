import { useEffect, useState } from "react";
import { CreatePage } from "./pages/Create";
import { ReadyPage } from "./pages/Ready";
import { LeadPage } from "./pages/Lead";
import { FamilyPage } from "./pages/Family";
import { leadKeyFor, rememberLeadKey } from "./data";
import { GooFilters } from "./Goo";

/**
 * Hash routes, so links shared on WhatsApp work on any static host
 * without rewrite rules:
 *   #/              create a round
 *   #/ready/:id     links to share after creating
 *   #/lead/:id      choir lead's console
 *   #/n/:id         what families see
 */
function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const [route, query = ""] = hash.replace(/^#\/?/, "").split("?");
  return [...route.split("/").filter(Boolean), new URLSearchParams(query)] as const;
}

export function App() {
  return (
    <>
      <GooFilters />
      <Routes />
    </>
  );
}

function Routes() {
  const route = useRoute();
  const page = route[0] as string | undefined;
  const id = route.length > 2 ? (route[1] as string) : undefined;
  const query = route[route.length - 1] as URLSearchParams;
  if (page === "ready" && id) return <ReadyPage id={id} />;
  if (page === "lead" && id) {
    const k = query.get("k");
    if (k) {
      rememberLeadKey(id, k);
      history.replaceState(null, "", `#/lead/${id}`);
    }
    return <LeadPage id={id} />;
  }
  if (page === "n" && id) return <FamilyPage id={id} />;
  return <CreatePage />;
}

export function linkTo(kind: "lead" | "n" | "ready", id: string) {
  const base = `${window.location.origin}${window.location.pathname}#/${kind}/${id}`;
  const key = kind === "lead" ? leadKeyFor(id) : null;
  return key ? `${base}?k=${key}` : base;
}
