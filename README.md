<p align="center">
  <img src="public/star.svg" width="72" alt="" />
</p>

<h1 align="center">Hark</h1>

<p align="center"><strong>Know when the carols reach your door.</strong><br/>
A live tracker for Christmas carol rounds, with rounds stored in Amazon DynamoDB.</p>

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

## Where AWS fits

```
 Choir lead's phone                         Families' phones
 ┌──────────────────┐                       ┌──────────────────┐
 │ "We have arrived"│                       │ "2 homes before  │
 │ "Done here"      │                       │  yours, ~35 min" │
 └────────┬─────────┘                       └────────▲─────────┘
          │ PATCH /api/stops/:id                     │ GET every 3 s
          ▼                                          │
 ┌───────────────────────────────────────────────────┴──────────┐
 │        Hark API  (Node, AWS SDK for JavaScript v3)           │
 └───────────────────────────────┬──────────────────────────────┘
                                 ▼
          Amazon DynamoDB (run locally in LocalStack)
          hark-nights   key: id
          hark-stops    key: nightId + position  (one Query = whole round)
```

- **Amazon DynamoDB** holds every round and every home. The `hark-stops` table is keyed by round and visiting order, so the whole round comes back from a single `Query`, already sorted. Arrival and departure times are written on the lead's taps and feed the ETA.
- **AWS SDK for JavaScript v3** (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`) is the only way the server talks to storage. The tables are created on first start.
- **LocalStack** runs DynamoDB on my own machine, so Hark needs no AWS account. Pointing `DYNAMO_ENDPOINT` at real DynamoDB is the only change needed to move it to the cloud.

## Run it yourself

You need Node 20+ and Docker.

```bash
npm install
npm run aws     # terminal 1: LocalStack (DynamoDB) on :4566
npm run api     # terminal 2: Hark API on :8787, creates the tables
npm run dev     # terminal 3: the app on :5173, also open on phones on the same Wi-Fi
npm test        # ETA unit tests
```

See what is in DynamoDB while the lead taps (needs the AWS CLI):

```bash
npm run tables
```

## Project layout

```
server/index.mjs      API and DynamoDB access
src/eta.ts            pace and ETA logic, no dependencies
src/data.ts           API client and polling hooks
src/pages/Create.tsx  plan a round
src/pages/Ready.tsx   links to share, WhatsApp share
src/pages/Lead.tsx    choir lead's console
src/pages/Family.tsx  what families see
src/Star.tsx          the paper star and the garland, in SVG
```

## Design notes

The look comes from a carol night on an Indian street, not from a template. Tar black road, the bone white of a photocopied carol sheet, the red kite paper of the hanging star, and the gold of the bulb inside it, used only for the home being sung to now. Type is Rozha One and Hind, both by the Indian Type Foundry, both with Devanagari, so Hindi and Telugu choirs can enter family names in their own script. The interface is built for one thumb on a phone in a dark lane: square, high contrast, large targets, no animation except a star lighting up when the choir arrives, and reduced motion is respected.

## Honest limits and what comes next

- **Runs on one machine for now.** Phones on the same Wi-Fi can use it. Going public means deploying the API to AWS Lambda behind API Gateway and switching the endpoint to real DynamoDB.
- **Polling, not push.** Pages re-read the round every 3 seconds. Fine for a choir; AppSync subscriptions would be the step up.
- **No sign-in yet.** Anyone with the lead link can move the round along. Next: Amazon Cognito for choir leads, while families still need no account.
- **Order is fixed.** The lead can skip and restore homes, but not reorder them mid-round.

## Built with

React 19, Vite 6, TypeScript, Node, AWS SDK for JavaScript v3, Amazon DynamoDB, LocalStack.

AI tools used, as the Winter Hacks rules ask: Claude (Anthropic) helped write code and copy. The idea, the problem and every product decision come from my own choir nights.

## License

MIT
