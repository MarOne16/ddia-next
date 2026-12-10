---
book_pages: "27-30"
pdf_pages: "27-30"
---

# Module 2: Operational vs. Analytical Systems

## 🎯 Learning Objective
Understand why operational (OLTP) and analytical (OLAP) systems must be separated, who uses each, and how their access patterns fundamentally differ.

---

## 🎭 Situation: The Friday Afternoon Crisis

You're a senior data engineer at a mid-size e-commerce company. It's Friday at 4 PM. The VP of Sales storms into Slack:

> *"I need to know: what was our average order value by region for Q1, broken down by product category, compared to last year? The board meeting is Monday."*

Meanwhile, the on-call engineer is panicking:

> *"The website is crawling! Response times jumped from 50ms to 3 seconds. Users are abandoning carts. We're losing money every minute!"*

Your DBA investigates and finds: the VP's analyst just ran a massive `SELECT` with `GROUP BY`, `JOIN`, and `AVG()` across 50 million rows... **directly on the production database.**

---

## 🤔 YOUR TURN — Diagnose the Problem

```
QUESTION_1:
Before reading further, answer these questions:

1. Why did the analyst's query slow down the website?
2. Why can't you just tell the analyst to "run it later"?
3. What's the fundamental architectural mistake here?
4. If you could redesign this system, how would you separate concerns?
```

```
CORRECT_ANSWER_1:
1. The analyst's query scanned 50 million rows, consuming CPU, memory, 
   and I/O resources on the same database that serves the website. 
   Database resources are shared: locks, buffer pool, CPU, disk I/O. 
   The analytical query starved the operational queries of resources.

2. "Run it later" is a band-aid, not a solution:
   - Analysts need to explore data interactively (they don't know the 
     exact query upfront — they iterate)
   - Business decisions can't always wait
   - Even at night, batch jobs might conflict with maintenance windows

3. The fundamental mistake is using ONE database for TWO fundamentally 
   different access patterns:
   - The website needs: fast point queries (get order #12345), low latency, 
     high concurrency, read/write
   - The analyst needs: full table scans, aggregations over millions of rows, 
     complex joins, read-only

4. Separate into:
   - OPERATIONAL SYSTEM (OLTP): Handles the website. Optimized for point 
     queries, low latency, high concurrency, read/write.
   - ANALYTICAL SYSTEM (OLAP): A separate database (data warehouse) where 
     analysts can run heavy queries without affecting production.
   - A data pipeline (ETL) to copy data from operational → analytical system.

GRADING_RUBRIC:
- Must identify resource contention as the root cause
- Must articulate the two different access patterns
- Must propose separation as the solution
- Bonus: mentioning specific database internals (locks, buffer pool, I/O)
- Common misconception: "Just add read replicas" — this helps, but 
  analytical queries still have fundamentally different optimization needs
```

---

## 📖 The Reveal: OLTP vs. OLAP

Kleppmann identifies **three types of people** who work with data in an organization:

1. **Backend Engineers** — Build services that handle requests (reading/writing data for users)
2. **Business Analysts** — Generate reports for management (BI, dashboards)
3. **Data Scientists** — Look for novel insights, build ML models

Groups 2 and 3 perform **analytics**: they look at data that users and services have generated, but they generally **do not modify** this data.

This leads to the fundamental split:

![OLTP vs OLAP comparison](./assets/oltp_vs_olap.png)

### The Key Differences

| Characteristic | Operational (OLTP) | Analytical (OLAP) |
|---|---|---|
| **Read pattern** | Point queries (fetch by key) | Aggregate over millions of rows |
| **Write pattern** | Create/update/delete individual records | Bulk import (ETL) or event stream |
| **Human users** | End users of web/mobile app | Internal analysts, data scientists |
| **Machine users** | Authorization checks | Fraud/abuse detection |
| **Query types** | Fixed, predefined by application | Arbitrary, ad-hoc exploration |
| **Query volume** | Lots of small queries | Few complex queries |
| **Data represents** | Latest state (current point in time) | History of events over time |
| **Dataset size** | GB to TB | TB to PB |

---

## 🤔 YOUR TURN — Classify These Queries

```
QUESTION_2:
For each query below, classify it as OLTP or OLAP and explain why:

a) SELECT * FROM users WHERE id = 42;

b) SELECT region, AVG(order_total) FROM orders 
   WHERE created_at >= '2025-01-01' GROUP BY region;

c) UPDATE products SET stock = stock - 1 WHERE id = 789;

d) SELECT product_category, COUNT(*) as purchase_count 
   FROM orders JOIN products ON orders.product_id = products.id 
   WHERE orders.created_at BETWEEN '2024-01-01' AND '2025-01-01'
   GROUP BY product_category ORDER BY purchase_count DESC LIMIT 10;

e) INSERT INTO orders (user_id, product_id, amount) VALUES (42, 789, 29.99);

f) SELECT u.country, COUNT(DISTINCT u.id) as active_users
   FROM users u JOIN sessions s ON u.id = s.user_id
   WHERE s.last_active >= NOW() - INTERVAL '30 days'
   GROUP BY u.country;
```

