---
book_pages: "142-145"
pdf_pages: "166-169"
---

# Module 8: Query Execution, Materialized Views & Data Cubes

## 🎯 Learning Objective
Understand why analytical engines can't interpret queries row by row, compare query compilation with vectorized processing, and decide when to precompute results with materialized views or data cubes and when to keep querying the raw data.

---

## 🎭 Situation: The CPU-Bound Warehouse

Your company's in-house analytics engine reads Parquet files quickly; disk throughput is no longer the bottleneck. But profiling shows that **85% of query time is spent on the CPU**, inside a loop that walks through each row and checks a data structure describing the query to decide which comparisons to make.

At the same time, the executive dashboard runs the same 12 aggregate queries ("total sales per store yesterday", "revenue by product by week"…) **every 5 minutes**, each scanning about 2 billion rows.

The head of data asks:

> *"Should we rewrite the engine to compile queries, or switch to a vectorized engine like DuckDB? And why are we recomputing the same sums 288 times a day?"*

---

## 🤔 YOUR TURN — Make the CPU Fast

```
QUESTION_1:
1. Why is the current approach, which behaves like an interpreter for a
   programming language, too slow for analytics?
2. Describe query compilation. What tools and ideas does it borrow?
3. Describe vectorized processing. Walk through how it would find "all
   sales of bananas in store 7" using bitmaps.
4. The two approaches are very different, yet both are fast. Name the
   characteristics of modern CPUs that both exploit.
```

```
CORRECT_ANSWER_1:
1. For every row, the interpreter checks a data structure representing
   the query to work out which comparisons or calculations to perform on
   which columns. When a query scans millions or billions of rows, this
   per-row overhead dominates CPU time.

2. The engine takes the SQL query and generates code that executes it:
   iterate over the rows, look at the columns of interest, perform the
   comparisons and calculations, and copy matching values to an output
   buffer. It then compiles that code to machine code, often with an
   existing compiler such as LLVM, and runs it on the column-encoded data
   in memory. This is similar to just-in-time (JIT) compilation in the
   JVM.

3. The query is interpreted, but it processes many values of a column
   in a batch instead of row by row, using a fixed set of operators built
   into the database. Pass the product_sk column and the ID for bananas
   to an equality operator and get back a bitmap (1 where it matches).
   Pass the store_sk column and store 7 to the same operator and get a
   second bitmap. Pass both to a bitwise AND operator: the result has a 1
   for every sale of bananas in store 7.

4. Preferring sequential memory access to reduce cache misses; doing most
   of the work in tight inner loops (few instructions, no function calls)
   to keep the CPU pipeline busy and avoid branch mispredictions; using
   parallelism (multiple threads and SIMD instructions); and operating
   directly on compressed data without decoding it, which saves memory
   allocation and copying.

GRADING_RUBRIC:
- Must explain the per-row interpretation overhead
- Must describe code generation plus compilation (LLVM/JIT)
- Must describe batch operators producing bitmaps combined with AND
- Must name at least three of the four CPU characteristics
- Bonus: mentioning that query plans are made of operators that can be
  distributed across machines
```

---

## 📖 The Reveal: Compilation vs Vectorization

A complex analytical query becomes a **query plan** made of **operators**, possibly distributed across machines. The planner chooses which operators to use, in what order and where. Inside each operator, the engine filters values, matches sets (for joins) and combines columns.

For billions of rows, CPU time matters as much as disk I/O. The simplest operator is **like an interpreter**, and that's too slow. Two alternatives have emerged:

| | Query compilation | Vectorized processing |
|---|---|---|
| Idea | Generate code for this specific query and compile it to machine code (often with **LLVM**), like a **JIT** | Interpret the query, but run **predefined operators on batches** of column values |
| Unit of work | Row by row, in tight generated code | A whole batch of values per operator call |
| Example | Generated loop: check product, check store, copy to output | `equals(product_sk, bananas)` → bitmap; `equals(store_sk, 7)` → bitmap; `AND` |

```
product_sk = bananas:  0 1 1 0 0 1 0 1
store_sk   = 7:        1 1 0 0 1 1 0 0
                       ─────────────── bitwise AND
result:                0 1 0 0 0 1 0 0   ← bananas sold in store 7
```

Both are used in practice, and both rely on the same CPU-friendly techniques:
- **Sequential memory access** → fewer cache misses
- **Tight inner loops** → full pipeline, no branch mispredictions
- **Parallelism** → threads and **SIMD** instructions
- **Operating directly on compressed data** → no decoding, no extra allocation or copying

---

## 🤔 YOUR TURN — Precompute or Not?

```
QUESTION_2:
1. What's the difference between a virtual view and a materialized view?
   What does a materialized view cost?
2. Explain a data cube (OLAP cube) using a two-dimensional example with
   date_key and product_sk, and the aggregate SUM(net_price). How do you
   get "sales per product regardless of date"?
3. The fact table actually has five dimensions: date, product, store,
   promotion and customer. Which of these dashboard queries can a cube
   over those dimensions answer instantly, and which can't it answer?
   a) Total sales per store yesterday
   b) Share of sales from items priced above $100
4. Given that limitation, what does the book say most warehouses do?
```

