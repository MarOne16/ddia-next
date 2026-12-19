---
book_pages: "65-66"
pdf_pages: "89-90"
---

# Module 1: Data Models as Layers & Declarative Queries

## 🎯 Learning Objective
See an application as a stack of data models, each hiding the one below it, and understand why declarative query languages like SQL let the database get faster without you changing your queries.

---

## 🎭 Situation: The Hand-Rolled Report

You've joined an e-commerce company. A senior developer wrote the monthly revenue report in Python years ago, and it's still running:

```python
totals = {}
for order in fetch_all_orders():          # 40 million rows, one by one
    if order.status != "paid":
        continue
    month = order.created_at.strftime("%Y-%m")
    totals[month] = totals.get(month, 0) + order.amount
for month in sorted(totals):
    print(month, totals[month])
```

It takes 3 hours. The same developer says:

> *"I don't trust SQL. With my loop I know exactly what happens. Who knows what the database does behind the scenes?"*

Meanwhile, the DBA mentions that the database server has 32 cores and a new version that can run aggregations in parallel. The Python job uses one core.

---

## 🤔 YOUR TURN — Loop or Query?

```
QUESTION_1:
1. Rewrite the report as a SQL query (any SQL dialect is fine).
2. The developer says the loop is better because "I know exactly what
   happens". Give two reasons why NOT specifying how the work is done
   can actually be an advantage.
3. The database vendor releases a version that runs aggregations in
   parallel across cores. What must change in the Python job to benefit?
   What must change in the SQL query?
```

```
CORRECT_ANSWER_1:
1. Example (PostgreSQL):
   SELECT date_trunc('month', created_at) AS month, sum(amount)
   FROM orders
   WHERE status = 'paid'
   GROUP BY month
   ORDER BY month;

2. A declarative query specifies the pattern of the data you want (the
   conditions results must meet and how to transform them: filter,
   group, aggregate, sort) but not how to achieve it. Advantages:
   - The query optimizer decides which indexes, join algorithms and
     execution order to use, often better than a hand-written loop
     (e.g., using an index on status instead of scanning everything).
   - It hides the implementation details of the query engine, so the
     database can introduce performance improvements without any change
     to the query.
   - It's more concise and easier to write than an explicit algorithm.

3. Python job: you'd have to rewrite it yourself to split the work
   across processes/machines and merge the results, which is a lot of
   work. SQL query: nothing. The database can execute the same
   declarative query in parallel across cores (or machines).

GRADING_RUBRIC:
- Must produce a reasonable SQL query with a filter, a grouping by
  month and a sum
- Must explain that a declarative language says WHAT, not HOW
- Must name at least two advantages: optimizer freedom, performance
  improvements without query changes, conciseness, parallelism
- Must say the SQL query needs no change to benefit from parallelism
- Bonus: noting that the loop also transfers 40 million rows to the
  client, while the database can aggregate where the data is
- Common misconception: "declarative means slower because you lose
  control"
```

---

## 📖 The Reveal: Layers of Data Models

Kleppmann describes most applications as **one data model layered on top of another**. For each layer, the key question is how it is represented in terms of the next-lower one:

```
  1. Application   real world (people, money, sensors…) → objects, data structures, APIs
        │
  2. General-purpose data model   JSON/XML documents, relational tables, graph vertices & edges
        │                          ← the topic of this chapter
  3. Storage engine   bytes in memory, on disk, on the network  ← Chapter 4
        │
  4. Hardware   electrical currents, pulses of light, magnetic fields
```

Each layer **hides the complexity of the layers below it** by providing a clean data model. That's what lets different groups (database engineers, application developers) work together effectively.

The book's opening claim is strong: data models are "perhaps the most important part of developing software", because they affect not only how software is written but **how we think about the problem**. Some data and queries are easy to express in one model and awkward in another. The rest of the chapter explores those trade-offs.

---

## 📖 The Reveal: Declarative Query Languages

Many query languages in this chapter (SQL, Cypher, SPARQL, Datalog) are **declarative**:

