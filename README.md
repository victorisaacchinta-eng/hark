<p align="center">
  <img src="public/star.svg" width="72" alt="" />
</p>

<h1 align="center">Hark</h1>

<p align="center"><strong>Know when the carols reach your door.</strong><br/>
A live tracker for Christmas carol rounds, built on AWS Amplify, AWS AppSync and Amazon DynamoDB.</p>

<p align="center">Winter Hacks 2026 · WeMakeDevs × AWS Builder Center</p>

---

## The problem

Every December, church choirs across India go caroling. The choir walks from home to home through the evening, often until past midnight, singing at each house on a list of 20 to 40 families.

Two things go wrong on every one of those nights.

**Families wait blind.** The list is shared in a WhatsApp group, but nobody knows where the choir is. A family that is twelfth on the list keeps the gate open, the snacks out and the grandparents awake from 7 pm, with no idea whether the choir is one home away or two hours away. The only option is to keep calling the choir lead, who is busy singing.

**The choir walks to locked gates.** Plans change during the evening. A family steps out, an elderly member falls asleep, someone travels. The choir finds out only when it reaches a dark house, and the round loses ten minutes it never gets back.

I sing in church choirs in Hyderabad and have been on both sides of this: waiting at home with no idea when the choir would come, and standing outside a locked gate at 11 pm.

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
          │ GraphQL mutation                         │ GraphQL subscription
          ▼                                          │ (WebSocket, pushed)
 ┌───────────────────────────────────────────────────┴──────────┐
 │                AWS AppSync  (GraphQL API, API key auth)      │
 └───────────────────────────────┬──────────────────────────────┘
                                 ▼
             Amazon DynamoDB: Night table, Stop table
             (Stop has a GSI on nightId + position)

 Frontend: React + Vite, built and hosted by AWS Amplify Hosting
 Backend: defined in TypeScript with Amplify Gen 2 (amplify/), deployed by the
          same Amplify pipeline through AWS CloudFormation
```

- **AWS Amplify Gen 2** defines the whole backend in TypeScript ([`amplify/data/resource.ts`](amplify/data/resource.ts)): two models, `Night` and `Stop`, with a secondary index for "all homes on this round, in order".
- **AWS AppSync** serves the GraphQL API. Its real-time subscriptions are what make Hark work: when the lead taps *Done here*, every family's page updates within a couple of seconds without refreshing, on a phone held at a gate in the cold.
- **Amazon DynamoDB** stores rounds and homes. Pay per request, so a choir that uses Hark for three nights a year costs effectively nothing.
- **AWS Amplify Hosting** builds the backend and the frontend from this repository on every push ([`amplify.yml`](amplify.yml)) and serves the site over HTTPS on a CDN.

## Run it yourself

You need Node 20+ and an AWS account.

```bash
npm install
npx ampx sandbox          # deploys a personal backend and writes amplify_outputs.json
npm run dev               # http://localhost:5173
npm test                  # ETA unit tests
```

To deploy: connect this repository in the AWS Amplify console. The included `amplify.yml` deploys the backend with `ampx pipeline-deploy` and then builds the site.

To look at the screens with no AWS account at all, run the same app against an in-memory mock:

```bash
npx vite --config dev/vite.mock.config.ts
# open /#/lead/demo and /#/n/demo for a round already in progress
```

## Project layout

```
amplify/              Amplify Gen 2 backend (data schema, backend entry)
src/eta.ts            pace and ETA logic, no dependencies
src/data.ts           Amplify Data client and live hooks (observeQuery)
src/pages/Create.tsx  plan a round
src/pages/Ready.tsx   links to share, WhatsApp share
src/pages/Lead.tsx    choir lead's console
src/pages/Family.tsx  what families see
src/Star.tsx          the paper star and the garland, in SVG
dev/                  offline mock of the data layer, for development only
```

## Design notes

The look comes from a carol night on an Indian street, not from a template. Tar black road, the bone white of a photocopied carol sheet, the red kite paper of the hanging star, and the gold of the bulb inside it, used only for the home being sung to now. Type is Rozha One and Hind, both by the Indian Type Foundry, both with Devanagari, so Hindi and Telugu choirs can enter family names in their own script. The interface is built for one thumb on a phone in a dark lane: square, high contrast, large targets, no animation except a star lighting up when the choir arrives, and reduced motion is respected.

## Honest limits and what comes next

- **No sign-in yet.** Anyone with the lead link can move the round along. That is fine for one choir's WhatsApp group; the next step is Amazon Cognito sign-in for choir leads, with families still needing no account.
- **Order is fixed.** The lead can skip and restore homes, but not reorder them mid-round. Next: let the lead move a ready family up the queue.
- **No map.** Families see homes ahead and time, not a dot on a map. Amazon Location Service could add a route, but a live map of a youth choir's position is also a privacy question, so it would be opt in.

## Built with

React 19, Vite 6, TypeScript, AWS Amplify Gen 2, AWS AppSync, Amazon DynamoDB, AWS Amplify Hosting.

AI tools used, as the Winter Hacks rules ask: Claude (Anthropic) helped write code and copy. The idea, the problem and every product decision come from my own choir nights.

## License

MIT
