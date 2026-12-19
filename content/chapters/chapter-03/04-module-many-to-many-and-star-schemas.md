---
book_pages: "75-79"
pdf_pages: "99-103"
---

# Module 4: Many-to-Many Relationships & Schemas for Analytics

## 🎯 Learning Objective
Represent many-to-one and many-to-many relationships in relational and document models, query them in both directions, and design star and snowflake schemas (and one big table) for a data warehouse.

---

## 🎭 Situation: The Grocery Chain's Warehouse

You're the first analytics engineer at a grocery chain with **420 stores**. Each day, the point-of-sale systems record about **9 million product purchases**. The CFO wants answers like:

> *"How did sales of organic dairy products compare on public holidays versus normal days last year, broken down by store size and region? And what was our margin on those?"*

Today, analysts query the operational PostgreSQL database directly, joining a dozen normalized tables, and their queries slow down the checkout systems. You've been asked to design the data warehouse schema.

---

## 🤔 YOUR TURN — Design the Warehouse

```
QUESTION_1:
1. What should one row of the central table represent? What is this
   table called?
2. List at least four other tables it should reference, and what kinds
   of columns they'd hold. What are these tables called?
3. Why would you model DATE as its own table instead of just storing a
   timestamp? Use the CFO's question.
4. What do you call this overall shape, and why?
```

```
CORRECT_ANSWER_1:
1. One row per event: here, one product purchased by a customer at a
   particular time (one row per product, even when several products are
   bought in one transaction). This is the fact table (e.g.,
   fact_sales). It holds attributes like sale price and supplier cost
   (to compute margin), plus foreign keys.

2. Dimension tables, representing the who, what, where, when, how and
   why of each event:
   - dim_product: SKU, description, brand, category, organic flag, fat
     content, package size
   - dim_store: region, square footage, services offered, in-store
     bakery, opening date, last remodel, distance to highway
   - dim_date: date, day of week, month, holiday flag
   - dim_customer: loyalty info, segment
   - dim_promotion: promotion type, discount
   (Accept any reasonable set of four.)

3. A date dimension can encode extra information about dates, such as
   public holidays, so queries can distinguish sales on holidays from
   non-holidays, which a raw timestamp doesn't tell you.

4. A star schema: the fact table sits in the middle, surrounded by its
   dimension tables, and the connections look like the rays of a star.

GRADING_RUBRIC:
- Must identify one row per event (purchase of a product) as the fact
  table
- Must list at least four plausible dimension tables with columns
- Must justify the date dimension with holidays
- Must name the star schema and explain the name
- Bonus: noting that fact tables can grow extremely large (petabytes at
  big enterprises)
- Bonus: noting that a multi-item transaction becomes several fact rows
  sharing customer, store and timestamp
```

---

## 📖 The Reveal: Many-to-One and Many-to-Many

In the résumé example:
- **One-to-many / one-to-few**: one résumé has several positions; each position belongs to one résumé.
- **Many-to-one**: `region_id`. Many people live in the same region; each person lives in one region at a time.
- **Many-to-many**: if organizations and schools become entities, one person worked at several organizations, and an organization has many past and present employees.

Relationally, a many-to-many relationship is an **associative table** (join table): each `positions` row associates one `user_id` with one `org_id`.

These relationships **don't fit easily in one self-contained JSON document**; they lend themselves to a normalized representation. In a document model, the résumé can reference organizations by ID:

```json
{
  "user_id": 251,
  "positions": [
    {"start": 2009, "end": 2017, "job_title": "President", "org_id": 513},
    {"start": 2005, "end": 2008, "job_title": "US Senator (D-IL)", "org_id": 514}
  ]
}
```

### Querying in Both Directions

You often need "all organizations this person worked for" **and** "all people who worked at this organization":

| Approach | How | Downside |
|---|---|---|
| Store references on **both sides** | Résumé lists org IDs; org document lists résumé IDs | Denormalized: two copies of the relationship that can become inconsistent |
| Store it **once** + secondary indexes | Index both `user_id` and `org_id` in `positions` (or index `org_id` inside the JSON array) | Requires index support; many document DBs and relational DBs with JSON can do it |

---

## 📖 The Reveal: Stars and Snowflakes

Data warehouses are usually relational, with a few widely used conventions: **star schema**, **snowflake schema**, **dimensional modeling** and **one big table (OBT)**. ETL processes translate operational data into the chosen shape.

