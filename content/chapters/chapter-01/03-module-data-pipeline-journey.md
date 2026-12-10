---
book_pages: "31-34"
pdf_pages: "31-34"
---

# Module 3: The Data Pipeline Journey — Warehouses, Lakes & Beyond

## 🎯 Learning Objective
Understand the evolution from data warehouses to data lakes and beyond, why each exists, and when to use which. Master the ETL/ELT distinction and the "sushi principle."

---

## 🎭 Situation: The Data Chaos at MegaCorp

You've just been hired as Head of Data Engineering at MegaCorp, a company with 200 employees. Here's what you inherit:

- **5 operational systems:** A Salesforce CRM, a Shopify store, a custom Node.js app with PostgreSQL, a Zendesk support system, and a legacy Java app with Oracle DB
- **The CEO wants:** "A single dashboard showing customer lifetime value combining purchase history, support tickets, and CRM data"
- **The data science team wants:** "Access to raw clickstream data to train recommendation models using Python and Spark"
- **The finance team wants:** "Monthly revenue reports by product line and region, in a BI tool"

The current state? Each team queries their own system directly. Nobody has a unified view of anything.

---

## 🤔 YOUR TURN — Design the Architecture

```
QUESTION_1:
Before reading further, sketch (in words) how you would architect 
the data flow at MegaCorp:

1. Where does each type of data currently live?
2. How do you unify it?
3. Where does the CEO's dashboard query run?
4. Where does the data science team get their raw data?
5. Where does finance get their reports?

Describe the systems you'd introduce and how data flows between them.
```

```
CORRECT_ANSWER_1:
Architecture:

SOURCE SYSTEMS (Operational / OLTP):
├── Salesforce CRM
├── Shopify (e-commerce)
├── PostgreSQL (custom app)
├── Zendesk (support)
└── Oracle DB (legacy app)
    │
    ▼ [ETL/ELT Pipelines]
    │
    ├──→ DATA WAREHOUSE (e.g., Snowflake, BigQuery)
    │    ├── Cleaned, transformed, unified schema
    │    ├── Star/snowflake schema for BI
    │    ├── CEO's dashboard (via Tableau/Looker) ← reads from here
    │    └── Finance reports (via BI tool) ← reads from here
    │
    └──→ DATA LAKE (e.g., S3 + Delta Lake / Iceberg)
         ├── Raw data in original format (Parquet, JSON, CSV)
         ├── Raw clickstream data
         └── Data science team ← reads from here using Spark/Python

Key decisions:
- DATA WAREHOUSE for structured BI queries (CEO dashboard, finance reports)
- DATA LAKE for raw/unstructured data (data science ML workloads)
- ETL pipelines (using Airflow/Dagster/dbt) to extract from sources, 
  transform, and load into both destinations
- The data lake can also feed the warehouse (lakehouse pattern)

GRADING_RUBRIC:
- Must introduce at least one centralized analytical system
- Must describe data flowing FROM operational systems TO analytical systems
- Must address all 3 consumer needs (CEO, data science, finance)
- Key insight: different consumers need different data formats
- Bonus: mentioning specific tools (dbt, Airflow, Snowflake, etc.)
- Bonus: mentioning the lakehouse pattern
```

---

## 📖 The Reveal: Data Warehousing

### Why Data Warehouses Exist

Kleppmann identifies **four reasons** why analysts shouldn't query operational databases directly:

![ETL into a data warehouse](./assets/etl_data_warehouse_lake.png)

1. **Data Silos** — The data you need is spread across multiple operational systems. You can't easily JOIN across Salesforce and Shopify.

2. **Schema Mismatch** — Operational schemas are normalized for write efficiency. Analytical queries need denormalized star/snowflake schemas.

3. **Performance Impact** — Analytical queries are expensive and would degrade operational system performance.

4. **Security/Compliance** — Operational systems might be in restricted networks. Giving analysts direct access creates security risks.

### The ETL Process

**E**xtract → **T**ransform → **L**oad

```
QUESTION_2:
What's the difference between ETL and ELT? 
In which scenario would you prefer ELT over ETL?
Think about where the transformation happens and what that implies.
```

