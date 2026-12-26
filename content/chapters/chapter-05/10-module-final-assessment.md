# Module 10: Chapter 5 — Final Assessment

## 🎯 Purpose
This is a comprehensive scenario-based exam covering ALL of Chapter 5: backward and forward compatibility, language-specific and textual formats, Protocol Buffers, Avro, the merits of schemas, and dataflow through databases, services, workflows and message brokers. There are no hints here, just realistic situations requiring your judgment. Each scenario tests several concepts at once.

---

## 📋 Assessment Structure

- **6 scenarios**, increasing in complexity
- **Estimated time:** 30-45 minutes
- **Grading:** Each scenario has a rubric for LLM evaluation
- **Passing criteria:** Demonstrate understanding of trade-offs (not just "right answers")

---

## Scenario 1: The Pickled Sessions
**Difficulty: ⭐⭐**

```
QUESTION:
A Django application stores user sessions as Python pickle blobs in a
shared Redis instance. The company now wants a new Node.js service to
read those sessions, and a penetration test showed that someone who can
write to Redis could run code on the Django servers.

1. Name the problems with this design, using the book's list of issues
   with language-specific formats.
2. Propose a replacement encoding for the sessions, and explain one
   pitfall to watch for if sessions contain 64-bit user IDs and the
   Node.js service reads them.
3. During the migration, old Django servers (reading pickle) and new
   ones (reading the new format) run side by side. What compatibility
   problem does that create, and how would you handle it?
```

```
CORRECT_ANSWER:
1. Language lock-in: pickle is Python-specific, so Node.js can't easily
   read it. Security: decoding pickle can instantiate arbitrary classes,
   which lets an attacker who can write to Redis execute arbitrary code.
   Versioning and efficiency are afterthoughts too. Language-specific
   formats are only for very transient purposes.

2. JSON (or a schema-based format like Protocol Buffers). Pitfall: JSON
   doesn't distinguish integers from floats, and JavaScript parses
   numbers as doubles, which can't exactly represent integers above
   2^53, so encode 64-bit IDs as strings (or use Protocol Buffers'
   int64 with a proper library).

3. Old servers can't read sessions written in the new format (forward
   compatibility problem), and new servers must read existing pickle
   sessions (backward compatibility). Options: make new servers read both
   formats but keep writing pickle until all servers are upgraded, then
   switch writing to the new format; or have new code write both
   encodings during the transition. Sessions are short-lived, so old
   pickle data disappears soon after.

GRADING_RUBRIC:
- Must name language lock-in and remote code execution
- Must propose a cross-language format and flag the 2^53 issue with a fix
- Must describe a two-phase rollout (read both, then switch writes)
  addressing both compatibility directions
- Bonus: noting sessions expire, so old data ages out
```

---

## Scenario 2: Choosing an Encoding for a Data Lake
**Difficulty: ⭐⭐⭐**

```
QUESTION:
Your company streams 300,000 events per second from 40 microservices into
Kafka, and from there into a data lake on object storage. Today all
events are JSON. Problems: storage costs, events with misspelled field
names that silently break analytics jobs, and services breaking each
other when they change event formats.

1. Compare JSON, MessagePack, Protocol Buffers and Avro for this use
   case, using encoded size and how each handles schemas.
2. Pick one format for the Kafka events and justify it, including how
   readers will know which schema wrote each message.
3. For the data lake files written once a day, what encoding would you
   use, and why might the answer differ from the Kafka events?
4. What process would stop teams from deploying incompatible schema
   changes?
```

