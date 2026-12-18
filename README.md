<p align="center">
  <img src="public/star.svg" width="72" alt="" />
</p>

<h1 align="center">Hark</h1>

<p align="center"><strong>Know when the carols reach your door.</strong><br/>
A live tracker for Christmas carol rounds, with every change checked by Cedar, the open-source policy language from AWS.</p>

<p align="center">Winter Hacks 2026 · WeMakeDevs × AWS Builder Center</p>

---

## The problem

Every December, church choirs across India go caroling. The choir walks from home to home through the evening, often until past midnight, singing at each house on a list of 20 to 40 families.

Two things go wrong on every one of those nights.

**Families wait blind.** The list is shared in a WhatsApp group, but nobody knows where the choir is. A family that is twelfth on the list keeps the gate open, the snacks out and the grandparents awake from 7 pm, with no idea whether the choir is one home away or two hours away. The only option is to keep calling the choir lead, who is busy singing.

**The choir walks to locked gates.** Plans change during the evening. A family steps out, an elderly member falls asleep, someone travels. The choir finds out only when it reaches a dark house, and the round loses ten minutes it never gets back.

I sing in church choirs in Hyderabad, and this is what carol nights look like from inside the choir.

## What Hark does

Hark turns a carol round into one live, shared view.

| Who | What they get |
| --- | --- |
| **Whoever plans the round** | Pastes the list of homes exactly as it sits in the WhatsApp group (`Joseph family, Nagole`, one per line), sets a start time and minutes per home, and gets two links. |
| **The choir lead** | One large button at a time: *We have arrived*, then *Done here*. The console shows the home being sung, the next home, and which families said they are ready or not home. |
| **Every family** | Opens the family link, taps their own home once, and sees *"2 homes before yours. About 35 min, around 9:40 pm"*, updating live. They can answer *We are home and ready* or *Skip us tonight*, and the lead sees it immediately. |

Each home on the round is drawn as the paper Christmas star that families in South India hang outside their door in December. Unlit stars are still to come, the lit star is the home being sung to right now, red stars have been visited.

### The hard part: an ETA that learns the choir's real pace

The plan says fifteen minutes a home. Real rounds drift: a family insists on snacks, a lane is blocked, the guitarist retunes. A fixed estimate is wrong by the third home.

Hark records an arrival and a departure time for every home from the lead's two taps and measures the choir's real pace: minutes from the first arrival to the latest departure, divided by homes finished. Early in the night that measurement is blended with the plan (one home finished counts 50%, two count 67%, three count 75%), so one long first stop does not swing every family's estimate. Homes that replied *skip us tonight* are removed from everyone's queue. Time already spent at the current home is subtracted from its share. The logic lives in [`src/eta.ts`](src/eta.ts) and is covered by unit tests in [`src/eta.test.ts`](src/eta.test.ts).

## Where AWS fits: Cedar decides who may do what

A carol round is shared through a WhatsApp group, so the links travel. Without rules, anyone holding the family link could mark homes as sung, and any phone could answer "skip us tonight" for someone else's home. Hark puts those rules in [Cedar](https://www.cedarpolicy.com), the open-source authorization language from AWS (the same engine behind Amazon Verified Permissions), and asks Cedar before every write.

The whole rulebook is [`policies/hark.cedar`](policies/hark.cedar), three policies a choir lead could read:

| Policy | Rule |
| --- | --- |
| `lead-moves-the-round` | Only a phone that opened the lead link (which carries a secret key) may mark arrived, done, skipped or put back. |
| `family-answers-for-own-home` | The first phone to answer for a home claims it. After that, no other phone can answer for that home. |
| `no-replies-after-singing` | Once the choir is at a home or has sung there, its answer is history. A `forbid`, so it wins over any `permit`. |

```
 Lead's phone ──┐                        ┌── Families' phones (read every 3 s)
                │ PATCH /api/stops/:id   │
                ▼                        │
   ┌──────────────────────────────────────┴───┐
   │  Hark API (Node)                          │
   │  principal  Hark::Phone   (random id)     │──► cedar.isAuthorized(...)
   │  action     MoveRound | Reply             │       │  policies/hark.cedar
   │  resource   Hark::Stop  (round, claimedBy,│       ▼
   │             state)                        │    ALLOW / DENY, with the
   └───────────────────────────────────────────┘    policy that decided it
```

Every decision is logged with the policy that made it:

```
cedar ALLOW Reply     phone 99b752 on "Kumar family"  (family-answers-for-own-home)
cedar DENY  Reply     phone d9c6d6 on "Kumar family"  (no permit matched)
cedar ALLOW MoveRound phone 10e8aa on "Joseph family"  (lead-moves-the-round)
```

Cedar runs inside the Node process through the official `@cedar-policy/cedar-wasm` package, so Hark needs no AWS account to run. Moving the same policies into Amazon Verified Permissions is the path to a hosted version.

## Run it yourself

You need Node 20+.

```bash
npm install
npm run api     # terminal 1: Hark API on :8787 (rounds saved to data/hark.json)
npm run dev     # terminal 2: the app on :5173, also reachable from phones on the same Wi-Fi
npm test        # ETA unit tests
```

## Project layout

```
policies/hark.cedar   who may do what, in Cedar
server/index.mjs      API, storage, and the Cedar check on every write
src/eta.ts            pace and ETA logic, no dependencies
src/data.ts           API client, phone id, lead key, polling hooks
src/pages/Create.tsx  plan a round
src/pages/Ready.tsx   links to share, WhatsApp share
src/pages/Lead.tsx    choir lead's console
src/pages/Family.tsx  what families see
src/Star.tsx          the paper star and the garland, in SVG
```

## Design notes

The landing page follows an editorial system: white paper, black ink, very large uppercase Asul, Cabin for text and a handwritten accent. In place of photographs, every image is a generative "gooey grid" composition (random shapes in a grid, melted together by an SVG blur and alpha filter), adapted from an MIT-licensed template by instalanding.ai. Its palette is re-cut from a carol night: the red kite paper of the hanging star, the star's gold bulb, sodium-lamp amber, night navy and pine. App screens, such as the lead's console and the family's status, sit on the same goo mats.

Each home on a round is drawn as the paper Christmas star that families in South India hang outside the door in December: outlined while the choir is on its way, lit gold while it is singing there, red once it has been. The phone screens are built for one thumb in a dark lane: square, high contrast, large targets, and the only animation a star lighting up when the choir arrives. Reduced motion is respected throughout.

## Honest limits and what comes next

- **Runs on one machine for now.** Phones on the same Wi-Fi can use it. A hosted version would run the API on AWS Lambda, keep rounds in Amazon DynamoDB and move these same policies into Amazon Verified Permissions.
- **Polling, not push.** Pages re-read the round every 3 seconds. Fine for a choir.
- **A phone id is not a person.** Clearing the browser loses the claim on a home, and the lead key is only as private as the chat it is sent in. Good enough for a church choir, not for anything sensitive.
- **Order is fixed.** The lead can skip and restore homes, but not reorder them mid-round.

## Built with

React 19, Vite 6, TypeScript, Node, Cedar (`@cedar-policy/cedar-wasm`).

AI tools used, as the Winter Hacks rules ask: Claude (Anthropic) helped write code and copy. The idea, the problem and every product decision come from my own choir nights.

## License

MIT
