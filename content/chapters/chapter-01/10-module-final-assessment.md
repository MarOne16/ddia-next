# Module 10: Chapter 1 — Final Assessment

## 🎯 Purpose
This is a comprehensive scenario-based exam covering ALL trade-offs from Chapter 1. There are no hints here — just realistic situations requiring your judgment. Each scenario tests multiple concepts simultaneously.

---

## 📋 Assessment Structure

- **6 scenarios**, increasing in complexity
- **Estimated time:** 30-45 minutes
- **Grading:** Each scenario has a rubric for LLM evaluation
- **Passing criteria:** Demonstrate understanding of trade-offs (not just "right answers")

---

## Scenario 1: The Startup Architecture
**Difficulty: ⭐⭐**

```
QUESTION:
You're the founding engineer at a new fintech startup. You have:
- 3 engineers (including you)
- A React frontend
- The business: peer-to-peer payments (think Venmo)
- Expected users in year 1: 10,000
- Expected transactions: 500/day
- Regulatory requirement: Must store financial records for 7 years
- Must comply with GDPR (European users)
- Budget: $5,000/month for infrastructure

Design the initial data architecture. Specifically:
1. What database(s) would you use and why?
2. Cloud or self-hosted?
3. Distributed or single node?
4. How do you handle the 7-year retention requirement?
5. How do you handle GDPR deletion requests given the 7-year requirement?
6. Do you need a data warehouse yet?

Justify every decision.
```

```
CORRECT_ANSWER:
RECOMMENDED ARCHITECTURE:

1. DATABASE: Single PostgreSQL (managed, e.g., RDS or Cloud SQL)
   - Relational model is perfect for financial transactions (ACID 
     guarantees, referential integrity)
   - 500 txn/day is trivially small — PostgreSQL handles millions
   - 10,000 users × 7 years of data ≈ a few GB — one machine is 
     more than enough

2. CLOUD (managed services)
   - 3 engineers cannot afford to manage infrastructure
   - $5K/month budget is plenty for managed PostgreSQL + basic 
     cloud services
   - Time-to-market matters more than cost optimization at this stage
   - Use: Managed PostgreSQL, managed Redis (if needed for sessions), 
     S3 for document storage

3. SINGLE NODE with a standby replica
   - 500 txn/day does NOT justify distribution
   - A standby replica provides failover for availability
   - Consider multi-AZ deployment for disaster recovery

4. 7-YEAR RETENTION:
   - Keep all transaction records in PostgreSQL (the volume is tiny)
   - Consider partitioning by year for easier management
   - Archive older partitions to cheaper storage (S3) after 2 years 
     if cost becomes a concern (it won't at this scale)

5. GDPR vs. 7-YEAR RETENTION (the hard one):
   - These requirements CONFLICT: GDPR says "delete on request," 
     financial regulations say "keep for 7 years"
   - Resolution: Financial regulations typically override GDPR for 
     transaction records (GDPR Article 17(3)(b) exempts legal 
     obligations)
   - BUT: You must delete all NON-LEGALLY-REQUIRED data (profile info, 
     browsing history, marketing preferences)
   - You must ANONYMIZE the retained financial records (remove PII, 
     keep the transaction amounts and dates)
   - Consult a lawyer — this is a legal decision, not just engineering

6. DATA WAREHOUSE: NO, not yet.
   - 10,000 users and 500 txn/day → analytics can run directly on 
     PostgreSQL (or a read replica)
   - Add a warehouse when you have multiple data sources to combine 
     OR when analytical queries start impacting production
   - Revisit at 100K users or when you hire a data analyst

TOTAL COST ESTIMATE:
- Managed PostgreSQL (db.r5.large): ~$400/month
- Managed Redis (cache.t3.small): ~$50/month
- S3 storage: ~$10/month
- EC2 for app (2 × t3.medium): ~$120/month
- Total: ~$580/month (well within $5K budget)

GRADING_RUBRIC:
- Must choose PostgreSQL or similar ACID-compliant database (not NoSQL 
  for financial data)
- Must recommend cloud (3 engineers can't self-host)
- Must recommend single node (not distributed for 500 txn/day)
- Must identify the GDPR vs. retention conflict
- Must mention legal exemption for financial records
- Must say "no warehouse yet"
- Key insight: the GDPR-vs-retention trade-off is the most interesting 
  part of this scenario
- Penalty: over-engineering (Kafka, microservices, data lake for 500 txn/day)
```

