---
book_pages: "80-84"
pdf_pages: "104-108"
---

# Module 5: Choosing a Model: Schema Flexibility, Locality & Convergence

## 🎯 Learning Objective
Weigh the arguments for document vs relational models: schema-on-read vs schema-on-write, data locality, referencing nested items, ordered lists and query languages, and understand why the two models are converging.

---

## 🎭 Situation: Splitting the Name Field

Your SaaS product stores **80 million user records**. Each has a single `name` field ("Ada Lovelace"). Marketing wants to address users by first name. You need separate `first_name` and `last_name` fields.

Two teams handle it differently:

- **Team Docs** (MongoDB, user profiles): *"We just start writing new documents with `first_name`. Old documents? The app handles them when it reads them."*
- **Team SQL** (PostgreSQL, billing): *"We'll run a migration. `ALTER TABLE`, then `UPDATE` every row."*

The CTO asks:

> *"Team Docs says MongoDB is 'schemaless' so they don't have this problem. Is that true? Which approach is better?"*

---

## 🤔 YOUR TURN — Schemaless?

```
QUESTION_1:
1. Is Team Docs' database truly "schemaless"? What is the more accurate
   term, and what's its opposite?
2. Write the read-time code Team Docs needs (any language), and the SQL
   migration Team SQL needs (PostgreSQL).
3. What is the downside of each approach?
4. How could Team SQL avoid a slow migration on 80 million rows?
```

```
CORRECT_ANSWER_1:
1. No. The code that reads the data assumes a structure, so there is an
   implicit schema; it's just not enforced by the database. The more
   accurate term is schema-on-read (structure is implicit, interpreted
   when data is read), as opposed to schema-on-write (explicit schema,
   enforced by the database when data is written). It's similar to
   dynamic vs static type checking.

2. Read-time code (JavaScript):
   if (user && user.name && !user.first_name) {
     user.first_name = user.name.split(" ")[0];
   }
   SQL migration:
   ALTER TABLE users ADD COLUMN first_name text DEFAULT NULL;
   UPDATE users SET first_name = split_part(name, ' ', 1);

3. Schema-on-read: every part of the application that reads the data
   must handle old formats that may have been written long ago, forever.
   Schema-on-write: adding a column with a default is fast in most
   relational databases, but the UPDATE rewrites every row, which is
   slow on large tables; other changes (like changing a column's type)
   often copy the whole table. Tools can do it in the background without
   downtime, but it's still operationally challenging.

4. Add first_name with a default of NULL (fast) and fill it in at read
   time, as a document database would, or backfill gradually in the
   background.

GRADING_RUBRIC:
- Must reject "schemaless" and explain implicit vs enforced schema
- Must name schema-on-read and schema-on-write
- Must give plausible read-time code and SQL migration
- Must name the downside of each (old formats everywhere vs slow
  rewrites/operational difficulty)
- Must propose a NULL default + fill at read time (or gradual backfill)
- Bonus: the static vs dynamic typing analogy; "no clear winner"
```

---

## 📖 The Reveal: The Arguments on Each Side

From the book:
- **For documents**: schema flexibility, better performance due to locality, and (for some apps) closeness to the application's object model.
- **For relational**: better support for joins, many-to-one and many-to-many relationships.

| Situation | Better fit | Why (book) |
|---|---|---|
| Tree of one-to-many relationships, usually loaded all at once | **Document** | "Shredding" a document into many tables leads to cumbersome schemas and complicated code |
| You need to refer directly to nested items | **Relational** | In a document you can only say "the second position of user 251"; relationally, any item has its own ID |
| User-reorderable lists (to-do lists, issue trackers) | **Document** | Just store items (or IDs) in a JSON array; relational DBs need tricks: integer sort columns that need renumbering, linked lists of IDs, fractional indexing |
| Heterogeneous data: many types of objects, or structure set by external systems you don't control | **Schema-on-read** | A schema may hurt more than it helps |
| All records expected to have the same structure | **Schema-on-write** | Schemas document and enforce that structure |

As with static vs dynamic typing, enforcing schemas is contentious and "in general there's no clear winner".

---

## 🔑 Critical Concept: Locality Cuts Both Ways

