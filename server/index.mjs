// Hark API. A small Node server that keeps carol rounds in Amazon DynamoDB.
// Locally it talks to DynamoDB running inside LocalStack (no AWS account needed);
// point DYNAMO_ENDPOINT somewhere else to use real DynamoDB.

import http from "node:http";
import { randomUUID } from "node:crypto";
import { DynamoDBClient, CreateTableCommand, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

const PORT = Number(process.env.PORT ?? 8787);
const ENDPOINT = process.env.DYNAMO_ENDPOINT ?? "http://localhost:4566";
const NIGHTS = "hark-nights";
const STOPS = "hark-stops";

const db = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    endpoint: ENDPOINT,
    region: process.env.AWS_REGION ?? "ap-south-1",
    credentials: { accessKeyId: "test", secretAccessKey: "test" },
  }),
  { marshallOptions: { removeUndefinedValues: true } },
);

async function ensureTable(name, key) {
  try {
    await db.send(new DescribeTableCommand({ TableName: name }));
  } catch {
    await db.send(
      new CreateTableCommand({
        TableName: name,
        BillingMode: "PAY_PER_REQUEST",
        AttributeDefinitions: key.map(([n, t]) => ({ AttributeName: n, AttributeType: t })),
        KeySchema: key.map(([n], i) => ({ AttributeName: n, KeyType: i === 0 ? "HASH" : "RANGE" })),
      }),
    );
    console.log(`created DynamoDB table ${name}`);
  }
}

// One round = one Night item. Its homes live in the Stops table under the
// round's id, sorted by visiting order, so one Query returns the whole round.
await ensureTable(NIGHTS, [["id", "S"]]);
await ensureTable(STOPS, [["nightId", "S"], ["position", "N"]]);

const STATES = new Set(["waiting", "singing", "sung", "skipped"]);
const REPLIES = new Set(["none", "ready", "skip"]);
const clip = (s, n = 80) => (typeof s === "string" ? s.trim().slice(0, n) : "");

async function getStops(nightId) {
  const out = await db.send(
    new QueryCommand({
      TableName: STOPS,
      KeyConditionExpression: "nightId = :n",
      ExpressionAttributeValues: { ":n": nightId },
    }),
  );
  return (out.Items ?? []).map((s) => ({ ...s, id: `${s.nightId}.${s.position}` }));
}

async function createNight(body) {
  const homes = Array.isArray(body.homes) ? body.homes.slice(0, 200) : [];
  if (!clip(body.title) || homes.length === 0) return [400, { error: "A round needs a name and at least one home." }];
  const id = randomUUID().slice(0, 8);
  await db.send(
    new PutCommand({
      TableName: NIGHTS,
      Item: {
        id,
        title: clip(body.title),
        church: clip(body.church) || null,
        startsAt: typeof body.startsAt === "string" ? body.startsAt : null,
        minutesPerHome: Math.max(3, Math.min(90, Number(body.minutesPerHome) || 15)),
        createdAt: new Date().toISOString(),
      },
    }),
  );
  await Promise.all(
    homes.map((h, i) =>
      db.send(
        new PutCommand({
          TableName: STOPS,
          Item: { nightId: id, position: i + 1, family: clip(h.family) || `Home ${i + 1}`, area: clip(h.area) || null, state: "waiting", reply: "none" },
        }),
      ),
    ),
  );
  return [201, { id }];
}

async function updateStop(stopId, body) {
  const [nightId, pos] = stopId.split(".");
  const sets = [];
  const values = {};
  const names = {};
  if (STATES.has(body.state)) {
    sets.push("#s = :s");
    names["#s"] = "state";
    values[":s"] = body.state;
    if (body.state === "singing") (sets.push("arrivedAt = :a"), (values[":a"] = new Date().toISOString()));
    if (body.state === "sung") (sets.push("leftAt = :l"), (values[":l"] = new Date().toISOString()));
  }
  if (REPLIES.has(body.reply)) (sets.push("reply = :r"), (values[":r"] = body.reply));
  if (!nightId || !Number(pos) || sets.length === 0) return [400, { error: "Nothing to update." }];
  const out = await db.send(
    new UpdateCommand({
      TableName: STOPS,
      Key: { nightId, position: Number(pos) },
      UpdateExpression: `SET ${sets.join(", ")}`,
      ExpressionAttributeValues: values,
      ExpressionAttributeNames: Object.keys(names).length ? names : undefined,
      ConditionExpression: "attribute_exists(nightId)",
      ReturnValues: "ALL_NEW",
    }),
  );
  return [200, { ...out.Attributes, id: stopId }];
}

async function route(req, body) {
  const parts = new URL(req.url, "http://x").pathname.split("/").filter(Boolean); // api, nights, :id, stops
  if (parts[0] !== "api") return [404, { error: "Not found" }];
  if (req.method === "POST" && parts[1] === "nights" && parts.length === 2) return createNight(body);
  if (req.method === "GET" && parts[1] === "nights" && parts[2]) {
    const night = (await db.send(new GetCommand({ TableName: NIGHTS, Key: { id: parts[2] } }))).Item;
    if (!night) return [404, { error: "Round not found" }];
    if (parts[3] === "stops") return [200, await getStops(parts[2])];
    return [200, night];
  }
  if (req.method === "PATCH" && parts[1] === "stops" && parts[2]) return updateStop(parts[2], body);
  return [404, { error: "Not found" }];
}

http
  .createServer(async (req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", async () => {
      let status = 500;
      let payload = { error: "Server error" };
      try {
        [status, payload] = await route(req, raw ? JSON.parse(raw) : {});
      } catch (e) {
        if (e?.name === "ConditionalCheckFailedException") [status, payload] = [404, { error: "Home not found" }];
        else console.error(e);
      }
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(payload));
    });
  })
  .listen(PORT, () => console.log(`Hark API on http://localhost:${PORT}, DynamoDB at ${ENDPOINT}`));