```
CORRECT_ANSWER:
1. JSON: human-readable, no required schema, but includes field names in
   every record and is vague about numbers (81 bytes for the book's
   example). MessagePack: binary but still includes field names (66
   bytes), small saving, no schema. Protocol Buffers: schema with field
   tags, compact (33 bytes), clear evolution rules (new tags, never
   reuse). Avro: schema without tags, most compact (32 bytes), reader
   needs the writer's schema, resolution by field name.

2. Either Protocol Buffers or Avro is defensible. For example Avro with
   Confluent Schema Registry: each message starts with a schema version
   number, the reader fetches the writer's schema from the registry and
   resolves it against its reader's schema. Protocol Buffers with a
   registry works similarly via tags. Schemas also stop misspelled
   fields, since producers must encode against a defined schema.

3. Write each daily file once with the latest schema: Avro object
   container files (schema stored once at the start of the file), or an
   analytics-friendly column-oriented format such as Parquet, since the
   data lake is queried analytically. Archival dumps are immutable and
   written in one go, which suits these formats.

4. A schema registry that stores all schema versions and checks backward
   and forward compatibility of each new version before deployment (e.g.,
   in CI). Rules: only add/remove fields with defaults (Avro) or with new
   tags that are never reused (Protocol Buffers).

GRADING_RUBRIC:
- Must compare the four formats on size and schema handling (field names
  vs tags vs writer's schema)
- Must pick a schema-based format and explain how readers get the
  writer's schema (version number + registry)
- Must suggest Avro container files or Parquet for daily immutable files
- Must propose registry-based compatibility checks before deploy
- Penalty: claiming MessagePack solves the schema problems
```

---

## Scenario 3: The Protobuf Migration Gone Wrong
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A team uses Protocol Buffers for messages between services. Over one
release, a developer made these changes to the Order message:

- Renamed `customer_name = 3` to `buyer_name = 3`
- Deleted `coupon_code = 5`, and gave tag 5 to a new field
  `string loyalty_tier = 5`
- Changed `int32 quantity = 2` to `int64 quantity = 2`

After the deploy, some old orders show loyalty tiers like "SPRING10",
and a few huge bulk orders show wrong quantities on services that
weren't upgraded yet.

1. For each change, say whether it's safe and explain the symptoms.
2. What should the developer have done for the coupon_code change?
3. How would a schema registry or compatibility check have helped?
```

```
CORRECT_ANSWER:
1. Rename: safe. Encoded data only contains tags, never names.
   Tag reuse: unsafe. Old messages still carry coupon codes under tag 5,
   and new code now interprets tag 5 as loyalty_tier, so old orders show
   "SPRING10" as a loyalty tier.
   int32 → int64: risky. New code reads old 32-bit values fine, but old
   services that weren't upgraded hold the value in a 32-bit variable,
   so 64-bit quantities that don't fit are truncated, giving wrong
   quantities for huge orders.

2. Remove coupon_code, mark tag 5 as reserved so it can never be reused,
   and give loyalty_tier a new, never-used tag number.

3. A database of schema versions lets you check forward and backward
   compatibility of each change before deploying; it would have flagged
   reusing a previously used tag and the type change that can truncate
   values for old readers.

GRADING_RUBRIC:
- Must mark rename safe, tag reuse unsafe, int widening risky, each with
  the right symptom
- Must recommend reserving the old tag and using a new tag
- Must explain pre-deploy compatibility checks
```

---

## Scenario 4: The Payments Platform
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
A fintech company is redesigning its payment flow. A payment involves:
a fraud check service, a card gateway (third party), a ledger service,
and a notification service (email/SMS). Today, an API service calls all
four synchronously through a generated RPC client. Incidents: double
charges after timeouts, payments stuck half-done after crashes, and
outages when the notification provider is slow.

1. Explain the root cause of the double charges using the book's
   critique of RPC, and how to fix it at the protocol level.
2. Explain how a durable execution framework could fix the half-done
   payments, and the three pitfalls the team must watch for.
3. Should notifications stay a synchronous call? Propose an alternative
   and explain which advantages it brings.
4. The fraud service runs 30 instances that autoscale constantly behind
   a DNS name, and clients sometimes hit dead instances. What would you
   change?
```