A document is usually stored as one continuous string (JSON, XML, or a binary form like MongoDB's BSON). If you usually need the **whole document** (e.g., to render a page), that locality is a performance win: split across tables, you'd need multiple index lookups and more disk seeks.

But:
- The database typically loads the **entire document**, even if you need a small part.
- Updates usually **rewrite the entire document**.

So the book recommends keeping documents **fairly small** and avoiding **frequent small updates**.

And locality isn't exclusive to documents: **Google Spanner** lets you interleave (nest) a table's rows inside a parent table; **Oracle** has multi-table index cluster tables; **Bigtable**-style wide-column stores (HBase, Accumulo) use **column families** for the same purpose.

---

## 🤔 YOUR TURN — Same Query, Two Languages

```
QUESTION_2:
A marine biologist records every animal sighting in an `observations`
collection/table with fields: observation_timestamp, family, species,
num_animals.

1. Write a SQL query (PostgreSQL) that reports the total number of
   sharks seen per month.
2. Describe (or write) the equivalent MongoDB aggregation pipeline.
3. The book says relational and document databases are converging. Give
   two examples of features each side has borrowed from the other, and
   explain why that's good news.
```

```
CORRECT_ANSWER_2:
1. SELECT date_trunc('month', observation_timestamp) AS observation_month,
          sum(num_animals) AS total_animals
   FROM observations
   WHERE family = 'Sharks'
   GROUP BY observation_month;

2. db.observations.aggregate([
     { $match: { family: "Sharks" } },
     { $group: {
         _id: { year:  { $year:  "$observationTimestamp" },
                month: { $month: "$observationTimestamp" } },
         totalAnimals: { $sum: "$numAnimals" }
     } }
   ]);
   The pipeline is similar in expressiveness to a subset of SQL, with a
   JSON-based syntax instead of English-sentence style; the book calls
   the difference "perhaps a matter of taste".

3. Relational databases added JSON types and query operators, and
   indexes on properties inside documents. Document databases (MongoDB,
   Couchbase, RethinkDB) added joins, secondary indexes and declarative
   query languages. It's good news because both models work best
   combined in the same database: documents often need relational-style
   references, and relational schemas often have parts that benefit from
   flexibility. Relational–document hybrids are a powerful combination.

GRADING_RUBRIC:
- Must write a correct filter + group by month + sum in SQL
- Must describe a $match + $group pipeline (exact syntax not required)
- Must give convergence examples from both sides
- Must explain why combining both is valuable
- Bonus: mentioning that Codd's original relational model allowed
  "nonsimple domains" (nested relations), similar to JSON in SQL
```

---

## 🧪 Checkpoint Quiz

### Q1: Pick a Model
```
QUESTION:
For each application, would you lean document or relational, and why?
a) A CMS storing articles, each with a nested list of sections and
   embedded media, always rendered whole
b) An HR system where employees, departments, projects and managers all
   reference each other
c) A Trello-like board where users drag cards to reorder them
d) An event-collection system ingesting webhooks from 40 different SaaS
   vendors, each with its own JSON format
```
```
CORRECT_ANSWER:
a) Document: a tree of one-to-many data loaded all at once; good
   locality.
b) Relational: many-to-one and many-to-many relationships, joins
   needed in many directions.
c) Document (or JSON column): ordered lists are natural as a JSON array;
   relational needs tricks (renumbering, linked lists, fractional
   indexing).
d) Document / schema-on-read: heterogeneous data whose structure is set
   by external systems that may change anytime.

GRADING_RUBRIC:
- a document, b relational, c document/JSON array, d schema-on-read
- Each must be justified with the book's criteria
- Accept hybrid answers (e.g., relational DB with JSON columns) if
  justified
```

### Q2: The Big Document Problem
```
QUESTION:
A team stores each IoT device as one MongoDB document, appending every
sensor reading (one per second) to an array inside it. After a few
months, writes are slow. Explain why using the book's discussion of
locality, and propose a fix.
```
```
CORRECT_ANSWER:
Locality only helps if you need large parts of the document together.
Here the document grows without bound, the database typically loads
the whole document, and each update usually rewrites the entire
document, so every one-second append rewrites a huge document. The
book recommends keeping documents fairly small and avoiding frequent
small updates.

Fix: store readings as separate records (one document/row per reading
or per time bucket, e.g., per device per hour), referencing the device
ID, with an index on (device_id, timestamp). Keep the device document
small.

GRADING_RUBRIC:
- Must explain whole-document rewrites on update and unbounded growth
- Must cite "keep documents small, avoid frequent small updates"
- Must propose separating readings (or bucketing)
```

### Q3: Locality Without Documents
```
QUESTION:
Name two ways to get document-like locality in non-document databases,
as described in the book.
```
```
CORRECT_ANSWER:
Any two of:
- Google Spanner: declaring that a table's rows are interleaved (nested)
  within a parent table
- Oracle: multi-table index cluster tables
- Wide-column stores (Bigtable, HBase, Accumulo): column families to
  manage locality

GRADING_RUBRIC:
- Two correct examples from the book
```

---

## 💡 Key Takeaway

> **"Schemaless" really means schema-on-read: documents win for self-contained trees, ordered lists and heterogeneous data, relational wins for joins and referencing items directly, and since the two models keep borrowing each other's features, hybrids are often the best choice.**

---

## 🔗 What's Next

When many-to-many relationships are everywhere, neither tables nor documents feel natural. Time for graphs.

→ [Module 6: Property Graphs, Cypher & Graph Queries in SQL](./06-module-property-graphs.md)
