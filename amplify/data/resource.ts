import { type ClientSchema, a, defineData } from "@aws-amplify/backend";

/**
 * Hark data model.
 *
 * A Night is one carol round (one evening, one choir, one ordered list of homes).
 * A Stop is one home on that round. The choir lead moves stops through
 * waiting -> singing -> sung (or skipped). Families answer with a reply
 * (ready / skip) from their own phone. AppSync pushes every change to every
 * open page over a WebSocket subscription, so nobody has to refresh.
 */
const schema = a.schema({
  StopState: a.enum(["waiting", "singing", "sung", "skipped"]),
  Reply: a.enum(["none", "ready", "skip"]),

  Night: a
    .model({
      title: a.string().required(),
      church: a.string(),
      startsAt: a.datetime(),
      minutesPerHome: a.integer().default(15),
      stops: a.hasMany("Stop", "nightId"),
    })
    .authorization((allow) => [allow.publicApiKey()]),

  Stop: a
    .model({
      nightId: a.id().required(),
      night: a.belongsTo("Night", "nightId"),
      position: a.integer().required(),
      family: a.string().required(),
      area: a.string(),
      state: a.ref("StopState"),
      reply: a.ref("Reply"),
      arrivedAt: a.datetime(),
      leftAt: a.datetime(),
    })
    .secondaryIndexes((index) => [index("nightId").sortKeys(["position"]).queryField("stopsByNight")])
    .authorization((allow) => [allow.publicApiKey()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "apiKey",
    apiKeyAuthorizationMode: { expiresInDays: 30 },
  },
});