```
CORRECT_ANSWER:
1. RPC's location transparency hides that a network request can time
   out without a result: the client doesn't know whether the charge went
   through. If the request succeeded and only the response was lost, a
   retry charges again. Fix: idempotence, with a unique request ID
   (idempotency key) per payment so the gateway and ledger deduplicate
   retries.

2. A framework like Temporal or Restate models the payment as a workflow
   and logs every RPC and state change durably. After a crash it
   re-executes, skipping completed calls and returning their logged
   results, giving exactly-once semantics for the workflow. Pitfalls:
   external APIs (the card gateway) must still be idempotent, so pass
   unique IDs; code changes are brittle because replays expect the same
   calls in the same order, so deploy new versions separately; and
   workflow code must be deterministic (no raw random numbers or system
   clocks; use the framework's deterministic functions).

3. No. Publish a PaymentCompleted event to a message broker topic that
   the notification service consumes. Advantages: buffering when the
   provider is slow or down, redelivery after crashes, decoupling (the
   payment flow doesn't wait), fan-out to other consumers (analytics,
   loyalty), and no service discovery needed by the sender.

4. DNS propagates changes slowly and is cached, so clients see stale IPs.
   Use a service discovery system (etcd/ZooKeeper registry with
   heartbeats) or a service mesh (e.g., Istio or Linkerd on Kubernetes)
   so clients only get live endpoints.

GRADING_RUBRIC:
- Must explain timeout uncertainty plus retries, and propose idempotency
  keys
- Must describe logging and replay, and all three pitfalls
- Must move notifications to a broker with its advantages
- Must replace DNS with discovery or a mesh, explaining why
- Penalty: claiming durable execution removes the need for idempotent
  external APIs
```

---

## Scenario 5: The Public API and the Mobile App
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
You run a food-delivery platform. The same REST/JSON API serves your
mobile app (10% of users are on versions over a year old) and 1,200
restaurant partners' point-of-sale systems that you don't control. The
orders data lives in a document database where records are read, updated
and written back by several services.

Product requires these changes:
a) Add `allergens` (a list) to the menu item response
b) Replace `delivery_address` (a free-text string) with a structured
   `address` object
c) Add a `tip_cents` field to orders, written by the new checkout
   service, while older services still update orders during the rollout

1. For each change, say which compatibility directions are at stake and
   how to make the change safely.
2. Which API versioning strategies does the book mention, and which
   would you use for the partners?
3. What does "data outlives code" mean for change (b) in the orders
   database?
```

```
CORRECT_ANSWER:
1. a) Adding a field to responses is usually compatible: old clients
      ignore it (forward compatibility on responses). Make sure old app
      versions ignore unknown fields.
   b) Breaking for clients that read delivery_address. Keep returning
      delivery_address (old clients need it) and add address alongside,
      or put the new shape in a new API version; accept both on requests
      during the transition (backward compatibility on requests).
   c) Database dataflow: old services read orders written by new code
      (forward compatibility) and may write them back. They must preserve
      unknown fields, or tip_cents will be lost on read-modify-write (the
      Figure 5-1 problem). New code reading old orders treats missing
      tip_cents as a default (backward compatibility).

2. Version number in the URL, in the HTTP Accept header, or a per-client
   version stored on the server keyed by API key and changed through an
   admin interface. For partners you can't force to upgrade, run versions
   side by side, e.g., /v1 and /v2, keeping v1 for a long time, possibly
   indefinitely.

3. Old orders keep their free-text delivery_address in their original
   encoding until explicitly rewritten; deploying new code doesn't change
   them. Turning a string into a structured object is a complex change
   that defaults can't cover, so new code must handle both shapes, or the
   data must be migrated (rewritten), often at the application level.

GRADING_RUBRIC:
- Must handle (a) as compatible, (b) with side-by-side fields or a new
  version, (c) with preserving unknown fields and defaults
- Must list the versioning approaches and choose long-lived side-by-side
  versions for partners
- Must explain that old data stays in the old encoding and needs
  handling or migration
- Penalty: assuming all clients can be upgraded
```

---

## Scenario 6: Architecture Review
**Difficulty: ⭐⭐⭐⭐⭐**

```
QUESTION:
You're reviewing the architecture of a ride-sharing company:

- Mobile apps talk to backend services through REST/JSON
- 70 internal services call each other with gRPC
- Trip events (location pings, status changes) flow through Kafka to
  pricing, ETA, fraud and analytics consumers
- A nightly job exports the trips database to the data lake
- A long-running "driver payout" process runs weekly across banking,
  tax and ledger services

The CTO asks: "For each of these dataflows, who encodes, who decodes,
what compatibility do we need, and what's the main risk to watch?"

