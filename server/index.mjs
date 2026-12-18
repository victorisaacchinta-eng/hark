// Hark API: a small Node server. Rounds are kept in a JSON file; every write
// is checked against policies/hark.cedar by Cedar, the open-source policy
// language from AWS (the engine behind Amazon Verified Permissions).

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import * as cedar from "@cedar-policy/cedar-wasm/nodejs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT ?? 8787);
const DATA = process.env.HARK_DATA ?? path.join(ROOT, "data", "hark.json");
const POLICY_TEXT = fs.readFileSync(path.join(ROOT, "policies", "hark.cedar"), "utf8");

// Key each policy by its @id annotation, so decisions name the rule that fired.
const POLICIES = Object.fromEntries(
  POLICY_TEXT.split(/(?=@id\(")/)
    .slice(1)
    .map((block) => [block.match(/@id\("([^"]+)"\)/)[1], block.replace(/\/\/.*$/gm, "").trim()]),
);

// Fail fast on a broken policy file.
const parsed = cedar.checkParsePolicySet({ staticPolicies: POLICIES });
if (parsed.type !== "success") {
  console.error("policies/hark.cedar does not parse:", JSON.stringify(parsed.errors, null, 2));
  process.exit(1);
}

/* ---------- storage ---------- */

fs.mkdirSync(path.dirname(DATA), { recursive: true });
const db = fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, "utf8")) : { nights: {}, stops: {} };
const save = () => fs.writeFileSync(DATA, JSON.stringify(db, null, 2));

const publicNight = ({ leadKey, ...n }) => n;
const publicStop = ({ claimedBy, ...s }) => ({ ...s, claimed: Boolean(claimedBy) });
const stopsOf = (nightId) =>
  Object.values(db.stops)
    .filter((s) => s.nightId === nightId)
    .sort((a, b) => a.position - b.position);

/* ---------- authorization ---------- */

function keyMatches(night, key) {
  if (!night || typeof key !== "string") return false;
  const a = Buffer.from(night.leadKey);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

function authorize(phone, leadOf, action, stop) {
  const answer = cedar.isAuthorized({
    principal: { type: "Hark::Phone", id: phone },
    action: { type: "Hark::Action", id: action },
    resource: { type: "Hark::Stop", id: stop.id },
    context: {},
    policies: { staticPolicies: POLICIES },
    entities: [
      {
        uid: { type: "Hark::Phone", id: phone },
        attrs: { phone, leadOf: leadOf.map((id) => ({ __entity: { type: "Hark::Round", id } })) },
        parents: [],
      },
      {
        uid: { type: "Hark::Stop", id: stop.id },
        attrs: {
          round: { __entity: { type: "Hark::Round", id: stop.nightId } },
          claimedBy: stop.claimedBy ?? "",
          state: stop.state,
        },
        parents: [],
      },
      { uid: { type: "Hark::Round", id: stop.nightId }, attrs: {}, parents: [] },
    ],
  });
  if (answer.type !== "success") {
    console.error("cedar error", JSON.stringify(answer.errors));
    return false;
  }
  const allow = answer.response.decision === "allow";
  const why = answer.response.diagnostics.reason.join(", ") || "no permit matched";
  console.log(`cedar ${allow ? "ALLOW" : "DENY "} ${action.padEnd(9)} phone ${phone.slice(0, 6)} on "${stop.family}"  (${why})`);
  return allow;
}

/* ---------- routes ---------- */

const STATES = new Set(["waiting", "singing", "sung", "skipped"]);
const REPLIES = new Set(["none", "ready", "skip"]);
const clip = (s, n = 80) => (typeof s === "string" ? s.trim().slice(0, n) : "");

function createNight(body) {
  const homes = Array.isArray(body.homes) ? body.homes.slice(0, 200) : [];
  if (!clip(body.title) || homes.length === 0) return [400, { error: "A round needs a name and at least one home." }];
  const id = randomUUID().slice(0, 8);
  const leadKey = randomUUID().replaceAll("-", "");
  db.nights[id] = {
    id,
    leadKey,
    title: clip(body.title),
    church: clip(body.church) || null,
    startsAt: typeof body.startsAt === "string" ? body.startsAt : null,
    minutesPerHome: Math.max(3, Math.min(90, Number(body.minutesPerHome) || 15)),
  };
  homes.forEach((h, i) => {
    const sid = `${id}.${i + 1}`;
    db.stops[sid] = {
      id: sid,
      nightId: id,
      position: i + 1,
      family: clip(h.family) || `Home ${i + 1}`,
      area: clip(h.area) || null,
      state: "waiting",
      reply: "none",
      claimedBy: "",
    };
  });
  save();
  console.log(`round ${id} created with ${homes.length} homes`);
  return [201, { id, leadKey }];
}

function updateStop(stopId, body, phone, leadKey) {
  const stop = db.stops[stopId];
  if (!stop) return [404, { error: "Home not found" }];
  const night = db.nights[stop.nightId];
  const leadOf = keyMatches(night, leadKey) ? [night.id] : [];

  if (STATES.has(body.state)) {
    if (!authorize(phone, leadOf, "MoveRound", stop)) return [403, { error: "Only the choir lead can move the round." }];
    stop.state = body.state;
    if (body.state === "singing") stop.arrivedAt = new Date().toISOString();
    if (body.state === "sung") stop.leftAt = new Date().toISOString();
  }
  if (REPLIES.has(body.reply)) {
    if (!authorize(phone, leadOf, "Reply", stop)) return [403, { error: "Another phone already answers for this home." }];
    stop.reply = body.reply;
    if (!stop.claimedBy) stop.claimedBy = phone;
  }
  save();
  return [200, { ...publicStop(stop), mine: stop.claimedBy === phone }];
}

function route(req, body) {
  const url = new URL(req.url, "http://x");
  const parts = url.pathname.split("/").filter(Boolean); // api, nights, :id, stops
  const phone = clip(req.headers["x-hark-phone"], 40) || "anonymous";
  const leadKey = req.headers["x-hark-lead"];
  if (parts[0] !== "api") return [404, { error: "Not found" }];
  if (req.method === "POST" && parts[1] === "nights" && parts.length === 2) return createNight(body);
  if (req.method === "GET" && parts[1] === "nights" && parts[2]) {
    const night = db.nights[parts[2]];
    if (!night) return [404, { error: "Round not found" }];
    if (parts[3] === "stops")
      return [200, stopsOf(night.id).map((s) => ({ ...publicStop(s), mine: s.claimedBy === phone }))];
    return [200, { ...publicNight(night), isLead: keyMatches(night, leadKey) }];
  }
  if (req.method === "PATCH" && parts[1] === "stops" && parts[2]) return updateStop(parts[2], body, phone, leadKey);
  return [404, { error: "Not found" }];
}

http
  .createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let status = 500;
      let payload = { error: "Server error" };
      try {
        [status, payload] = route(req, raw ? JSON.parse(raw) : {});
      } catch (e) {
        console.error(e);
      }
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(payload));
    });
  })
  .listen(PORT, () => console.log(`Hark API on http://localhost:${PORT}, policies from policies/hark.cedar`));