---

## Scenario 2: The Growing Pain
**Difficulty: ⭐⭐⭐**

```
QUESTION:
Fast forward 3 years. The fintech startup from Scenario 1 now has:
- 80 engineers in 8 teams
- 5 million users
- 200,000 transactions/day
- A PostgreSQL database that's becoming slow under load
- Analysts complaining they can't run reports without affecting production
- A data science team that wants to build fraud detection models
- Users in 20 countries (GDPR, CCPA, and local regulations)

What needs to change? Describe:
1. What architectural changes are needed?
2. What new systems should be introduced?
3. Should you switch from monolith to microservices?
4. How does the data pipeline look now?
5. What are the new operational concerns?
```

```
CORRECT_ANSWER:
ARCHITECTURAL EVOLUTION:

1. DATABASE:
   - Keep PostgreSQL as the system of record for core financial data
   - Add read replicas for API read scaling
   - Consider sharding by user_id if write volume exceeds single-node 
     capacity (200K txn/day is likely still fine for one node, though)
   - Add connection pooling (PgBouncer)

2. NEW SYSTEMS TO INTRODUCE:
   - DATA WAREHOUSE (Snowflake/BigQuery): For analysts to run reports 
     without hitting production
   - DATA LAKE (S3 + Parquet): For data scientists to access raw data 
     for ML model training
   - ETL PIPELINE (Airflow/Dagster + dbt): To move data from PostgreSQL 
     → warehouse/lake
   - STREAMING PIPELINE (Kafka + CDC): For real-time fraud detection 
     (can't wait for batch ETL — must detect fraud in real-time)
   - CACHE LAYER (Redis): For high-traffic read paths
   - SEARCH (if needed): For transaction search, customer lookup

3. MICROSERVICES: YES, now it makes sense.
   - 80 engineers in 8 teams → teams need independent deployment
   - Suggested service boundaries:
     - Payments service (core financial transactions)
     - User service (profiles, authentication)
     - Compliance service (KYC, AML, GDPR)
     - Notification service (emails, push)
     - Analytics service (internal dashboards)
     - Fraud detection service (real-time scoring)
   - Each service gets its own database

4. DATA PIPELINE:
   Operational DBs → CDC (Debezium/Kafka) → Data Lake (S3)
   Data Lake → dbt → Data Warehouse (Snowflake)
   Data Warehouse → BI tools (for analysts)
   Data Lake → Spark/Python (for data scientists)
   Fraud model → Reverse ETL → Fraud detection service (production)

5. NEW OPERATIONAL CONCERNS:
   - Multi-region deployment (20 countries, data residency)
   - Distributed tracing (OpenTelemetry across microservices)
   - Data governance (who can access what data)
   - GDPR deletion pipeline (must cascade across all systems)
   - Cost optimization (cloud bill will be much higher)
   - SRE/on-call for each service team
   - API versioning and backward compatibility

GRADING_RUBRIC:
- Must introduce a data warehouse for analyst isolation
- Must introduce a data lake or equivalent for data science
- Must recommend microservices with valid team-based justification
- Must address real-time fraud detection (streaming)
- Must mention data residency as a multi-country concern
- Must describe the data pipeline architecture
- Key insight: the same company that shouldn't have used microservices 
  at 3 engineers NOW needs them at 80 engineers
```

---

## Scenario 3: The Cloud Cost Crisis
**Difficulty: ⭐⭐⭐**

```
QUESTION:
Your company receives its quarterly AWS bill: $2.4 million (up from 
$1.8 million last quarter). The CFO demands a 30% cost reduction. 

Your infrastructure:
- 200 EC2 instances (mix of on-demand and reserved)
- 500 TB in S3
- RDS PostgreSQL (db.r5.4xlarge) for production
- ElastiCache Redis cluster
- A Snowflake data warehouse ($400K/quarter alone)
- Kafka MSK cluster
- 50+ Lambda functions

Propose a cost reduction plan. For each recommendation:
1. What would you change?
2. How much could it save (rough percentage)?
3. What risks does the change introduce?
```