```
CORRECT_ANSWER_2:
a) OLTP — Point query by primary key. Fast, single row lookup. 
   This is what your website does hundreds of thousands of times per second.

b) OLAP — Aggregation (AVG) over a time range, grouped by a dimension. 
   Classic BI/reporting query.

c) OLTP — Single row update by primary key. Happens when a user places 
   an order. Needs to be fast and atomic.

d) OLAP — Complex JOIN + aggregation + sorting across a full year of data. 
   This scans potentially millions of rows. Classic "top products" report.

e) OLTP — Single row insert. This is a write from user action 
   (placing an order). Needs low latency.

f) OLAP — Aggregation with JOIN, time-based filter, COUNT DISTINCT. 
   This is a "monthly active users by country" dashboard query. 
   Scans all sessions from the last 30 days.

GRADING_RUBRIC:
- All 6 must be correctly classified
- Key signal for OLTP: single row, by key, read or write, latency-sensitive
- Key signal for OLAP: aggregate functions, GROUP BY, JOINs, time ranges, 
  scans many rows
- Common misconception: "Any SELECT is OLTP" — No! The pattern matters, 
  not the SQL keyword
```

---

## 🏗️ The Roles That Emerged

The separation of OLTP and OLAP created **new specialized roles**:

```
QUESTION_3:
Two new roles have emerged at the intersection of operational and 
analytical systems. Before reading further:

1. What would you call someone who knows how to integrate operational 
   and analytical systems and manages data infrastructure?
2. What would you call someone who models and transforms data to make 
   it useful for analysts and data scientists?

Think about what skills each role would need.
```

```
CORRECT_ANSWER_3:
1. DATA ENGINEER — Integrates operational and analytical systems. 
   Responsible for data pipelines (ETL/ELT), data infrastructure, 
   ensuring data flows correctly from operational systems to warehouses/lakes.
   Skills: SQL, Python, pipeline orchestration (Airflow/Dagster), 
   cloud infrastructure, database internals.

2. ANALYTICS ENGINEER — Models and transforms data within the analytical 
   system to make it useful for business analysts and data scientists.
   Skills: SQL (especially dbt), data modeling, understanding of business 
   logic, documentation, testing.

The key distinction: Data Engineers focus on the INFRASTRUCTURE (how data 
moves), while Analytics Engineers focus on the DATA MODEL (how data is 
structured for consumption).

GRADING_RUBRIC:
- Must identify both roles correctly
- Must articulate the distinction between infrastructure vs. modeling
- Bonus: mentioning specific tools (dbt for analytics engineering, 
  Airflow/Dagster for data engineering)
```

---

## 🔎 Deep Dive: Product Analytics — The Third Category

Kleppmann introduces a category that doesn't fit neatly into OLTP or OLAP:

> **Product Analytics / Real-time Analytics** — Analytical workloads (aggregations over many records) embedded into user-facing products.

```
QUESTION_4:
Consider these three systems: Apache Pinot, Apache Druid, and ClickHouse.

They handle analytical queries (aggregations, scans) but are designed for 
LOW-LATENCY responses in user-facing products.

Give 2 concrete examples of features in a real product that would need 
this kind of system (analytical queries with low latency, embedded in the 
product itself, not for internal analysts).
```

```
CORRECT_ANSWER_4:
Examples of product analytics / real-time analytics:

1. LinkedIn's "Who viewed your profile" — Aggregates view events across 
   millions of profiles in real-time, showing counts and trends to each 
   user. This is an analytical query (COUNT, GROUP BY time) but served 
   to end users with low latency.

2. Uber's surge pricing — Continuously aggregates supply (available drivers) 
   and demand (ride requests) by geographic area in real-time to calculate 
   pricing. Analytical workload (spatial aggregation) but must respond 
   in milliseconds.

3. Spotify's "X people are listening to this song right now" — Real-time 
   count of active listeners per track. Aggregate query served to users.

4. Twitter/X's trending topics — Real-time aggregation of hashtag frequency 
   over sliding time windows, displayed to all users.

Key distinction from traditional OLAP:
- Traditional OLAP: batch ingestion, high-throughput queries, for internal use
- Product analytics: real-time ingestion, low-latency queries, user-facing

GRADING_RUBRIC:
- Must give at least 2 valid examples
- Must explain why these are different from traditional OLAP
- Key insight: these systems ingest data in REAL-TIME and serve 
  LOW-LATENCY queries (unlike traditional OLAP which is batch-oriented)
- Bonus: mentioning specific systems (Pinot, Druid, ClickHouse)
```

---

## 🤔 YOUR TURN — The Access Control Angle

```
QUESTION_5:
Kleppmann makes an important observation about query freedom:

"In operational systems, users are generally NOT allowed to construct 
custom SQL queries..."

"On the other hand, analytical databases usually give their users the 
freedom to write arbitrary SQL queries..."

Why is this? Think about it from THREE angles:
1. Security
2. Performance
3. Purpose

Then: What kind of interface do OLTP users interact through instead 
of raw SQL?
```