```
CORRECT_ANSWER_2:
ETL (Extract-Transform-Load):
- Extract data from source systems
- TRANSFORM it in an intermediate system (cleaning, joining, reshaping)
- Load the transformed data into the warehouse
- The transformation happens OUTSIDE the warehouse
- Example: Use Airflow + Python to clean data, then load into BigQuery

ELT (Extract-Load-Transform):
- Extract data from source systems  
- Load the RAW data into the warehouse first
- TRANSFORM it inside the warehouse using SQL (e.g., dbt)
- The transformation happens INSIDE the warehouse
- Example: Load raw Salesforce data into Snowflake, then use dbt to 
  create clean dimensional models

When to prefer ELT:
- When your warehouse is powerful enough to handle transformations 
  (modern cloud warehouses like Snowflake, BigQuery are very powerful)
- When you want to preserve the raw data (you can always re-transform)
- When your team is more comfortable with SQL than Python
- When you want faster iteration (change a dbt model, rerun, done)
- When the data volume is large (the warehouse can parallelize better 
  than an external system)

ELT has become the dominant pattern in modern data engineering because 
cloud warehouses have become so powerful and cost-effective.

GRADING_RUBRIC:
- Must correctly define both ETL and ELT
- Must identify WHERE the transformation happens as the key difference
- Must give a valid scenario for preferring ELT
- Bonus: mentioning dbt as the canonical ELT tool
- Common misconception: "ELT means no transformation" — No! The 
  transformation still happens, just inside the warehouse
```

---

## 📖 From Data Warehouse to Data Lake

### The Problem with Warehouses for Data Science

Kleppmann explains that warehouses use a **relational model** queried through SQL. This works great for BI but poorly for data scientists who need to:

```
QUESTION_3:
Data scientists often can't work effectively in a relational data warehouse.
Before reading the answer, list 3 tasks that data scientists commonly 
do that are difficult or impossible to express in SQL.
```

```
CORRECT_ANSWER_3:
Tasks that are difficult in SQL:

1. FEATURE ENGINEERING — Transforming rows and columns into numerical 
   vectors/matrices suitable for ML model training. This requires 
   operations like one-hot encoding, normalization, windowing, and 
   cross-feature interactions that are awkward in SQL.

2. NATURAL LANGUAGE PROCESSING — Processing text data (e.g., product 
   reviews) to extract sentiment, topics, or embeddings. Requires 
   Python libraries like spaCy, transformers, NLTK — not SQL.

3. COMPUTER VISION — Extracting structured information from images 
   (e.g., product photos for auto-tagging). Requires deep learning 
   frameworks like PyTorch/TensorFlow — not SQL.

4. ITERATIVE MODEL TRAINING — ML training involves repeatedly adjusting 
   model parameters based on loss functions. This is fundamentally 
   an iterative numerical computation, not a declarative query.

5. GRAPH ANALYSIS — Finding communities, shortest paths, or influence 
   scores in a social network. While some graph queries can be expressed 
   in SQL (recursive CTEs), they're much more natural in graph-specific 
   tools.

This is why data scientists prefer Python (Pandas, scikit-learn), R, 
and Spark over SQL-based warehouses.

GRADING_RUBRIC:
- Must list at least 3 valid tasks
- Key insight: SQL is declarative and set-based; ML is imperative 
  and iterative
- Bonus: mentioning specific libraries/frameworks
- Common misconception: "BigQuery ML solves this" — it handles basic 
  cases but real ML workflows still need Python
```

### What Is a Data Lake?

A **data lake** is a centralized repository that holds a copy of any data that might be useful for analysis, **without imposing any particular file format, data model, or schema**.

Key differences from a data warehouse:

| | Data Warehouse | Data Lake |
|---|---|---|
| **Data format** | Structured (tables, columns) | Any format (Parquet, JSON, CSV, images, video) |
| **Schema** | Schema-on-write (defined before loading) | Schema-on-read (interpreted when queried) |
| **Users** | Business analysts (SQL) | Data scientists (Python, Spark, R) |
| **Storage** | Expensive (proprietary format) | Cheap (object storage like S3) |
| **Data quality** | Curated, cleaned, transformed | Raw, as-is from source |

---

## 🤔 YOUR TURN — The Sushi Principle

```
QUESTION_4:
Kleppmann mentions the "sushi principle": "raw data is better."

The idea is that the data lake contains data in the RAW form produced 
by operational systems, without transformation. Each consumer of the 
data can then transform it into the form that best suits their needs.

1. Why might raw data be "better" than transformed data?
2. Can you think of a scenario where this principle could backfire?
3. What happens to a data lake if nobody curates it?
```

