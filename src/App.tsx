import { useEffect, useState } from "react";
import { CreatePage } from "./pages/Create";
import { ReadyPage } from "./pages/Ready";
import { LeadPage } from "./pages/Lead";
import { FamilyPage } from "./pages/Family";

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
  return hash.replace(/^#\/?/, "").split("/").filter(Boolean);
}

export function App() {
  const [page, id] = useRoute();
  if (page === "ready" && id) return <ReadyPage id={id} />;
  if (page === "lead" && id) return <LeadPage id={id} />;
  if (page === "n" && id) return <FamilyPage id={id} />;
  return <CreatePage />;
}

export function linkTo(kind: "lead" | "n" | "ready", id: string) {
  return `${window.location.origin}${window.location.pathname}#/${kind}/${id}`;
}