```
CORRECT_ANSWER_5:
1. SECURITY: If end users could write arbitrary SQL against the operational 
   database, they could potentially:
   - Read other users' data (SELECT * FROM users)
   - Modify data they shouldn't (UPDATE, DELETE)
   - Access sensitive columns (passwords, payment info)
   OLTP systems run FIXED queries baked into application code, which acts 
   as a security boundary.

2. PERFORMANCE: An arbitrary query could:
   - Do a full table scan on a billion-row table
   - Create expensive JOINs that lock tables
   - Consume all available connections
   This would degrade performance for ALL users. Fixed queries are 
   pre-optimized and their resource usage is predictable.

3. PURPOSE: 
   - OLTP serves interactive users doing predictable actions (login, 
     browse, purchase). The queries are known in advance.
   - OLAP serves analysts EXPLORING data. They don't know what they're 
     looking for until they look. They need freedom to write arbitrary 
     queries.

Interface: OLTP users interact through APPLICATION UI (web/mobile app), 
which translates their actions into predefined SQL queries. They never 
see or write SQL. Analysts interact through SQL clients, BI tools 
(Tableau, Looker, Power BI), or notebooks (Jupyter).

GRADING_RUBRIC:
- Must address all 3 angles (security, performance, purpose)
- Must identify that OLTP queries are "baked into application code"
- Must identify the application UI as the OLTP user interface
- Bonus: mentioning BI tools by name for the OLAP side
```

---

## 🧪 Checkpoint Quiz

### Q1: Scenario Classification
```
QUESTION:
Your company has these systems. Classify each as Operational or Analytical:

a) The PostgreSQL database powering the checkout flow

b) A Snowflake data warehouse used by the finance team

c) A Redis cluster caching user sessions

d) A ClickHouse cluster showing real-time sales dashboards on the office TV

e) The MongoDB database storing user preferences

f) A Spark job that runs nightly to calculate customer lifetime value
```

```
CORRECT_ANSWER:
a) OPERATIONAL — serves end users, OLTP workload, read/write

b) ANALYTICAL — used by internal team, OLAP workload, read-mostly

c) OPERATIONAL — serves end users (session management), low-latency cache

d) This is a HYBRID case — real-time analytics (product analytics). 
   It runs ANALYTICAL queries but serves an operational purpose. 
   ClickHouse is designed for this "real-time OLAP" use case.

e) OPERATIONAL — serves end users, stores mutable state, OLTP workload

f) ANALYTICAL — batch processing, aggregation, not user-facing

GRADING_RUBRIC:
- a, b, c, e, f should be correctly classified
- For d: accept either "analytical" or "hybrid/product analytics" 
  with good justification
- Key insight: the classification depends on WHO uses it and HOW, 
  not on the technology itself
```

### Q2: Critical Thinking
```
QUESTION:
A junior engineer proposes: "Why don't we just add read replicas to our 
PostgreSQL database and point the analysts at those replicas? That way 
they can run heavy queries without affecting production."

Is this a good idea? What problems does it solve? What problems remain?
```

```
CORRECT_ANSWER:
This is a PARTIALLY good idea that solves the IMMEDIATE problem but 
misses the FUNDAMENTAL one.

What it solves:
✅ Analysts no longer compete with production for CPU/IO/memory
✅ Quick to set up (most managed databases support read replicas)
✅ No data pipeline needed — the replica has the same data

What problems remain:
❌ SCHEMA MISMATCH: The operational schema is optimized for OLTP 
   (normalized, row-oriented). Analytical queries benefit from 
   denormalized, columnar storage (star/snowflake schemas).
❌ DATA SILOS: Analysts need data from MULTIPLE operational systems 
   (CRM + inventory + payments). A replica of one database doesn't 
   solve the cross-system JOIN problem.
❌ HISTORICAL DATA: Operational databases store current state. 
   Analysts need historical trends. Where do you keep 5 years of 
   order history if the operational DB only needs the last 6 months?
❌ DATA QUALITY: Raw operational data needs cleaning, deduplication, 
   and transformation before it's useful for analysis.
❌ COST: Analytical queries on a row-oriented PostgreSQL replica will 
   be orders of magnitude slower than on a columnar warehouse like 
   Snowflake or BigQuery.

Bottom line: Read replicas are a reasonable FIRST STEP for small teams, 
but every growing organization eventually needs a proper data warehouse.

GRADING_RUBRIC:
- Must acknowledge it's partially valid (not dismiss it entirely)
- Must identify at least 3 remaining problems
- Key insight: the schema/data layout is fundamentally different 
  between OLTP and OLAP (this is the REAL reason for separation)
- Bonus: mentioning columnar vs. row-oriented storage
- Bonus: mentioning the data silo problem
```

---

## 💡 Key Takeaway

> **Operational systems (OLTP) and analytical systems (OLAP) serve different people, answer different questions, use different query patterns, and need different optimizations. Forcing them onto the same database is like using a sports car to haul freight — it technically works until it doesn't.**

---

## 🔗 What's Next

Now that you understand WHY we separate operational and analytical systems, let's explore HOW data flows between them.

→ [Module 3: The Data Pipeline Journey — Warehouses, Lakes & Beyond](./03-module-data-pipeline-journey.md)