```
                 dim_date
                    │
   dim_store ── fact_sales ── dim_product ── (snowflake: dim_brand, dim_category)
                    │
               dim_customer
```

Key properties from the book:
- **Facts** are captured as individual events for maximum flexibility of later analysis, so fact tables can become extremely large (many petabytes at big enterprises).
- **Dimensions** describe the who, what, where, when, how and why. Even date and time are often dimensions, so holidays can be encoded.
- Tables are often **wide**: fact tables frequently have over a hundred columns, sometimes several hundred.
- The structure is mostly **many-to-one** relationships (fact → dimension). Other relationships are often denormalized: a multi-item purchase is simply several fact rows with the same customer, store and timestamp.

---

## 🔑 Critical Concept: Star vs Snowflake vs One Big Table

| Schema | Shape | Trade-off |
|---|---|---|
| **Star** | Fact table + dimension tables | Simpler for analysts; often preferred |
| **Snowflake** | Dimensions broken into subdimensions (e.g., `dim_product` → `dim_brand`, `dim_category`) | More normalized, more joins |
| **One big table (OBT)** | Dimensions folded into the fact table (join precomputed) | More storage, sometimes faster queries |

Why is heavy denormalization fine here, when it's risky in OLTP? Because analytical data is typically a **log of historical events that won't change** (except to correct an occasional error). The consistency and write-overhead problems of denormalization in OLTP "are not as pressing in analytics".

---

## 🧪 Checkpoint Quiz

### Q1: Name the Relationship
```
QUESTION:
Classify each relationship as one-to-many, many-to-one or many-to-many:
a) A user and the region they live in
b) A blog post and its comments
c) Students and the courses they take
d) A sale (fact row) and the store where it happened
```
```
CORRECT_ANSWER:
a) Many-to-one (many users live in one region; each user lives in one
   region at a time)
b) One-to-many (one post has many comments; each comment belongs to one
   post)
c) Many-to-many (a student takes many courses; a course has many
   students)
d) Many-to-one (many sales happen in one store)

GRADING_RUBRIC:
- All four correct for full marks
- Must view the relationship from the correct side (a and d are
  many-to-one from the perspective of the user/sale)
```

### Q2: Both Directions in a Document Database
```
QUESTION:
In a document database, résumés store the org_id of each position. You
now need "all people who worked at organization 513". Compare two ways
to support this query and give the trade-off of each.
```
```
CORRECT_ANSWER:
1. Store references on both sides: the organization document also lists
   the IDs of résumés mentioning it. Fast lookup in both directions, but
   denormalized: the relationship is stored twice and can become
   inconsistent (e.g., a résumé updated but the org document not).
2. Store the relationship once (in the résumés) and create a secondary
   index on the org_id field inside the positions array. Normalized and
   consistent, but requires the database to support indexing values
   inside documents (many document DBs and relational DBs with JSON
   support can).

GRADING_RUBRIC:
- Must describe both approaches
- Must name denormalization/inconsistency as the downside of the first
- Must name secondary indexes on nested values for the second
```

### Q3: Snowflake or Star?
```
QUESTION:
Your analysts complain that every product query needs five joins
(product → brand → manufacturer → category → department). What schema
style is this, what would you change, and what's the trade-off?
```
```
CORRECT_ANSWER:
It's a snowflake schema: dimensions are broken into subdimensions. You
could flatten it into a star schema by folding brand, manufacturer,
category and department into wide columns of dim_product (or even go to
one big table). Star schemas are often preferred because they're simpler
for analysts. Trade-off: more duplication (less normalized) and more
storage; but in a warehouse of historical data, the update/consistency
costs of denormalization are minor.

GRADING_RUBRIC:
- Must identify the snowflake schema
- Must propose flattening into a star (or OBT)
- Must state the trade-off: simplicity/fewer joins vs duplication
- Bonus: explaining why denormalization is acceptable in analytics
```

---

## 💡 Key Takeaway

> **Many-to-one and many-to-many relationships favor normalized data with IDs and secondary indexes; data warehouses use star schemas (a huge fact table of events surrounded by dimension tables), and denormalize further with snowflakes flattened or one big table, because historical data rarely changes.**

---

## 🔗 What's Next

So when should you pick documents, and when relational? It comes down to schema flexibility, locality and the kind of relationships you have.

→ [Module 5: Choosing a Model: Schema Flexibility, Locality & Convergence](./05-module-choosing-a-model.md)
