---
book_pages: "72-75"
pdf_pages: "96-99"
---

# Module 3: Normalization, Denormalization & Joins

## 🎯 Learning Objective
Decide between storing an ID (normalized) and storing the human-readable value (denormalized), understand the read/write trade-off behind that choice, and see why joins at read time don't prevent high-performance systems.

---

## 🎭 Situation: The Company Logo Change

Your job board stores 12 million candidate profiles as JSON documents. Each position looks like this:

```json
{"job_title": "Data Engineer",
 "organization": "Acme Corp",
 "organization_logo_url": "https://cdn.example.com/logos/acme-2019.png"}
```

Acme Corp rebrands and sends you a new logo. Your search shows **340,000 profiles** mention Acme, spelled in 14 different ways ("Acme", "ACME Corp.", "Acme Corporation", "acme"…). Updating them will take a batch job of several hours, and some profiles will be missed.

The product manager asks:

> *"Why is changing one logo a multi-hour project? And why can't users search for 'everyone who worked at Acme'?"*

---

## 🤔 YOUR TURN — ID or Text?

```
QUESTION_1:
1. Explain the root cause using the terms "normalized" and
   "denormalized".
2. Propose a normalized design. What exactly is stored in each profile,
   and where do the name and logo live?
3. What does the normalized design cost you when displaying a profile?
4. List three other benefits of using IDs from standardized lists (the
   book gives the example of regions).
```

```
CORRECT_ANSWER_1:
1. The organization name and logo URL are duplicated in every profile
   that mentions it: a denormalized representation. Anything meaningful
   to humans may need to change, and when it's duplicated, every
   redundant copy must be updated, which requires more code, more
   writes, more disk space, and risks inconsistency (some copies
   updated, others not). The free-text names also prevent reliably
   linking profiles to the same company.

2. Create an organization entity (table or collection) storing the
   name, logo URL and other attributes once. Each profile position
   stores only org_id. Changing the logo is a single update.

3. Every time you display a profile, you need an extra lookup to
   resolve each ID into something human-readable: a join (in SQL), a
   $lookup (in MongoDB), or a second query in application code.

4. From the book's region example (any three): consistent style and
   spelling; avoiding ambiguity between places with the same name; ease
   of updating (stored in one place); localization (lists can be
   translated); better search (e.g., the list can encode that Washington
   is on the US East Coast).

GRADING_RUBRIC:
- Must identify duplication of human-meaningful data as denormalization
- Must explain the update cost and inconsistency risk
- Must propose referencing an organization by ID
- Must name the extra lookup/join on read as the cost
- Must list three benefits of standardized lists
- Bonus: noting that an ID has no meaning to humans, so it never needs
  to change
```

---

## 📖 The Reveal: Normalization in One Sentence

> When you use an ID, your data is more **normalized**: human-meaningful information is stored in only one place, and everything else refers to it by ID. When you store the text directly, you duplicate it in every record: that's **denormalized**.

The advantage of an ID is that it **has no meaning to humans, so it never needs to change**. The downside is a lookup on every read. In SQL, that's a join:

```sql
SELECT users.*, regions.region_name
FROM users
JOIN regions ON users.region_id = regions.id
WHERE users.id = 251;
```

Document databases can store both forms but are often associated with denormalization, partly because JSON makes extra fields easy, partly because many have **weak join support**. Some don't support joins at all (you do them in application code); MongoDB offers `$lookup` in its aggregation pipeline.

---

## 🔑 Critical Concept: The Trade-Off

The book's general principle:

| | Normalized | Denormalized |
|---|---|---|
| Writes | Usually **faster** (one copy) | More **expensive** (more copies, more disk) |
| Reads | Usually **slower** (joins) | Usually **faster** (fewer joins) |
| Consistency | Easy: one copy | You need a process to keep copies in sync; risk if it crashes halfway |
| Typical fit | OLTP, small to moderate scale | Analytics (bulk updates, read-heavy); some very large-scale cases |

Kleppmann suggests viewing **denormalization as a form of derived data**: you need a process that updates the redundant copies. Atomic transactions help keep them consistent, but not all databases offer atomicity across multiple documents; stream processing is another option (Chapter 12).

At small to moderate scale, normalized is often best: no copies to keep consistent, and joins are affordable. At very large scale, join cost can become a problem.

---

## 🤔 YOUR TURN — The Timeline Revisited

