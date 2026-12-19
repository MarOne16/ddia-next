# Module 10: Chapter 3 — Final Assessment

## 🎯 Purpose
This is a comprehensive scenario-based exam covering ALL the data models and query languages from Chapter 3: relational, document, graph, event sourcing and DataFrames. There are no hints here, just realistic situations requiring your judgment. Each scenario tests several concepts at once.

---

## 📋 Assessment Structure

- **6 scenarios**, increasing in complexity
- **Estimated time:** 30-45 minutes
- **Grading:** Each scenario has a rubric for LLM evaluation
- **Passing criteria:** Demonstrate understanding of trade-offs (not just "right answers")

---

## Scenario 1: The Recipe Site
**Difficulty: ⭐⭐**

```
QUESTION:
You're building a recipe website. Each recipe has a title, an author, a
list of 5–20 ingredients (with quantities), a list of 3–15 ordered
steps, a few photos, and user reviews (popular recipes get 10,000+
reviews). Authors can rename themselves at any time, and their display
name appears on every recipe page.

1. Document or relational for recipes? Which parts would you embed in
   the recipe document and which would you keep separate? Why?
2. Should each recipe store the author's display name or the author's
   ID? Explain the trade-off.
3. Users can drag steps to reorder them while editing. How does your
   choice of model affect this?
```

```
CORRECT_ANSWER:
1. A document model (or a relational DB with JSON columns) fits the
   recipe core: ingredients, steps and photos form a one-to-few tree that
   is loaded all at once to render the page (good locality, no
   shredding into many tables). Reviews must be separate: a popular
   recipe can have 10,000+ reviews, too many to embed (the document
   would be unwieldy and rewritten on every review).

2. Store the author ID (normalized). Display names change, and copying
   them into every recipe would require updating all copies (more code,
   more writes, risk of inconsistency). The cost is a lookup/join (or
   hydrating the ID) when rendering, which is cheap. Denormalizing the
   name could make sense only if renames were rare and read cost
   mattered a lot, with a process to update copies.

3. Ordered, user-reorderable lists fit the document model well: store
   the steps in a JSON array whose order is the display order. In a
   relational table you'd need tricks: an integer sort column
   (renumbering on insert), a linked list of IDs, or fractional
   indexing.

GRADING_RUBRIC:
- Must embed one-to-few, always-loaded data and keep reviews separate,
  citing the size argument
- Must choose author ID with the normalization trade-off
- Must explain reordering: JSON array vs relational tricks
- Penalty: embedding all reviews in the recipe document
```

---

## Scenario 2: The Retail Analytics Rebuild
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A fashion retailer with 300 stores and an online shop wants a data
warehouse. Analysts ask questions like "What was the margin on
women's outerwear sold online vs in large stores during Black Friday
week, by brand?"

Operational data lives in a normalized PostgreSQL schema with 60 tables.

1. Design a star schema: the fact table (what is one row? which
   attribute columns?) and at least five dimension tables.
2. The current product dimension is split into product → brand →
   supplier → category → department. What is this called, and would you
   keep it?
3. A senior analyst proposes "one big table" instead. What is it, and
   what's the trade-off?
4. Why is all this denormalization acceptable in the warehouse but
   risky in the operational database?
```

```
CORRECT_ANSWER:
1. Fact table fact_sales: one row per product sold in a transaction (a
   multi-item basket becomes several rows sharing the same customer,
   channel/store and timestamp). Attributes: quantity, sale price,
   discount, cost (for margin). Foreign keys to dimensions: dim_date
   (with holiday/Black Friday week flags), dim_product (SKU, brand,
   category such as women's outerwear, size, color), dim_store (size,
   region, opening date) or dim_channel (online/store), dim_customer,
   dim_promotion.