| Declarative (SQL, Cypher…) | Imperative (Python, Java…) |
|---|---|
| You specify the **pattern** of data you want: conditions, sorting, grouping, aggregation | You write an **algorithm**: which operations, in which order |
| The **query optimizer** picks indexes, join algorithms and execution order | You pick everything yourself |
| The engine can improve (e.g., run in parallel) **without changing your query** | You must rewrite your code to benefit |

The book highlights parallelism as an example: a database may execute a declarative query across multiple CPU cores and machines without you implementing that parallelism, which would be "a lot of work" in a hand-coded algorithm.

---

## 🔑 Critical Concept: Abstraction Lets Both Sides Evolve

This is the same idea as Chapter 2's maintainability section: **SQL is an abstraction**. Because your query says only *what* you want, the people building the database are free to change *how* it's done (new index types, better join algorithms, parallel execution), and every query benefits automatically.

The flip side: when the query optimizer makes a bad choice, you need to understand the layer below (indexes, storage) to fix it. That's why Chapter 4 exists.

---

## 🧪 Checkpoint Quiz

### Q1: Spot the Layers
```
QUESTION:
A mobile banking app shows a list of transactions. Describe the four
layers of data models involved, from the real world down to hardware,
using this app as the example.
```
```
CORRECT_ANSWER:
1. Application layer: real-world concepts (customers, accounts, money
   transfers) modeled as objects/data structures in the app code, e.g.,
   a Transaction class with amount, date, counterparty, and APIs to
   list or create transactions.
2. General-purpose data model: those objects stored as rows in
   relational tables (accounts, transactions), or as JSON documents.
3. Storage engine: the database represents those tables as bytes in
   memory and on disk (data files, indexes) and over the network.
4. Hardware: bytes represented as electrical charges, magnetic fields,
   light pulses in fiber, etc.

Each layer hides the complexity of the one below it.

GRADING_RUBRIC:
- Must name four distinct layers in the right order
- Must apply them to the banking example
- Must state that each layer hides the complexity below it
```

### Q2: What the Optimizer May Do
```
QUESTION:
Name three decisions that a database's query optimizer can make for a
declarative query, which an imperative program would have to hard-code.
```
```
CORRECT_ANSWER:
Any three of:
- Which indexes to use (or whether to scan the whole table)
- Which join algorithm to use (e.g., nested loop, hash join, merge join)
- In which order to execute parts of the query (e.g., which table to
  join first, filter before or after joining)
- Whether to execute in parallel across cores or machines

GRADING_RUBRIC:
- Three valid optimizer decisions
- Indexes, join algorithms and execution order are the ones named in
  the book; parallelism is also mentioned
```

### Q3: When Declarative Isn't Enough
```
QUESTION:
Give one situation where you might still prefer to write imperative code
instead of a declarative query, and explain the trade-off.
```
```
CORRECT_ANSWER:
Examples:
- Complex logic that the query language can't express well (e.g.,
  calling an external service per record, custom business rules,
  iterative algorithms), where forcing it into SQL is unreadable.
- Incremental "data wrangling" by a data scientist, step by step (the
  DataFrame style discussed later in the chapter).

Trade-off: you gain control and expressiveness but lose the optimizer's
help, automatic parallelism, and future engine improvements; you also
usually move data out of the database to process it.

GRADING_RUBRIC:
- Must give a plausible situation
- Must state what is lost (optimizer, parallelism, improvements without
  code changes)
- Bonus: mentioning moving computation to the data vs data to the code
```

---

## 💡 Key Takeaway

> **Applications are layers of data models, each hiding the one below; declarative query languages state what data you want, not how to get it, which lets the database choose indexes, join order and parallelism, and get faster without your queries changing.**

---

## 🔗 What's Next

The best-known data model is relational. Its most popular challenger is the document model. Let's see where each fits.

→ [Module 2: The Object-Relational Mismatch & the Document Model](./02-module-relational-vs-document.md)