```
CORRECT_ANSWER_2:
1. A virtual view is a shortcut for writing queries: when you read from
   it, the SQL engine expands it into its underlying query on the fly. A
   materialized view is an actual copy of the query results written to
   disk. It must be updated when the underlying data changes (some
   databases do this automatically; systems like Materialize specialize
   in it), which means more work on writes, but reads get faster for
   repeated queries.

2. Draw a grid with dates on one axis and products on the other. Each
   cell holds SUM(net_price) of all facts for that date–product pair.
   Applying the same aggregate along a row or column reduces it by one
   dimension: summing each product's column across all dates gives sales
   per product regardless of date (and vice versa for sales per date).

3. a) Yes: read the totals along the store and date dimensions directly,
      with no need to scan millions of rows.
   b) No: price isn't one of the cube's dimensions, so the cube can't
      split sales by item price. You need the raw data.

4. Keep as much raw data as possible, and use aggregates such as data
   cubes only as a performance boost for certain queries.

GRADING_RUBRIC:
- Must distinguish virtual (expanded on the fly) from materialized
  (stored copy that must be maintained), with write cost vs read gain
- Must explain the grid of aggregates and reducing by one dimension
- Must answer (a) yes and (b) no because price isn't a dimension
- Must state the book's recommendation: raw data first, cubes as a
  boost
```

---

## 📖 The Reveal: Materialized Views and Data Cubes

A **virtual view** is just a stored query, expanded when you read it. A **materialized view** is a stored copy of the results. It must be kept up to date as data changes (Materialize specializes in this), which costs **more work on writes** and gives **faster reads** for queries that repeat.

**Materialized aggregates** go further. Warehouse queries are full of `COUNT`, `SUM`, `AVG`, `MIN` and `MAX`, so why recompute the same sums every time? A **data cube** (**OLAP cube**) is a grid of aggregates grouped by several dimensions:

```
                 product_sk →
                 31     32     33     ...  │ total by date
date_key  140101  149.60  31.01  ...      │   ...
   ↓      140102  132.18  ...             │   ...
          140103  ...                     │   ...
          ────────────────────────────────┤
total by product  ...    ...    ...       │  grand total
```

With five dimensions (date, product, store, promotion, customer) it's a five-dimensional hypercube, but the principle is the same.

| | Data cube | Raw data |
|---|---|---|
| Speed | Very fast: effectively precomputed | Must scan rows |
| Flexibility | Only questions along its dimensions | Any question |
| Example it can't answer | "Share of sales from items costing more than $100" (price isn't a dimension) | – |

That's why **most data warehouses keep as much raw data as possible** and use cubes only as a **performance boost for certain queries**.

---

## 🧪 Checkpoint Quiz

### Q1: Which Technique?
```
QUESTION:
Match each situation to query compilation, vectorized processing, a
materialized view, or a data cube:
a) A fixed set of operators runs on batches of 1,024 column values
b) The engine emits LLVM IR for each query and runs the machine code
c) A precomputed grid of revenue by (week, region, product line)
d) The stored result of one expensive join query, refreshed when the
   base tables change
```
```
CORRECT_ANSWER:
a) Vectorized processing
b) Query compilation
c) Data cube (materialized aggregates over several dimensions)
d) Materialized view

GRADING_RUBRIC:
- All four correct
- Bonus: noting that a data cube is a special case of a materialized
  view
```

### Q2: Fix the Dashboard
```
QUESTION:
Back to the dashboard that runs 12 aggregate queries every 5 minutes
over 2 billion rows. Propose a design, and explain one risk of relying
only on precomputed aggregates.
```
```
CORRECT_ANSWER:
Materialize the 12 aggregates: as materialized views or a data cube over
the dimensions the dashboard uses (store, date, product…), updated as
new data arrives, so the dashboard reads small precomputed results
instead of scanning 2 billion rows 288 times a day. This costs extra
work on writes. Risk: aggregates are inflexible. A new question along a
dimension that isn't in the cube (e.g., by price band) can't be
answered, so keep the raw data and query it for ad hoc analysis.

GRADING_RUBRIC:
- Must propose materialized views or a data cube for the repeated
  queries
- Must mention the write/maintenance cost
- Must name the loss of flexibility and keeping the raw data
```

### Q3: CPU Tricks
```
QUESTION:
Explain why "operating directly on compressed data" speeds up query
execution, using a run-length encoded column as an example.
```
```
CORRECT_ANSWER:
Decoding compressed data into a separate in-memory representation costs
memory allocation and copying. If an operator can work on the compressed
form, it skips that. For a run-length encoded column like "date_key =
140102 repeated 1,000,000 times", a filter on date_key can evaluate the
condition once for the whole run instead of a million times, and a COUNT
can just add the run length.

GRADING_RUBRIC:
- Must mention avoiding allocation and copying
- Must give a sensible example on run-length encoded data
```

---

## 💡 Key Takeaway

> **Analytical engines avoid row-by-row interpretation by either compiling each query to machine code or running vectorized operators on batches of column values, and they can skip work entirely with materialized views and data cubes, which are fast but inflexible, so raw data stays the source for anything new.**

---

## 🔗 What's Next

B-trees and LSM-trees index one attribute at a time. Maps, search boxes and "find similar" features need indexes that search several dimensions at once.

→ [Module 9: Multidimensional & Full-Text Indexes](./09-module-multidimensional-and-full-text.md)
