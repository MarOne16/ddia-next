---
book_pages: "134-141"
pdf_pages: "158-165"
---

# Module 7: Column-Oriented Storage for Analytics

## 🎯 Learning Objective
Understand how cloud data warehouses are built from separate components, why column-oriented storage makes analytical queries fast, how bitmap and run-length encoding compress columns, how to choose a sort order, and how a column store still accepts writes.

---

## 🎭 Situation: The Grocery Chain Query

You're the data engineer at a grocery chain. The `fact_sales` table holds **40 billion rows** with **120 columns**, stored in a row-oriented PostgreSQL replica. An analyst runs this query (the book's Example 4-1):

```sql
SELECT
  dim_date.weekday, dim_product.category,
  SUM(fact_sales.quantity) AS quantity_sold
FROM fact_sales
  JOIN dim_date    ON fact_sales.date_key   = dim_date.date_key
  JOIN dim_product ON fact_sales.product_sk = dim_product.product_sk
WHERE
  dim_date.year = 2024 AND
  dim_product.category IN ('Fresh fruit', 'Candy')
GROUP BY
  dim_date.weekday, dim_product.category;
```

It runs for **47 minutes**. The CFO asks:

> *"We have indexes on date_key and product_sk. Why does a simple sum take most of an hour? And why do vendors keep telling us to move to a 'columnar' warehouse?"*

---

## 🤔 YOUR TURN — Why Is It Slow?

```
QUESTION_1:
1. How many of the 120 columns of fact_sales does this query actually
   need? Name them.
2. In row-oriented storage, why don't the indexes on date_key and
   product_sk save the query?
3. Explain column-oriented storage. How does a column store rebuild a
   full row if it needs to?
4. Do column stores really store a whole column (40 billion values) as
   one unit? How are they laid out in practice, and how does that help
   date-range queries?
```

```
CORRECT_ANSWER_1:
1. Three: date_key, product_sk and quantity. A typical warehouse query
   accesses only four or five of a fact table's columns; SELECT * is
   rarely needed for analytics.

2. The indexes tell the engine where the matching rows are, but a
   row-oriented engine stores all values of a row together, so it must
   still load every matching row (all 120 attributes) from disk into
   memory, parse it and filter out what doesn't match. The query touches
   a huge number of rows (all fruit and candy sales in 2024), so this
   takes a long time.

3. Instead of storing all values of a row together, store all values of
   each column together. A query then reads and parses only the columns
   it uses. Every column stores the rows in the same order, so to rebuild
   row 23 you take the 23rd entry of each column.

4. No. The table is broken into blocks of thousands or millions of rows,
   and within each block the values of each column are stored
   separately. Blocks often cover a particular timestamp range, so a
   query loads only the needed columns from the blocks that overlap its
   date range.

GRADING_RUBRIC:
- Must identify the 3 columns
- Must explain that row storage loads entire 120-column rows even with
  indexes
- Must define columnar storage and row reconstruction by position
- Must describe row blocks with per-column storage and date-range
  pruning
- Bonus: noting that columnar storage also applies to nonrelational
  data (Parquet, Dremel-style shredding)
```

---

## 📖 The Reveal: The Modern Warehouse and Column Storage

### Cloud data warehouses

A data warehouse and an OLTP database both speak SQL, but their internals differ because they serve very different query patterns. Cloud-native warehouses (**BigQuery, Redshift, Snowflake**) **decouple compute from storage**: data lives in **object storage**, so storage and query capacity scale independently. Open source warehouses (Hive, Trino, Spark) are breaking apart into separate components:

| Component | Role | Examples |
|---|---|---|
| **Query engine** | Parse, optimize and run SQL in parallel | Trino, Presto, Apache DataFusion |
| **Storage format** | Encode a table's rows as bytes in files | Parquet, ORC, Lance, Nimble |
| **Table format** | Which files make up a table; inserts and deletes on immutable files, time travel, transactions | Apache Iceberg, Delta |
| **Data catalog** | Which tables are in a database; create, rename, drop | Polaris, Unity Catalog, Iceberg catalog |