```
CORRECT_ANSWER_4:
1. Why raw data is better:
   - FLEXIBILITY: Different consumers need different transformations. 
     If you pre-transform, you're optimizing for ONE use case.
   - REVERSIBILITY: If a transformation has a bug, you can fix it and 
     re-run from raw data. If you only stored transformed data, the 
     bug is permanent.
   - FUTURE-PROOFING: You might discover new use cases that need fields 
     you would have dropped during transformation.
   - AUDITABILITY: Raw data provides a complete audit trail.

2. When the sushi principle backfires:
   - DATA SWAMP: Without curation, the lake becomes a dumping ground 
     where nobody knows what data exists, what format it's in, or 
     whether it's still relevant. "A data lake without governance is 
     a data swamp."
   - DUPLICATION: Multiple teams create their own transformations, 
     leading to inconsistent definitions ("What counts as an 'active 
     user'?")
   - COST: Storing everything forever gets expensive, even on cheap 
     object storage, especially with uncompressed formats.
   - COMPLIANCE: Raw data may contain PII that should have been 
     anonymized or deleted per GDPR.

3. An uncurated data lake:
   - Becomes impossible to navigate (no documentation, no catalog)
   - Contains stale, duplicate, and contradictory data
   - Nobody trusts the data, so they go back to querying production
   - This is the infamous "data swamp" anti-pattern

GRADING_RUBRIC:
- Must articulate at least 2 benefits of raw data
- Must identify the "data swamp" risk
- Must mention governance/curation as a requirement
- Bonus: mentioning GDPR implications of storing raw data
- Bonus: mentioning data catalogs (e.g., DataHub, Amundsen) as a solution
```

---

## 📖 Beyond the Data Lake: Modern Data Stack

Kleppmann describes several trends shaping the modern data ecosystem:

### 1. DataOps
The application of DevOps principles to data pipelines: version control, CI/CD, testing, monitoring, and incident response for data infrastructure.

### 2. Stream Processing for Analytics
Instead of only batch ETL (daily/hourly), use streaming pipelines to make data available in seconds:

```
QUESTION_5:
Consider this scenario: You're building a fraud detection system for 
a payment processor.

Option A: Run a batch job every hour that analyzes all transactions 
from the last hour to flag suspicious patterns.

Option B: Use a stream processing system that analyzes each transaction 
in real-time as it occurs.

Which would you choose and why? What are the trade-offs?
```

```
CORRECT_ANSWER_5:
OPTION B (Stream Processing) is the clear winner for fraud detection.

Why:
- A fraudulent transaction left undetected for up to 1 hour means the 
  money is GONE. The fraudster has already cashed out.
- With streaming, you can block a suspicious transaction BEFORE it 
  completes (sub-second detection).
- Fraud patterns evolve in real-time (a stolen card is used multiple 
  times in quick succession) — batch processing misses the temporal 
  correlation.

Trade-offs of streaming:
- MORE COMPLEX to build and operate (stateful processing, exactly-once 
  semantics, handling late events)
- LESS THROUGHPUT per query (processing one event at a time vs. 
  scanning a batch)
- HARDER TO DEBUG (events flow through and are gone — need good logging)
- MORE EXPENSIVE in infrastructure (always-on consumers)

Trade-offs of batch:
- SIMPLER to build (just a SQL query on a time partition)
- HIGHER THROUGHPUT (can optimize scans over large batches)
- EASIER TO DEBUG (rerun the batch, inspect the intermediate data)
- CHEAPER (compute resources are used only during the batch window)

In practice, many systems use BOTH: streaming for real-time detection 
(block/flag immediately) and batch for deeper analysis (detect subtle 
patterns that are hard to see in a stream).

GRADING_RUBRIC:
- Must choose streaming with correct reasoning (time-sensitivity)
- Must identify at least 2 trade-offs of each approach
- Key insight: the choice depends on how TIME-SENSITIVE the use case is
- Bonus: proposing a hybrid approach (stream + batch)
- Bonus: mentioning "lambda architecture" or "kappa architecture"
```

### 3. Reverse ETL
The outputs of analytical systems are fed BACK into operational systems:

```
QUESTION_6:
What is "reverse ETL"? Give a concrete example of how an output from 
an analytical system could be used by an operational system.
```