2. A snowflake schema: dimensions broken into subdimensions. Star
   schemas are often preferred because they're simpler for analysts, so
   flatten brand, supplier, category and department into wide columns of
   dim_product (unless there's a strong reason to keep them separate).

3. One big table (OBT): dimension information folded into the fact
   table as denormalized columns, essentially precomputing the joins. It
   needs more storage but sometimes enables faster queries.

4. Warehouse data is typically a log of historical events that won't
   change (except for occasional corrections), and updates happen in
   bulk, so the consistency and write-overhead problems of
   denormalization aren't pressing. In OLTP, data changes constantly and
   every redundant copy must be kept consistent.

GRADING_RUBRIC:
- Must define the fact table grain (one product per transaction) with
  attribute columns and foreign keys
- Must list at least five sensible dimensions, including a date
  dimension with holiday information
- Must identify the snowflake and favor a star for simplicity
- Must explain OBT and its storage/speed trade-off
- Must explain why denormalization is safe for historical data
```

---

## Scenario 3: The Fraud Ring Investigation
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A payments company wants to detect fraud rings: groups of accounts
connected through shared devices, shared phone numbers, shared shipping
addresses and money transfers, sometimes 6–8 hops apart. Today the data
is in relational tables: accounts, devices, account_devices, phones,
account_phones, addresses, account_addresses, transfers.

1. Why is this a good fit for a graph model? Describe the vertices and
   edges.
2. Write (approximately) a Cypher query to find all accounts connected
   to a flagged account (id 'A-123') within 1 to 8 hops via any of these
   relationships.
3. The team wants to stay on PostgreSQL. How would they write this, and
   what difficulties should they expect?
4. Could GraphQL be used to let the investigators' web UI run these
   searches? Explain.
```

```
CORRECT_ANSWER:
1. Many-to-many relationships everywhere (accounts–devices, accounts–
   phones, accounts–addresses, accounts–accounts via transfers) and
   queries that traverse a variable number of hops. Vertices: Account,
   Device, Phone, Address. Edges: USES_DEVICE, HAS_PHONE, SHIPS_TO,
   TRANSFERRED_TO (with properties like amount and timestamp). The
   relational join tables become edges.

2. Approximately:
   MATCH (flagged:Account {id:'A-123'})
         -[:USES_DEVICE|HAS_PHONE|SHIPS_TO|TRANSFERRED_TO*1..8]-
         (other:Account)
   RETURN DISTINCT other.id
   (Undirected pattern, since the relationships can be traversed in
   either direction.)

3. Represent the graph as vertices/edges tables (or keep the join
   tables) and use recursive common table expressions (WITH RECURSIVE).
   Difficulties: the number of joins isn't fixed, the SQL is much longer
   and clumsier than Cypher (the book's 4 vs 31 lines example), and they
   must handle cycles and choose breadth-first vs depth-first traversal.
   Indexes on both ends of each edge are needed to traverse in both
   directions.

4. Not for arbitrary searches. GraphQL intentionally disallows recursive
   queries and arbitrary search conditions because queries come from
   untrusted clients and could be expensive. The service owners could
   expose a specific, controlled "connected accounts" field backed by a
   graph query on the server, but GraphQL itself won't do the traversal.

GRADING_RUBRIC:
- Must justify the graph model with many-to-many relationships and
  variable-length traversal
- Must propose sensible vertices and edges
- Must write a plausible variable-length Cypher pattern (*1..8)
- Must mention recursive CTEs and their difficulties (clumsy, cycles,
  traversal order)
- Must explain GraphQL's deliberate limits and the option of an explicit
  server-side field
```

---

## Scenario 4: The Schema Change at Scale
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
Your company has two systems:
- A MongoDB collection of 200 million customer profiles
- A PostgreSQL table of 1.5 billion orders

Product wants to change "address" from a single string to a structured
object/columns (street, city, postal_code, country), because
international shipping needs postal codes.

1. Describe how each team would approach the change, using the terms
   schema-on-read and schema-on-write.
2. For each, what are the operational risks and the long-term costs?
3. Propose a concrete plan for the PostgreSQL side that avoids a long,
   blocking migration.
4. A teammate says "this proves MongoDB is better because it's
   schemaless". Respond.
```

```
CORRECT_ANSWER:
1. MongoDB (schema-on-read): start writing new documents with the
   structured address; application code handles old documents with a
   plain string when reading (e.g., parsing or flagging them). No
   database-level migration. PostgreSQL (schema-on-write): the schema is
   explicit and enforced; add columns (ALTER TABLE) and backfill
   (UPDATE) so all rows conform.

2. MongoDB: no downtime, but every part of the application that reads
   profiles must handle both formats indefinitely; parsing old free-text
   addresses may fail. PostgreSQL: adding columns with a NULL default is
   fast, but an UPDATE over 1.5 billion rows rewrites every row and is
   slow; type changes often copy the whole table; background migration
   tools exist but it remains operationally challenging.

3. Add the new columns with a default of NULL (fast). Write new orders
   with structured fields. Fill old rows lazily at read time (as a
   document database would) and/or backfill gradually in small batches
   in the background with an online schema-change tool. Once backfilled
   and verified, make the new columns required.

4. "Schemaless" is misleading: the code that reads the data still
   assumes a structure; it's an implicit schema, not enforced by the
   database (schema-on-read). It moves the cost from migration time to
   every read path. Neither approach is a clear winner: schema-on-read
   suits heterogeneous data; when all records should share a structure,
   an enforced schema documents and guarantees it.

GRADING_RUBRIC:
- Must name schema-on-read vs schema-on-write correctly
- Must describe the long-term cost of handling old formats vs the
  operational cost of rewriting large tables
- Must propose NULL-default columns + lazy/gradual backfill
- Must rebut "schemaless" with the implicit schema argument
- Bonus: static vs dynamic typing analogy
```

---

## Scenario 5: The Banking Ledger Redesign
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
A digital bank stores account balances in a mutable `accounts` table and
updates balances in place. Problems:
- A bug last month applied some fees twice; nobody can reconstruct the
  correct balances
- Regulators demand a full audit trail of every change
- Product wants three new screens: a spending-by-category chart, a
  monthly statement PDF, and a fraud-analyst view
- Card transactions arrive in bursts (Black Friday)

1. Propose an event-sourced design with CQRS. Name at least five event
   types and three materialized views.
2. How would you fix the double-fee bug in your design?
3. Some card payments are in foreign currencies, and the statement shows
   amounts converted to EUR. How do you keep views reproducible?
4. A customer closes their account and requests erasure under GDPR, but
   banking law requires keeping transaction records. What tensions do
   you face and what techniques can help?
5. What ordering requirement must your event storage guarantee?
```

```
CORRECT_ANSWER:
1. An append-only log of immutable, past-tense events as the source of
   truth, e.g.: AccountOpened, MoneyDeposited, CardPaymentAuthorized,
   CardPaymentSettled, TransferSent, FeeCharged, FeeRefunded,
   AccountClosed. Commands (e.g., "pay €40") are validated first (enough
   funds?), and only valid ones become events. Materialized views (read
   models): current balance per account, spending by category, monthly
   statements, fraud-analyst view. Each uses the data model suited to
   its queries.

2. Fix the view code, then delete and recompute the affected views by
   replaying the events in order. If duplicate FeeCharged events were
   actually written, append compensating events (FeeRefunded / a
   correction) rather than editing history; views incorporate them
   automatically.

3. Don't fetch live exchange rates while processing events. Include the
   rate (and converted amount) in the event itself, or look up the
   historical rate at the event's timestamp from a source that always
   returns the same result for the same timestamp.

4. Events are immutable, but they contain personal data. Erasure can't
   simply delete events from a shared log. Options: store personal data
   outside the events (referenced by an ID) so it can be deleted
   separately; crypto-shredding (encrypt personal data with a per-user
   key and delete the key). Legal retention may override erasure for
   transaction records (as in Chapter 1), so keep what's legally
   required, minimize/anonymize the rest, and consult legal. Trade-off:
   crypto-shredding makes recomputing derived state harder.

5. All materialized views must process events in exactly the same order
   as they appear in the log, which is not always easy in a distributed
   system.

Bonus points: the log doubles as the regulators' audit trail; sequential
appends absorb Black Friday bursts while views catch up; replaying must
not resend notifications (side effects).

GRADING_RUBRIC:
- Must describe an event log + derived views, with past-tense events and
  command validation
- Must explain fixing bugs by recomputing views and/or compensating
  events
- Must handle exchange rates deterministically
- Must address GDPR vs immutability with external storage or
  crypto-shredding, and mention legal retention
- Must state the same-order requirement
- Bonus: audit trail, burst absorption, side effects on replay
```

---

## Scenario 6: The Platform Data Strategy
**Difficulty: ⭐⭐⭐⭐⭐**

```
QUESTION:
You're the lead architect at a travel marketplace. The systems:
- Listings (hotels, rooms, amenities, photos, cancellation policies
  that vary wildly by property)
- Bookings and payments
- A "travelers who stayed here also liked…" recommendation feature
  trained on 400 million past bookings
- A knowledge graph linking destinations, landmarks, events and
  neighborhoods, enriched with open data from Wikidata
- A mobile app whose screens change every sprint
- Finance analytics on revenue and margins

The CTO asks: "Should we standardize on one database and one data model
for everything?"

Write a recommendation. For each system, choose a data model (and query
language where relevant), justify it with the trade-offs from this
chapter, and explain how data flows between systems. End with your
answer to the CTO's question.
```

```
CORRECT_ANSWER:
A strong answer assigns models by fit and connects them with derived
data:

- Listings → document model (or relational with JSON columns):
  each listing is a tree of one-to-few data (rooms, amenities, photos)
  loaded together; cancellation policies are heterogeneous, so
  schema-on-read helps. Reference shared entities (destinations,
  property owners) by ID (normalized).

- Bookings and payments → relational: many-to-one relationships
  (booking → guest, room, listing), strong need for joins, consistency
  and transactions; normalized for OLTP. Optionally event sourcing for
  payments/bookings (audit trail, reproducible views, reversible
  mistakes), with care for exchange rates (store them in events), GDPR
  (crypto-shredding or external personal data) and side effects.

- Recommendations → DataFrames and matrices: transform bookings into a
  sparse user × listing matrix, with one-hot encoded categories and
  scaled dates, and train with linear algebra in Spark/Pandas. Batch
  derived from the bookings data.

- Knowledge graph → graph model: triple store with RDF/SPARQL (URIs
  avoid clashes when merging Wikidata) or a property graph with Cypher;
  many-to-many relationships and variable-length traversals ("landmarks
  within this neighborhood within this city").

- Mobile app → GraphQL API layer: clients request exactly the fields
  each screen needs and change queries without server changes;
  deliberately restricted (no recursion or arbitrary searches), with
  tooling for authorization, rate limiting and calling internal
  services. It can sit on top of all the above databases.

- Finance analytics → relational data warehouse with a star schema
  (fact_bookings with dimensions for date, listing, destination,
  channel, customer); denormalization is fine for historical data. Fed
  by ETL or by streaming events.

Data flow: bookings (system of record) → events/ETL → warehouse,
recommendation training data and search; derived data can always be
rebuilt from the source of truth.

Answer to the CTO: no single model is best for everything; each makes
some data and queries easy and others awkward (e.g., graph traversals
in SQL are clumsy; many-to-many is awkward in documents). But avoid
needless sprawl: the models are converging (relational databases with
JSON, document databases with joins), so a pragmatic choice could be
e.g. PostgreSQL with JSON columns for listings and bookings, plus a
specialized graph store, a warehouse and DataFrame tooling where they
clearly pay off. Every extra system adds operational cost.

GRADING_RUBRIC:
- Must assign a justified model to each of the six systems
- Listings: document/JSON (tree, heterogeneous); bookings: relational
  (joins, consistency), event sourcing optional with its pitfalls;
  recommendations: DataFrames/sparse matrices; knowledge graph: graph
  (RDF/SPARQL or property graph); mobile: GraphQL with its limits;
  finance: star schema warehouse
- Must describe how data flows (system of record → derived data)
- Must answer the CTO with nuance: no single model fits all, but
  convergence and operational cost argue for consolidating where
  possible
- Key insight: the right model depends on the shape of the data and the
  queries, and hybrids are often best
- Penalty: forcing everything into one model without addressing the
  awkward cases
```

---

## 🏆 Chapter 3 Complete!

If you've worked through all 10 modules, you now understand:

- ✅ Data models as layers, and why declarative queries matter
- ✅ The object-relational mismatch, ORMs and the N+1 problem
- ✅ One-to-many trees, locality and the document model
- ✅ Normalization vs denormalization, and hydrating IDs
- ✅ Many-to-many relationships, star and snowflake schemas, one big table
- ✅ Schema-on-read vs schema-on-write, and the convergence of document and relational databases
- ✅ Property graphs and Cypher, triple stores and SPARQL, Datalog
- ✅ What GraphQL deliberately can't do
- ✅ Event sourcing, CQRS and their pitfalls
- ✅ DataFrames, sparse matrices and one-hot encoding

**The meta-lesson of Chapter 3:** A data model shapes how you think about your problem. Trees fit documents, webs of relationships fit graphs, changing facts fit event logs, numbers for ML fit matrices, and the relational model remains the versatile default. The skill is recognizing the shape of your data and your queries, and knowing when a hybrid serves you best.

---

## 📝 Self-Reflection

Before moving to Chapter 4, ask yourself:

1. Which data model does my current project use, and does it match the shape of the data?
2. Where in my code do I perform joins in application code (hydrating IDs), and is that a good choice?
3. Have I seen a "schemaless" system where the implicit schema caused bugs?
4. Which part of a system I know would benefit from an event log as the source of truth?

---

→ Return to [Chapter Overview](./00-chapter-overview.md)