Answer for each of the five dataflows, then give two cross-cutting
recommendations.
```

```
CORRECT_ANSWER:
1. Mobile ↔ REST/JSON: the app encodes requests and decodes responses;
   the server the reverse. Servers update first, but old app versions
   linger for a long time, so: backward compatibility on requests,
   forward on responses, maintained for a long time. Risks: JSON number
   precision (2^53) and removing or renaming fields; add optional fields
   only, version the API when breaking.

2. Internal gRPC: compatibility inherited from Protocol Buffers rules;
   assume servers deploy before clients, but with independent team
   releases, versions coexist. Risks: changing or reusing tags, unsafe
   type changes; plus RPC's network realities (timeouts, retries needing
   idempotence, variable latency). Service discovery or a mesh for
   dynamic instances.

3. Kafka trip events: producers encode, many consumers decode,
   asynchronously and independently upgraded, so both directions are
   needed. Use a schema registry with Avro or Protocol Buffers to check
   compatibility; consumers that republish must preserve unknown fields;
   retention settings matter if events must be kept long term.

4. Nightly export: the export encodes, analytics jobs decode, possibly
   years later. Encode with the latest schema; Avro container files (with
   schemas generated from the database schema each night, matched by
   field name) or Parquet for analytics. Data outlives code: the
   database itself holds rows in many historical encodings.

5. Driver payout workflow: a long-running, multi-service process; use
   durable execution (Temporal/Restate) to log calls and replay after
   failures for exactly-once semantics. Risks: external banking APIs must
   be idempotent (unique IDs), workflow code must be deterministic, and
   changes must be deployed as new versions because in-flight weekly
   workflows replay the old code.

Cross-cutting: (1) a schema registry / database of schemas with
compatibility checks in CI for every encoding (OpenAPI, protobuf, Avro,
AsyncAPI), with the rule to only make compatible changes and to preserve
unknown fields; (2) keep the number of concurrent encoding formats
small, and design every remote interaction for network realities
(idempotency keys, timeouts, retries) instead of assuming location
transparency.

GRADING_RUBRIC:
- Must cover all five dataflows with encoder/decoder, required
  compatibility and a main risk
- Must use the right tools per flow: versioning for REST, tag rules for
  gRPC, schema registry for Kafka, latest schema/Avro/Parquet for
  exports, durable execution with its pitfalls for payouts
- Must give two sensible cross-cutting recommendations grounded in the
  book
- Key insight: compatibility is always a relationship between the
  process that encodes and the one that decodes, and each dataflow
  shapes which direction matters
- Penalty: treating all dataflows the same way
```

---

## 🏆 Chapter 5 Complete!

If you've worked through all 10 modules, you now understand:

- ✅ Why old and new code coexist, and backward vs forward compatibility
- ✅ The dangers of language-specific serialization
- ✅ The pitfalls of JSON, XML and CSV, and what JSON Schema offers
- ✅ How Protocol Buffers encodes data with field tags, and safe schema changes
- ✅ Avro's writer's and reader's schemas and its evolution rules
- ✅ The merits of schemas, and why data outlives code
- ✅ Why RPC's location transparency is flawed, and what REST does differently
- ✅ Load balancers, service discovery, service meshes and API versioning
- ✅ Durable execution and its pitfalls
- ✅ Message brokers, queues vs topics, and distributed actors

**The meta-lesson of Chapter 5:** Every time data crosses a process boundary, someone encodes it and someone else decodes it, often running a different version of the code. Choosing an encoding is really choosing how your system will be able to change. With schemas, compatible changes and a healthy distrust of the network, rolling upgrades and frequent deployments are quite achievable.

---

## 📝 Self-Reflection

Before moving to Chapter 6, ask yourself:

1. Which encodings does my current project use, and which compatibility direction would break first?
2. Does any of my code decode records into objects that silently drop unknown fields?
3. Where do I call remote services as if they were local functions, without idempotency or timeouts?
4. Which multi-step process in a system I know would benefit from durable execution or a message broker?

---

→ Return to [Chapter Overview](./00-chapter-overview.md)