```
CORRECT_ANSWER:
COST REDUCTION PLAN:

1. RIGHT-SIZE EC2 INSTANCES (Save ~15-25%):
   - Audit instance utilization (many are likely <30% utilized)
   - Downsize over-provisioned instances
   - Convert on-demand to reserved instances (1-year commit = 30-40% 
     savings) or savings plans
   - Use spot instances for fault-tolerant workloads (batch processing)
   Risk: Under-provisioning could cause performance issues under peak load

2. S3 LIFECYCLE POLICIES (Save ~5-10% of storage):
   - Move infrequently accessed data to S3 Infrequent Access (~40% cheaper)
   - Move archival data to S3 Glacier (~80% cheaper)
   - Delete data that's past retention requirements
   - Enable intelligent tiering for unpredictable access patterns
   Risk: Retrieval from Glacier takes hours — unsuitable for hot data

3. SNOWFLAKE OPTIMIZATION (Save ~30-50% of Snowflake bill = $120-200K):
   - Audit warehouse sizes (analysts often use XXL when S fits)
   - Auto-suspend warehouses after 5 minutes of inactivity
   - Optimize queries (remove SELECT *, add proper filtering)
   - Use clustering keys to reduce data scanned
   - Consider reserved capacity pricing
   Risk: Smaller warehouses = slower queries for analysts

4. LAMBDA OPTIMIZATION (Save ~10-20% of Lambda costs):
   - Reduce memory allocation for over-provisioned functions
   - Increase batch sizes for event-processing functions
   - Move high-volume Lambda functions to containers (Fargate or ECS) 
     which can be cheaper at high volume
   Risk: Containers require more operational management

5. DATA TRANSFER OPTIMIZATION (Often overlooked):
   - Audit cross-region and internet egress (AWS charges for data OUT)
   - Use VPC endpoints to avoid NAT Gateway charges
   - Use CloudFront for cacheable content (cheaper than direct S3 access)
   Risk: Architecture changes required

6. UNUSED RESOURCE CLEANUP:
   - Delete unattached EBS volumes
   - Remove unused Elastic IPs
   - Clean up old snapshots and AMIs
   - Decommission test environments that are running 24/7
   Risk: Minimal — just need careful auditing

TOTAL ESTIMATED SAVINGS: 25-40% (~$600K-960K/quarter)

GRADING_RUBRIC:
- Must propose at least 5 specific cost reduction measures
- Must include right-sizing AND reserved instances
- Must include Snowflake optimization (it's the biggest single cost)
- Must include S3 lifecycle policies
- Must identify risks for each change
- Key insight: "Performance optimization becomes cost optimization" 
  (Kleppmann)
- Bonus: mentioning data transfer/egress costs
```

---

## Scenario 4: The System of Record Puzzle
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
You have this data flow in production:

Users → API → PostgreSQL (primary DB)
                   ↓ (CDC via Debezium)
                 Kafka
              ↙    ↓    ↘
         Redis   Elastic   Snowflake
        (cache)  (search)  (analytics)

A bug in the Debezium connector caused it to silently drop events 
for 6 hours last night. During those 6 hours:
- 50,000 new users registered
- 200,000 orders were placed
- 10,000 product updates were made

Now PostgreSQL has the correct data, but Redis, Elasticsearch, and 
Snowflake are all missing 6 hours of updates.

1. How do you detect this happened? (It was "silent")
2. How do you recover EACH of the three derived systems?
3. How do you prevent this from happening again?
4. Which system's inconsistency is the most critical to fix first?
```

```
CORRECT_ANSWER:
1. DETECTION:
   - Monitoring lag between PostgreSQL WAL position and Kafka consumer 
     offset (Debezium tracks this)
   - Row count reconciliation: periodically compare counts between 
     PostgreSQL and derived systems
   - Canary checks: write a known test record and verify it appears 
     in all downstream systems within expected time
   - Alerting on Debezium connector status/health
   - User reports: "I just registered but search can't find me"

2. RECOVERY:
   Redis (cache):
   - EASIEST — Just flush the cache. It will rebuild lazily as users 
     access data (cache-aside pattern).
   - Or: Set short TTLs so stale entries expire naturally.
   - Timeline: Minutes.

   Elasticsearch:
   - Re-index from PostgreSQL for the affected time window.
   - Run: SELECT * FROM users WHERE created_at > '6 hours ago' 
     → bulk index into Elasticsearch.
   - Same for orders and products.
   - Timeline: 30-60 minutes for 260K records.

   Snowflake:
   - Re-run the ETL/CDC backfill for the missed 6-hour window.
   - Query PostgreSQL for all changes in that window and load into 
     Snowflake.
   - Re-run any dbt models that depend on the affected data.
   - Timeline: 1-2 hours.