```
QUESTION_2:
In Chapter 2's social network, home timelines were materialized
(denormalized). But the book reveals that X (formerly Twitter) stores
only IDs in each timeline entry: the post ID, the sender's ID and a
little extra info, not the post text, like count or sender's name.

1. Why not store the full post text, like count and sender profile in
   the timeline, to avoid lookups?
2. What must happen at read time instead? What is this called?
3. Does this mean joins at read time make systems slow? Explain.
```

```
CORRECT_ANSWER_2:
1. That data is fast-changing: like and reply counts can change many
   times per second on a popular post, and users change their username
   or profile photo. The timeline should show the latest values when
   viewed, so copying them into millions of timelines would make them
   stale or require constant updates. It would also significantly
   increase storage cost.

2. At read time, the service looks up each post ID to fetch its content
   and stats, and each sender ID to fetch the profile. This is called
   hydrating the IDs, essentially a join performed in application code.

3. No. Hydration parallelizes well and its cost doesn't depend on how
   many accounts you follow or how many followers you have, so it's
   fairly easy to scale. Having to join at read time is not, as
   sometimes claimed, an impediment to high-performance, scalable
   services. The most scalable design denormalizes some things (the
   expensive posts–follows join) and keeps others normalized
   (fast-changing post and profile data).

GRADING_RUBRIC:
- Must explain that the omitted data changes frequently and must be
  fresh, and that storage cost would rise
- Must describe hydration as looking up IDs at read time (a join in
  application code)
- Must conclude that read-time joins don't prevent scalability
- Key insight: the best design mixes normalized and denormalized data
- Bonus: noting that the decision depends on how often data changes and
  on outliers (users with many follows/followers)
```

---

## 🧪 Checkpoint Quiz

### Q1: Which Is Which?
```
QUESTION:
Classify each design as normalized or denormalized, and name one risk
or cost:
a) Each order row stores customer_id
b) Each order row stores the customer's full shipping address as text
c) A product page cache storing the product name, price and stock count
d) A "country_code" column referencing a countries table
```
```
CORRECT_ANSWER:
a) Normalized. Cost: a join to show the customer's name.
b) Denormalized. Risk: if the customer updates their address, old
   copies differ. (Note: for orders, keeping the address as it was at
   order time may be intentional: a historical record, not a mistake.)
c) Denormalized (derived data). Risk: stale price/stock if the cache
   isn't updated when the source changes.
d) Normalized. Cost: a lookup to display the country name.

GRADING_RUBRIC:
- a and d normalized; b and c denormalized
- One relevant risk/cost for each
- Bonus: noticing that (b) may intentionally preserve history
```

### Q2: Crash Halfway
```
QUESTION:
A process updating 340,000 denormalized copies of a company name
crashes after 200,000 updates. What state is the data in, and what
mechanisms does the book mention to avoid this?
```
```
CORRECT_ANSWER:
The data is inconsistent: 200,000 profiles show the new name, 140,000
the old one, and readers see a mix.

Mechanisms: databases with atomic transactions make it easier to remain
consistent (all or nothing), but not all databases offer atomicity
across multiple documents. Consistency can also be ensured through
stream processing (Chapter 12), e.g., a reliable process that keeps
applying the change until all copies are updated. Or avoid the problem
by normalizing.

GRADING_RUBRIC:
- Must describe the mixed/inconsistent state
- Must mention atomic transactions and their limits across documents
- Bonus: stream processing or normalizing as alternatives
```

### Q3: OLTP vs Analytics
```
QUESTION:
Why does the book say normalization tends to suit OLTP systems, while
analytical systems often fare better denormalized?
```
```
CORRECT_ANSWER:
In OLTP, both reads and updates need to be fast, and data changes
constantly; normalization keeps one copy, so updates are cheap and
consistent. Analytical systems perform updates in bulk and are dominated
by read-only queries, so avoiding joins (denormalizing) speeds up the
queries that matter, and the consistency/write overhead of extra copies
matters less, especially since historical data rarely changes.

GRADING_RUBRIC:
- Must link OLTP to fast updates and consistency
- Must link analytics to bulk updates and read-heavy queries
- Bonus: historical data in analytics rarely changes
```

---

## 💡 Key Takeaway

> **Normalized data stores each human-meaningful fact once and refers to it by ID (cheap, consistent writes; joins on read), denormalized data copies it (fast reads; costly, risky writes); neither is inherently good, and the most scalable systems normalize fast-changing data and denormalize expensive joins.**

---

## 🔗 What's Next

Regions and organizations introduce many-to-one and many-to-many relationships, the territory where documents struggle and data warehouses shine.

→ [Module 4: Many-to-Many Relationships & Schemas for Analytics](./04-module-many-to-many-and-star-schemas.md)