```
CORRECT_ANSWER_6:
Reverse ETL is the process of taking data or insights from analytical 
systems (warehouse/lake) and pushing them BACK into operational systems 
for direct use in the product or business operations.

Concrete examples:

1. ML RECOMMENDATIONS: A recommendation model is trained in the 
   analytical system (Spark/warehouse). The trained model is deployed 
   to production to show "People who bought X also bought Y" on the 
   website. The model's predictions flow from analytical → operational.

2. LEAD SCORING: An ML model scores each lead's likelihood to convert, 
   computed in the data warehouse. These scores are pushed into 
   Salesforce so sales reps can prioritize their calls.

3. CUSTOMER SEGMENTATION: The analytics team identifies customer 
   segments in the warehouse. These segments are pushed to the email 
   marketing tool (Mailchimp/Braze) to trigger targeted campaigns.

4. FRAUD SCORES: A fraud scoring model trained on historical data is 
   deployed to the payment processing service to flag suspicious 
   transactions in real-time.

The flow: Operational → ETL → Analytical → Reverse ETL → Operational

GRADING_RUBRIC:
- Must define reverse ETL correctly (analytics → operations)
- Must give at least 1 concrete example
- Key insight: this creates a LOOP between operational and analytical 
  systems, not just a one-way flow
- Bonus: mentioning tools like Hightouch, Census, or MLflow
```

---

## 🧪 Checkpoint Quiz

### Q1: Architecture Decision
```
QUESTION:
A startup with 10 employees and 100GB of data asks you: 
"Should we build a data warehouse, a data lake, or both?"

What's your recommendation and why? Consider their stage and resources.
```

```
CORRECT_ANSWER:
For a 10-person startup with 100GB:

RECOMMENDATION: Start with a CLOUD DATA WAREHOUSE only (e.g., BigQuery, 
Snowflake) — skip the data lake for now.

Reasoning:
- 100GB is TINY. It fits comfortably in any cloud warehouse.
- A 10-person team can't afford to maintain both a warehouse AND a lake
- Modern cloud warehouses can handle semi-structured data (JSON) and 
  even basic ML workloads
- The team likely needs BI reports NOW, not custom ML models
- You can always add a data lake later when you need it

When to add a data lake:
- When you have data scientists who need raw data in Python/Spark
- When you have unstructured data (images, video, logs) that doesn't 
  fit in a relational model
- When data volumes grow to TB+ and warehouse costs become significant
- When you need to store data for compliance but don't need to query it

Don't over-engineer! "You can keep it in a spreadsheet" at this scale.

GRADING_RUBRIC:
- Must recommend starting simple (warehouse only)
- Must justify based on team size and data volume
- Must describe when to add a data lake
- Key insight: engineering decisions depend on CONTEXT (team, scale, needs)
- Penalty: recommending a complex lake + warehouse for a 10-person startup
```

### Q2: Terminology Matching
```
QUESTION:
Match each term to its correct definition:

Terms: ETL, ELT, Data Warehouse, Data Lake, Reverse ETL, OLTP, OLAP, 
Data Pipeline, Data Silo

Definitions:

a) A centralized analytical database with a structured schema

b) Data that exists in one operational system but isn't accessible to others

c) Extract data, transform it externally, then load into the warehouse

d) Taking analytical outputs and pushing them back to operational systems

e) Online Transaction Processing (point queries, low latency)

f) A repository storing raw data in any format without schema enforcement

g) Extract data, load it raw into the warehouse, then transform with SQL

h) Online Analytical Processing (aggregations, complex queries)

i) The automated process of moving data between systems
```

```
CORRECT_ANSWER:
ETL → c) Extract data, transform it externally, then load into the warehouse
ELT → g) Extract data, load it raw into the warehouse, then transform with SQL
Data Warehouse → a) A centralized analytical database with a structured schema
Data Lake → f) A repository storing raw data in any format without schema enforcement
Reverse ETL → d) Taking analytical outputs and pushing them back to operational systems
OLTP → e) Online Transaction Processing (point queries, low latency)
OLAP → h) Online Analytical Processing (aggregations, complex queries)
Data Pipeline → i) The automated process of moving data between systems
Data Silo → b) Data that exists in one operational system but isn't accessible to others

GRADING_RUBRIC:
- All 9 must be correctly matched
- Award partial credit for 7+ correct
```

---

## 💡 Key Takeaway

> **Data flows from operational systems through ETL pipelines into analytical systems. Data warehouses serve structured BI queries; data lakes serve raw, flexible workloads for data science. Modern architectures combine both, with streaming for real-time needs and reverse ETL to close the loop back to production.**

---

→ [Module 4: System of Record vs. Derived Data](./04-module-system-of-record.md)