3. PREVENTION:
   - Monitor Debezium connector health with alerting (PagerDuty/Slack)
   - Track CDC lag metrics (offset lag, event throughput)
   - Implement end-to-end data quality checks (reconciliation jobs)
   - Add dead letter queues for failed events
   - Test failover and recovery procedures regularly
   - Consider using Kafka Connect's built-in monitoring

4. PRIORITY (what to fix first):

   a) Redis cache — fix FIRST because it directly affects user-facing 
      experience (new users can't log in if their profile isn't cached, 
      though ideally cache misses fall through to PostgreSQL)

   b) Elasticsearch — fix SECOND because search functionality is 
      degraded (new users and products not searchable)

   c) Snowflake — fix LAST because analytics can tolerate a delay 
      (analysts won't notice a 6-hour gap until their morning reports)

   ACTUALLY: If the cache has a fallback to PostgreSQL (cache-aside 
   pattern), then the cache inconsistency doesn't affect users at all. 
   In that case: fix Elasticsearch first.

GRADING_RUBRIC:
- Must propose a detection mechanism
- Must describe recovery for ALL THREE systems
- Must correctly prioritize based on user impact
- Must propose prevention measures
- Key insight: the cache is the easiest to fix (just flush it); 
  the analytics system is the least urgent
- Bonus: mentioning that proper cache-aside makes cache inconsistency 
  transparent
- Bonus: mentioning reconciliation jobs
```

---

## Scenario 5: The Architecture Review Interview
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
This is an interview-style question. Answer as you would in a 
senior data engineering interview.

"Walk me through how data flows in a modern e-commerce company, 
from the moment a user clicks 'Buy Now' to the point where the 
CEO sees 'Q1 Revenue' on their dashboard. Cover every system the 
data touches, what role each system plays, and the trade-offs 
involved in the architecture."

Take your time and be thorough.
```

```
CORRECT_ANSWER:
THE FULL DATA JOURNEY:

1. USER CLICKS "BUY NOW" → Frontend
   - React/mobile app sends POST request to the backend API
   - This is the beginning of a TRANSACTION

2. API SERVER → Application Code (Stateless)
   - Validates the request (authentication, authorization, input validation)
   - Checks inventory (reads from database or cache)
   - Calculates price, applies discounts
   - This is the BACKEND — stateless application code

3. WRITE TO SYSTEM OF RECORD → PostgreSQL (OLTP)
   - BEGIN TRANSACTION
   - INSERT INTO orders (user_id, product_id, amount, ...)
   - UPDATE inventory SET stock = stock - 1 WHERE product_id = ...
   - COMMIT
   - This is the SYSTEM OF RECORD for orders
   - Characteristics: point query, low latency, ACID guarantees

4. CACHE UPDATE → Redis
   - Invalidate cached inventory count
   - Update cached user's recent orders
   - This is DERIVED DATA — optimizing read performance

5. EVENT EMISSION → Kafka (via CDC or application event)
   - "order_placed" event published to Kafka topic
   - Contains: order_id, user_id, product_id, amount, timestamp
   - This starts the ASYNCHRONOUS data flow

6. REAL-TIME CONSUMERS (Stream Processing):

   a) Fraud Detection Service
      - Consumes event in real-time
      - Checks patterns (unusual amount, new device, rapid purchases)
      - If suspicious: flag order, potentially block payment
      - Uses PRODUCT ANALYTICS (real-time OLAP like ClickHouse/Druid)
   
   b) Notification Service
      - Sends order confirmation email
      - Triggers push notification
   
   c) Search Index Update (Elasticsearch)
      - Updates the user's order history in the search index
      - DERIVED DATA

7. ETL → Data Lake (S3)
   - CDC streams order events to S3 as Parquet files
   - Raw event data preserved in original form (sushi principle)
   - This is the DATA LAKE — schema-on-read, flexible format

8. TRANSFORMATION → dbt / Data Pipeline (ELT)
   - dbt models transform raw events into analytical models:
     - fact_orders (one row per order)
     - dim_users (user attributes)
     - dim_products (product attributes)
     - agg_daily_revenue (pre-computed daily revenue by region)
   - This is the DATA WAREHOUSE schema (star schema)

9. LOAD → Snowflake/BigQuery (OLAP)
   - Transformed data loaded into the data warehouse
   - Optimized for analytical queries (columnar storage, parallel scan)
   - This is the ANALYTICAL SYSTEM

10. CEO'S DASHBOARD → Tableau/Looker
    - Connects to Snowflake
    - Runs: SELECT region, SUM(amount) FROM fact_orders 
      WHERE quarter = 'Q1' GROUP BY region;
    - This is OLAP: aggregate query over millions of rows
    - The CEO sees "Q1 Revenue: $12.4M"

TRADE-OFFS IN THIS ARCHITECTURE:
- CONSISTENCY vs. LATENCY: The CEO's dashboard may lag behind reality 
  by minutes/hours (eventual consistency of the ETL pipeline)
- COMPLEXITY vs. SPECIALIZATION: We use 6+ systems because each is 
  optimized for its purpose, but integration is complex
- COST vs. PERFORMANCE: Cloud services are elastic but expensive; 
  self-hosting is cheaper but requires expertise
- DATA DUPLICATION vs. PERFORMANCE: The same order data exists in 
  PostgreSQL, Redis, Elasticsearch, S3, and Snowflake — redundant 
  but necessary for each system's performance characteristics
- RAW vs. TRANSFORMED: We keep raw data (sushi principle) AND 
  transformed data — more storage, but maximum flexibility

GRADING_RUBRIC:
- Must trace the complete flow from click to dashboard
- Must identify at least 5 systems (database, cache, event stream, 
  warehouse, BI tool)
- Must correctly label system of record vs. derived data
- Must distinguish OLTP vs. OLAP
- Must mention ETL/data pipeline
- Must articulate at least 3 trade-offs
- Key insight: this is a REAL architecture, not a textbook exercise
- Bonus: mentioning fraud detection as a stream processing use case
- Bonus: mentioning the sushi principle for raw data preservation
```

---

## Scenario 6: The Hard Trade-Off
**Difficulty: ⭐⭐⭐⭐⭐**

```
QUESTION:
You're the data architect at a health-tech company that provides 
a mental health tracking app. You collect:
- Daily mood ratings
- Journal entries (free text about the user's emotional state)
- Medication logs
- Therapist session notes (synced from therapist's system)
- Sleep data (from wearable integration)

The product team wants to:

a) Build an AI feature that detects early signs of depression by 
   analyzing mood trends + journal text + sleep patterns

b) Store all data for 10 years for longitudinal health research

c) Sell anonymized, aggregated insights to pharmaceutical companies

d) Comply with GDPR and HIPAA (health data regulations)

Analyze this from EVERY angle covered in Chapter 1:
1. System architecture (OLTP, OLAP, data pipeline)
2. Cloud vs. self-hosting for health data
3. Distributed vs. single-node considerations
4. System of record vs. derived data
5. Legal and ethical concerns
6. The trade-offs you'd present to the CEO

This is an open-ended question. There's no single right answer — 
the quality of your REASONING matters more than the conclusion.
```

```
CORRECT_ANSWER:
This is intentionally complex and multi-dimensional. A strong answer 
addresses all 6 areas:

1. SYSTEM ARCHITECTURE:
   OLTP: The app's backend (user accounts, daily entries, medication 
   logs). PostgreSQL or similar ACID-compliant database.
   OLAP: The AI/analytics system. Separate from operational data. 
   Uses a warehouse or lake for model training and research.
   Pipeline: CDC → Data Lake (encrypted) → ML training pipeline → 
   Model deployment (reverse ETL)
   
   CRITICAL: Journal entries are unstructured text → data lake is 
   more suitable than a warehouse for NLP processing.

2. CLOUD VS. SELF-HOSTING:
   HIPAA requires specific controls:
   - Data must be encrypted at rest and in transit
   - Access must be logged and audited
   - Business Associate Agreements (BAAs) required with vendors
   
   Recommendation: Use HIPAA-compliant cloud services (AWS GovCloud, 
   Azure for Government, or providers with BAAs). Self-hosting health 
   data requires substantial security expertise.
   
   BUT: Consider jurisdiction — some countries require health data 
   to stay within national borders.

3. DISTRIBUTED VS. SINGLE-NODE:
   For a mental health app, single-node is likely sufficient unless:
   - Users are global (need multi-region for latency and data residency)
   - The ML training pipeline requires distributed compute (Spark)
   
   The operational workload (daily mood entries) is lightweight. 
   Don't distribute unnecessarily.

4. SYSTEM OF RECORD VS. DERIVED:
   Systems of record:
   - User accounts, journal entries, mood ratings, medication logs
   - These are the PRIMARY data — entered by users
   
   Derived data:
   - Depression risk scores (ML model output)
   - Aggregated research datasets
   - Anonymized pharmaceutical insights
   - Cached dashboard data
   
   KEY: The ML model is derived data. If you delete a user's data 
   (GDPR), the model may need retraining.

5. LEGAL AND ETHICAL CONCERNS — THE HARDEST PART:
   
   a) AI depression detection: Who is liable if the AI MISSES a sign 
      and a user self-harms? What if the AI generates a FALSE POSITIVE 
      and causes unnecessary anxiety? EU AI Act may classify this as 
      "high-risk AI" requiring extensive documentation and testing.
   
   b) 10-year retention: GDPR says "not longer than necessary." Is 10 
      years "necessary" for health research? You need a legal basis 
      (e.g., scientific research exemption under GDPR Article 89).
   
   c) Selling to pharma: GDPR requires EXPLICIT CONSENT for data use 
      beyond the original purpose. "Anonymized" data may be 
      re-identifiable (especially with mental health data + timestamps).
      This is ethically questionable even if legally permissible.
   
   d) Journal entries are EXTREMELY sensitive: Text about suicidal 
      thoughts, trauma, abuse. A breach would be devastating. 
      Encryption is mandatory, but even encrypted data is at risk.
   
   e) Therapist session notes: These have ADDITIONAL legal protections 
      (psychotherapist-patient privilege). Storing them in your system 
      may not be legally permissible in all jurisdictions.

6. TRADE-OFFS FOR THE CEO:

   "Here's what I'd present:
   
   We CAN build the AI feature, BUT:
   - It requires rigorous testing and liability assessment
   - We need a clinical validation process before deployment
   - We should start with mood/sleep (less sensitive) before adding 
     journal text analysis
   
   We CAN store data for 10 years, BUT:
   - We need a legal basis (research exemption)
   - We must offer users granular deletion options
   - We must encrypt per-user for GDPR compliance
   
   We SHOULD NOT sell to pharma companies, BECAUSE:
   - The reputational risk far exceeds the revenue
   - 'Anonymized' mental health data can be re-identified
   - It would destroy user trust, which is our core asset
   - One headline: 'Mental Health App Sells Your Depression Data 
     to Big Pharma' would end the company
   
   The architecture should prioritize:
   1. Security (encryption everywhere, access control, audit logs)
   2. Privacy by design (data minimization, local-first where possible)
   3. User control (easy data export, deletion, consent management)
   4. Simplicity (don't over-engineer — start small, add complexity 
      as proven necessary)"

GRADING_RUBRIC:
- Must address ALL 6 areas
- Must identify the ethical risks of selling mental health data
- Must mention HIPAA and GDPR requirements
- Must recommend AGAINST selling data to pharma (or at minimum, 
  flag it as high-risk)
- Must identify journal entries as particularly sensitive
- Must connect legal requirements to architectural decisions
- Key insight: in health tech, ethical and legal constraints DRIVE 
  the architecture, not the other way around
- Bonus: mentioning EU AI Act for the depression detection feature
- Bonus: mentioning re-identification risk of "anonymized" data
- Bonus: mentioning local-first architecture as a privacy strategy
```

---

## 🏆 Chapter 1 Complete!

If you've worked through all 10 modules, you now have a deep understanding of:

- ✅ The five building blocks of data-intensive applications
- ✅ Why OLTP and OLAP systems must be separated
- ✅ Data warehouses, data lakes, and the modern data stack
- ✅ Systems of record vs. derived data
- ✅ Cloud vs. self-hosting trade-offs
- ✅ Cloud native architecture (storage/compute separation)
- ✅ When to distribute and when to stay single-node
- ✅ Microservices and serverless patterns
- ✅ Privacy, ethics, and legal constraints on data architecture

**The meta-lesson of Chapter 1:** There are no right answers in data systems architecture — only trade-offs. The skill of a senior engineer is not knowing the "best" system, but knowing **which trade-offs matter most** for a given context.

---

## 📝 Self-Reflection

Before moving to Chapter 2, ask yourself:

1. Which module's concepts were most surprising or new to me?
2. Which trade-off do I find hardest to reason about?
3. In my current/past work, where have I seen these trade-offs play out?
4. What would I do differently in a past project, knowing what I know now?

---

→ Return to [Chapter Overview](./00-chapter-overview.md)