Some products (SQL Server, SAP HANA, SingleStore) support both OLTP and analytics (**HTAP**), but these are increasingly two separate engines behind a common SQL interface.

### Row vs column

```
Row-oriented (one row stored contiguously)
  [date=140102, product=69, store=4, ..., quantity=1] [date=140102, product=69, ...] ...

Column-oriented (one file or segment per column, same row order)
  date_key:    140102 140102 140102 140102 140103 140103 ...
  product_sk:      69     69     69     74     31     31 ...
  quantity:         1      3      1      1      2      1 ...
```

Columnar storage is used in almost all analytical databases today: **Snowflake, DuckDB, Pinot, Druid**, file formats **Parquet, ORC, Lance, Nimble**, in-memory **Apache Arrow** and **Pandas/NumPy**, and time-series databases like InfluxDB IOx and TimescaleDB.

⚠️ Don't confuse it with the **wide-column (column-family)** model of Bigtable, Accumulo and HBase: despite the name, those are **row-oriented**.

---

## 🤔 YOUR TURN — Compress and Sort

```
QUESTION_2:
fact_sales has 40 billion rows but only 100,000 distinct product_sk
values and 300 distinct store_sk values.

1. Explain bitmap encoding of the product_sk column. Why are these
   bitmaps usually compressible, and how? What do roaring bitmaps add?
2. Show how bitmaps answer:
   a) WHERE product_sk IN (31, 68, 69)
   b) WHERE product_sk = 30 AND store_sk = 3
   Why does (b) work across two different columns?
3. You can sort the table. Why can't you sort each column
   independently? Most queries target recent date ranges, often grouped
   by product. Which sort keys do you choose, in what order, and what
   happens to compression?
4. Inserting a single row into the middle of a sorted, compressed column
   store is very expensive. How do warehouses like Snowflake and Druid
   handle writes, and how do queries still see the newest data?
```

```
CORRECT_ANSWER_2:
1. For a column with n distinct values, create n bitmaps, one per value,
   with one bit per row (1 if the row has that value). With 100,000
   distinct products, each bitmap is mostly 0s (sparse), so it can be
   run-length encoded: store counts of consecutive 0s and 1s. Roaring
   bitmaps switch between the plain and run-length representations,
   using whichever is more compact.

2. a) Load the bitmaps for 31, 68 and 69 and compute their bitwise OR.
   b) Load the bitmap for product_sk = 30 and the one for store_sk = 3
      and compute their bitwise AND. This works because all columns
      store rows in the same order, so the kth bit in one column's bitmap
      is the same row as the kth bit in another's.

3. Sorting columns independently would break the link between values of
   the same row (the kth item of each column must belong to the same
   row). The data must be sorted a whole row at a time, even though it's
   stored by column. Choose date_key as the first sort key (queries scan
   only the recent range) and product_sk as the second (sales of the
   same product on the same day are grouped together). The first sort
   key gets long runs of repeated values, which run-length encoding
   compresses to a few kilobytes even for billions of rows; the second
   compresses less well, and later columns are close to random order.

4. A log-structured approach: writes first go to a row-oriented, sorted,
   in-memory store. When enough have accumulated, they're merged with
   the column-encoded files on disk and written to new files in bulk
   (old files stay immutable, which suits object storage). Queries
   combine the on-disk column data with the recent in-memory writes; the
   engine hides this, so inserts, updates and deletes are reflected
   immediately.

GRADING_RUBRIC:
- Must describe one bitmap per distinct value, sparse bitmaps,
  run-length encoding, roaring bitmaps
- Must use OR for IN and AND for multi-column conditions, explaining
  the shared row order
- Must explain that sorting is by whole rows and choose date_key then
  product_sk, with compression strongest on the first key
- Must describe the in-memory row store merged in bulk into immutable
  column files
- Bonus: noting that bulk writes amortize the cost of rewriting
  compressed columns
```

---

## 📖 The Reveal: Compression, Sort Order and Writes

