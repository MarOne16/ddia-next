---
book_pages: "67-71"
pdf_pages: "91-95"
---

# Module 2: The Object-Relational Mismatch & the Document Model

## 🎯 Learning Objective
Understand the history of the relational model and its challengers, the object-relational (impedance) mismatch and what ORMs do about it, and why one-to-many trees often fit naturally into a JSON document.

---

## 🎭 Situation: The Profile Page Is Slow

You work on a professional networking site in the style of LinkedIn. A user profile (a résumé) is stored across five PostgreSQL tables:

```
users(user_id, first_name, last_name, headline, region_id, photo_url)
positions(id, user_id, job_title, organization)
education(id, user_id, school_name, start, end)
contact_info(id, user_id, type, url)
comments(id, profile_user_id, author_id, text)
```

The app uses an ORM (like Hibernate or ActiveRecord). Rendering one profile page with its 20 most recent comments takes **450 ms**, and the database logs show **27 queries** per page view.

A teammate proposes:

> *"Let's move profiles to MongoDB. A profile is basically a JSON object anyway. One document, one read, done."*

---

## 🤔 YOUR TURN — Where Do the 27 Queries Come From?

```
QUESTION_1:
1. The page shows 20 comments, each with its author's name. Explain how
   an ORM can end up issuing roughly 20+ queries for this. What is this
   problem called, and how would you fix it without changing databases?
2. Name two other commonly cited problems with ORMs, and two advantages.
3. Is the teammate right that a profile "is basically a JSON object"?
   Which parts of the data fit a document well, and which part does not?
```

```
CORRECT_ANSWER_1:
1. The N+1 query problem: one query returns N comments, each containing
   its author's ID. To show each author's name, the ORM lazily issues a
   separate query to the users table for each comment: 1 + N queries in
   total, slower than doing the join in the database. Fix: tell the ORM
   to fetch the author information together with the comments (eager
   loading / a join), or write the join in SQL.

2. Problems (any two): ORMs are complex and can't fully hide the
   differences between the models, so developers still think about both;
   they're mostly for OLTP, while analytics works on the underlying
   relational schema, so schema design still matters; many work only
   with relational OLTP databases; auto-generated schemas can be awkward
   or inefficient, and customizing them can negate the benefit; they
   make it easy to write inefficient queries (N+1).
   Advantages (any two): they reduce boilerplate for the translation
   that is inevitable for relational data; some help cache query
   results; they help with schema migrations and admin tasks.

3. Partly. Positions, education and contact info are one-to-many
   relationships forming a tree under the user, usually loaded all
   together: a good fit for one JSON document (better locality, one
   query). Comments are different: a popular profile could have
   thousands, so embedding them all in the profile document would be
   unwieldy. They're better kept separate (a relational table or
   separate documents).

GRADING_RUBRIC:
- Must name and explain the N+1 query problem and propose eager loading
  or a join
- Must give two ORM problems and two advantages consistent with the book
- Must identify positions/education/contact info as a one-to-many tree
  that fits a document
- Must flag comments (potentially thousands) as a poor fit for embedding
- Bonus: using the term "one-to-few"
- Bonus: noting that switching databases isn't needed to fix N+1
```

---

## 📖 The Reveal: The Relational Model and Its Challengers

The relational model was proposed by **Edgar Codd in 1970**: data is organized into **relations** (tables in SQL), each an unordered collection of **tuples** (rows). Many people doubted it could be implemented efficiently, but by the mid-1980s RDBMSs and SQL were the tools of choice for structured data, and business analytics is still dominated by relational data decades later.

Challengers came and went:

| Era | Challenger | Outcome |
|---|---|---|
| 1970s–early 1980s | Network and hierarchical models | Relational model came to dominate |
| Late 1980s–early 1990s | Object databases | Came and went |
| Early 2000s | XML databases | Niche adoption |
| 2010s | NoSQL (and NewSQL) | Ideas widely adopted; the terms faded |

Each generated hype, "but none lasted". Instead, **SQL grew to absorb other data types**: XML, JSON, graph data. The lasting effect of NoSQL is the popularity of the **document model** (usually JSON), popularized by MongoDB and Couchbase and now supported by most relational databases too.

---

## 📖 The Reveal: The Object-Relational Mismatch

Application code is mostly object-oriented; relational databases store tables, rows and columns. The awkward translation layer between them is called the **impedance mismatch** (a term borrowed from electronics, where mismatched impedances cause signal reflections).

**ORMs** such as ActiveRecord and Hibernate reduce the boilerplate, but they are often criticized:

- They can't completely hide the differences, so you still think about both representations.
- They're mostly for OLTP; analytics uses the relational schema directly, so its design still matters.
- Many work only with relational OLTP databases.
- Auto-generated schemas can be awkward and inefficient; customizing them can negate the benefit.
- They make it easy to write inefficient queries, such as the **N+1 query problem**.

They also have advantages: some translation is inevitable for relational data and ORMs remove boilerplate for the simple cases; some cache query results; they help with schema migrations.

---

## 🔑 Critical Concept: One-to-Many Trees and Locality

The book's example is a LinkedIn profile. Fields like `first_name` appear once per user: columns. But a person has many **positions**, several **education** entries and several **contact** items: **one-to-many relationships**. Relationally, they go in separate tables with foreign keys to `users`. As a document:

```json
{
  "user_id": 251,
  "first_name": "Barack",
  "last_name": "Obama",
  "headline": "Former President of the United States of America",
  "region_id": "us:91",
  "positions": [
    {"job_title": "President", "organization": "United States of America"},
    {"job_title": "US Senator (D-IL)", "organization": "United States Senate"}
  ],
  "education": [
    {"school_name": "Harvard University", "start": 1988, "end": 1991},
    {"school_name": "Columbia University", "start": 1981, "end": 1983}
  ],
  "contact_info": {"website": "https://barackobama.com"}
}
```

The one-to-many relationships form a **tree**, and JSON makes that tree explicit. The document also has **better locality**: fetching the profile from the relational schema needs several queries or a messy multiway join; in the document, everything is in one place, so the query is faster and simpler.

But beware: one-to-many is often really **one-to-few**. A résumé has a handful of positions. If there could be many thousands of related items (like comments on a celebrity's post), embedding them is too unwieldy, and the relational approach is preferable.

---

## 🧪 Checkpoint Quiz

### Q1: Impedance Mismatch
```
QUESTION:
What is the "impedance mismatch" in data systems, and does the document
model eliminate it completely? Explain.
```
```
CORRECT_ANSWER:
It's the disconnect between objects in application code and the
relational model of tables, rows and columns, which requires an awkward
translation layer.

The document model reduces it for tree-shaped data, since a JSON
document maps closely to an object structure in code. It doesn't
eliminate all problems: data with many-to-one or many-to-many
relationships still needs references between documents, and JSON as an
encoding has its own problems (Chapter 5). Some translation is
inevitable whenever stored and in-memory representations differ.

GRADING_RUBRIC:
- Must define the mismatch between objects and tables
- Must say the document model reduces it for one-to-many/tree data
- Must say it doesn't remove it entirely (references, many-to-many)
```

### Q2: Why Did Relational Survive?
```
QUESTION:
According to the book, network, hierarchical, object, XML and NoSQL
databases all challenged the relational model. What happened instead of
one of them replacing it?
```
```
CORRECT_ANSWER:
None of them lasted as a replacement. Instead, SQL grew to incorporate
other types of data: XML, JSON and graph support were added to
relational databases. NoSQL's ideas (new data models, schema
flexibility, scalability, open source) were widely adopted and its most
lasting effect is the popularity of the document model, now also
supported by most relational databases. As the principles became
mainstream, the terms NoSQL and NewSQL faded.

GRADING_RUBRIC:
- Must say no challenger replaced the relational model
- Must mention SQL absorbing XML/JSON/graph support
- Bonus: the document model as NoSQL's lasting legacy
```

### Q3: Embed or Not?
```
QUESTION:
For each, say whether you'd embed the data in the parent document or
store it separately, and why:
a) The line items of an order (typically 1–20)
b) The reviews of a best-selling product (could be 200,000)
c) A user's shipping addresses (typically 1–3)
d) The followers of a user on a social network
```
```
CORRECT_ANSWER:
a) Embed: one-to-few, always loaded with the order, a natural tree.
b) Separate: potentially huge; embedding would make the document
   unwieldy and every update would rewrite it.
c) Embed: one-to-few, loaded with the user profile.
d) Separate: can be millions (celebrities), and it's really a
   many-to-many relationship between users, not a tree.

GRADING_RUBRIC:
- a and c embed; b and d separate
- Must justify with "one-to-few vs large numbers" and/or
  "tree vs many-to-many"
- Bonus: noting that large documents are fully rewritten on update
```

---

## 💡 Key Takeaway

> **The relational model outlived every challenger by absorbing their ideas; the document model's real strength is one-to-few trees loaded all at once (better locality, less impedance mismatch), while ORMs ease the translation for relational data but can hide traps like the N+1 query problem.**

---

## 🔗 What's Next

The résumé had `region_id` as an ID, but `organization` as plain text. That choice has a name: normalization.

→ [Module 3: Normalization, Denormalization & Joins](./03-module-normalization.md)