### Bitmap encoding
```
product_sk column:  69  69  69  69  74  31  31  31  31  29  30  30  31  31  31  68  69  69

product_sk = 31:     0   0   0   0   0   1   1   1   1   0   0   0   1   1   1   0   0   0
run-length:          5 zeros, 4 ones, 3 zeros, 3 ones, (rest zeros)
```
Columns usually have **far fewer distinct values than rows**, so bitmaps are sparse and compress extremely well. Bitwise **OR** handles `IN (...)`, and bitwise **AND** combines conditions on different columns. Bitmaps can even answer graph queries, such as users followed by X who also follow Y.

### Sort order
- Sort **entire rows**, not individual columns.
- Pick sort keys from common queries: **first key** = what queries filter by most (often the date), **second key** = what groups rows within it.
- **Compression is strongest on the first sort key** (long runs), weaker on the second and third, and later columns end up close to random order.

### Writing
Warehouse writes are usually **bulk imports (ETL)**. Bulk writes amortize the cost of rewriting compressed columns. Recent writes sit in an **in-memory, row-oriented, sorted store**, get merged in bulk into **new immutable column files** (a good fit for object storage), and queries **combine both**. Snowflake, Vertica, Pinot and Druid all work this way. It's the LSM idea applied to analytics.

---

## 🧪 Checkpoint Quiz

### Q1: Row or Column?
```
QUESTION:
For each query, would row-oriented or column-oriented storage serve it
better, and why?
a) Fetch the full profile of user 8812 (60 columns)
b) Average order value per country over the last 3 years
c) Count of events per hour for a dashboard over 10 billion events
```
```
CORRECT_ANSWER:
a) Row-oriented: all 60 values sit next to each other, so it's one
   small read. A column store would have to fetch from 60 columns.
b) Column-oriented: it needs only a few columns over a huge number of
   rows, so it reads just those columns, compressed.
c) Column-oriented: it scans only the timestamp column (sorted by time,
   which compresses very well) over billions of rows.

GRADING_RUBRIC:
- a row, b column, c column
- Must justify by the number of columns versus rows touched
```

### Q2: Wide-Column Confusion
```
QUESTION:
A colleague says: "HBase is a column database, so it's great for our
analytical aggregates." What's wrong with this reasoning?
```
```
CORRECT_ANSWER:
HBase (like Bigtable and Accumulo) uses the wide-column (column-family)
data model, where a row can have thousands of columns and rows don't
need the same columns. Despite the name, wide-column databases are
row-oriented: they store all values from a row together. They don't get
the benefits of column-oriented storage (reading only the needed
columns, column compression, vectorized scans).

GRADING_RUBRIC:
- Must state that wide-column databases are row-oriented
- Must explain the missing columnar benefits
```

### Q3: Order the Keys
```
QUESTION:
A clickstream table is queried mostly as "events for customer X in the
last 7 days", across 50 million customers. Compare sort orders (date,
customer_id) and (customer_id, date): which helps the query more, and
which column compresses best in each case?
```
```
CORRECT_ANSWER:
(customer_id, date) groups each customer's events together, so the query
for one customer reads a small contiguous range, then narrows by date.
With (date, customer_id), the last 7 days are contiguous but one
customer's events are scattered through that range, so more data is
read. Compression is strongest on the first sort key: customer_id in the
first order, date in the second. Date has far fewer distinct values than
customer_id, so it gives longer runs as the first key. The choice trades
compression against query locality, and it depends on which queries
dominate.

GRADING_RUBRIC:
- Must reason about which sort order makes the query's data contiguous
- Must state that the first sort key compresses best
- Must acknowledge the trade-off ("it depends" on dominant queries)
```

---

## 💡 Key Takeaway

> **Analytical queries touch few columns but billions of rows, so column-oriented storage reads only the needed columns, compresses them with bitmaps and run-length encoding (best on the first sort key), and accepts writes by buffering them in memory and merging them in bulk into immutable column files.**

---

## 🔗 What's Next

Reading less data is half the battle. The other half is the CPU time spent processing billions of values, and avoiding the work entirely by precomputing.

→ [Module 8: Query Execution, Materialized Views & Data Cubes](./08-module-query-execution-and-cubes.md)
