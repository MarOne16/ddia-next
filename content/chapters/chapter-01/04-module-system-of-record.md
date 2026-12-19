---
book_pages: "34-35"
pdf_pages: "34-35"
---

# Module 4: System of Record vs. Derived Data

## 🎯 Learning Objective
Understand the distinction between systems of record (source of truth) and derived data systems, and why this clarity is critical for building reliable architectures.

---

## 🎭 Situation: The Conflicting Databases

It's 2 AM. You get paged. A customer complaint has escalated:

> *"Your website shows I have $1,247.50 in my account, but when I try to withdraw, the ATM says I only have $892.30. Which one is correct? I want my money!"*

Your team investigates:
- The **PostgreSQL database** (the main transactional DB) shows: **$892.30**
- The **Redis cache** (used by the web app for fast reads) shows: **$1,247.50**
- The **Elasticsearch index** (used by the customer service search) shows: **$1,100.00**

Three different numbers. The customer is furious.

---

## 🤔 YOUR TURN — Which Number Is Correct?

```
QUESTION_1:
1. Which of the three numbers ($892.30, $1,247.50, $1,100.00) is the 
   correct balance? How do you decide?
2. How did this situation happen?
3. How would you design the system to prevent this from happening again?
```

```
CORRECT_ANSWER_1:
1. The correct balance is $892.30 (from PostgreSQL).

   How to decide: PostgreSQL is the SYSTEM OF RECORD for account balances. 
   It's where writes (deposits, withdrawals, transfers) happen first. 
   The Redis cache and Elasticsearch index are DERIVED DATA — they're 
   copies created from the system of record for performance optimization.

   Rule: When there's a discrepancy, the system of record is ALWAYS 
   correct (by definition).

2. How this happened:
   - A withdrawal was processed and written to PostgreSQL → $892.30 ✓
   - The cache invalidation failed or was delayed → Redis still shows 
     the old balance of $1,247.50 ✗
   - The Elasticsearch reindex job runs on a schedule and hasn't picked 
     up the latest changes → shows stale data $1,100.00 ✗
   - This is a classic CONSISTENCY problem: the derived systems are 
     lagging behind the system of record.

3. Prevention strategies:
   - WRITE-THROUGH CACHE: When writing to PostgreSQL, simultaneously 
     update Redis (or invalidate the cache entry)
   - EVENT-DRIVEN UPDATES: Use Change Data Capture (CDC) to stream 
     changes from PostgreSQL to all derived systems in near-real-time
   - CACHE TTL: Set short expiration times on cached balances (e.g., 30 
     seconds) so stale data is automatically refreshed
   - READ FROM SOURCE FOR CRITICAL DATA: For financial data, always 
     read from the system of record (PostgreSQL), not the cache
   - EVENTUAL CONSISTENCY AWARENESS: Accept that derived systems may 
     be slightly behind, but design the UI to handle this gracefully

GRADING_RUBRIC:
- MUST identify PostgreSQL as the system of record
- MUST explain WHY it's the correct one (writes happen here first)
- MUST describe at least 2 prevention strategies
- Key insight: this is NOT a bug in any individual system — it's a 
  DATA CONSISTENCY problem across systems
- Bonus: mentioning CDC (Change Data Capture)
- Bonus: mentioning that financial data should never be read from cache
```

---

## 📖 The Reveal: Systems of Record vs. Derived Data

![System of Record vs Derived Data](./assets/system_of_record.png)

### System of Record (Source of Truth)
- Holds the **authoritative, canonical** version of data
- New data is **first written here**
- Each fact is represented **exactly once** (normalized)
- If there's a discrepancy with any other system, the system of record is correct **by definition**

### Derived Data Systems
- Data is the **result of taking existing data** from another system and **transforming** or **processing** it
- If you **lose** derived data, you can **recreate it** from the original source
- Derived data is **redundant** (it duplicates existing information)
- But it's often **essential for performance**

### Examples of Derived Data

```
QUESTION_2:
Classify each of the following as "System of Record" or "Derived Data":

a) The PostgreSQL users table where new users register

b) A Redis cache of user profiles for the homepage

c) An Elasticsearch index of all blog posts

d) A materialized view that pre-computes daily revenue

e) A trained ML model for spam detection

f) The S3 bucket where uploaded images are stored

g) A CDN-cached version of those images

h) The Kafka topic receiving raw clickstream events
```

```
CORRECT_ANSWER_2:
a) System of Record — This is where user data is FIRST written

b) Derived Data — Copied from PostgreSQL, recreatable

c) Derived Data — Built from the blog posts database, recreatable

d) Derived Data — Computed from transaction records, recreatable

e) Derived Data — Trained from a labeled dataset, can be retrained

f) System of Record — This is where the original images live

g) Derived Data — Copied from S3, recreatable

h) This is nuanced: If Kafka is the FIRST place events are written 
   (before any database), then it IS the System of Record for those 
   events. If Kafka receives events that were first written elsewhere, 
   it's derived.

KEY INSIGHT: "A database is just a tool; how you use it is up to you. 
The distinction depends not on the tool, but on the way you use it 
in your application."

PostgreSQL can be a system of record OR derived data — it depends on 
whether data is first written there or copied from somewhere else.

GRADING_RUBRIC:
- Must correctly classify at least 6 out of 8
- The Kafka one (h) is intentionally tricky — accept either answer 
  with good justification
- Key insight: the classification depends on HOW you use the system, 
  not WHAT the system is
- Bonus: recognizing that the same technology can be either
```

---

## 🤔 YOUR TURN — The Propagation Problem

```
QUESTION_3:
This is the hardest concept in this module. Think carefully:

You have a system of record (PostgreSQL) and three derived systems 
(Redis cache, Elasticsearch index, analytics warehouse). When data 
changes in PostgreSQL, all three need to be updated.

Approach A: The application code updates all four systems in sequence:
  1. Write to PostgreSQL
  2. Invalidate Redis cache
  3. Update Elasticsearch
  4. Write to warehouse

Approach B: PostgreSQL emits change events, and each derived system 
independently consumes those events:
  1. Write to PostgreSQL
  2. PostgreSQL emits a CDC event
  3. Redis consumer picks up the event → updates cache
  4. ES consumer picks up the event → updates index
  5. Warehouse consumer picks up the event → updates warehouse

What are the pros and cons of each approach? Which would you choose 
for a production system and why?
```

```
CORRECT_ANSWER_3:
APPROACH A (Application-level coordination):
Pros:
  - Simple to understand and implement initially
  - Updates happen synchronously (low latency)
Cons:
  - FRAGILE: If step 3 fails, Elasticsearch is inconsistent but 
    PostgreSQL and Redis are updated. Partial failure = partial 
    consistency.
  - COUPLING: The application code must know about ALL derived systems. 
    Adding a new derived system means changing application code.
  - PERFORMANCE: The write latency is the SUM of all four writes. 
    If Elasticsearch is slow, the user's request is slow.
  - RELIABILITY: If the app crashes between step 2 and step 3, the 
    systems are inconsistent with no way to automatically recover.

APPROACH B (Event-driven / CDC):
Pros:
  - DECOUPLED: Each consumer is independent. Adding a new derived system 
    means adding a new consumer — no application code changes.
  - RESILIENT: If the ES consumer fails, it can retry from the event 
    log. Redis and warehouse consumers are unaffected.
  - PERFORMANCE: The user's write only waits for PostgreSQL. All derived 
    updates happen asynchronously.
  - RECOVERABLE: If a consumer crashes, it resumes from where it left off.
Cons:
  - EVENTUAL CONSISTENCY: Derived systems may lag behind the system of 
    record by seconds or minutes.
  - COMPLEXITY: Requires infrastructure (Kafka, Debezium) and operational 
    expertise.
  - ORDERING: Events must be processed in order per entity to avoid 
    incorrect state.

RECOMMENDATION: Approach B for production systems. The decoupling and 
resilience benefits far outweigh the complexity cost, especially as the 
number of derived systems grows. Most modern data engineering stacks 
use CDC (e.g., Debezium + Kafka) for this exact pattern.

GRADING_RUBRIC:
- Must identify partial failure as Approach A's biggest weakness
- Must identify decoupling as Approach B's biggest strength
- Must mention eventual consistency as Approach B's trade-off
- Key insight: event-driven architecture is how production systems 
  solve the data propagation problem
- Bonus: mentioning specific tools (Debezium, Kafka, CDC)
- Bonus: mentioning that Approach B is essentially building a 
  "data pipeline" (connecting to Module 3)
```

---

## 🧪 Checkpoint Quiz

### Q1: The Rebuild Test
```
QUESTION:
How do you know if something is derived data? 
Kleppmann gives a simple test. What is it?
```

```
CORRECT_ANSWER:
THE REBUILD TEST: "If you lose derived data, you can recreate it 
from the original source."

If you can delete a dataset and rebuild it from other data, it's derived.
If deleting it means the data is gone forever, it's a system of record.

Examples:
- Delete your Redis cache → rebuild from PostgreSQL ✓ (derived)
- Delete your search index → rebuild from the database ✓ (derived)
- Delete your PostgreSQL users table → data is GONE ✗ (system of record)
- Delete a trained ML model → retrain from the training data ✓ (derived)

GRADING_RUBRIC:
- Must state the test: "can you recreate it from another source?"
- Must give at least one example
```

### Q2: Real-World Application
```
QUESTION:
You're designing a new feature: a "user activity feed" that shows 
each user their recent actions (orders placed, reviews written, 
items favorited).

1. Is the activity feed a system of record or derived data?
2. What is the system of record for this data?
3. What happens if the activity feed shows an order that was 
   subsequently cancelled?
4. How would you handle this consistency issue?
```

```
CORRECT_ANSWER:
1. The activity feed is DERIVED DATA — it aggregates events from 
   multiple systems of record.

2. The systems of record are:
   - The orders database (for order events)
   - The reviews database (for review events)
   - The favorites database (for favorite events)
   The activity feed DERIVES from all three.

3. If the activity feed shows a cancelled order, it's showing STALE 
   derived data. The system of record (orders DB) has been updated, 
   but the derived feed hasn't caught up yet. This is an eventual 
   consistency scenario.

4. Solutions:
   - Use CDC/events: When an order is cancelled, emit a "cancellation" 
     event that the activity feed consumer processes to remove/update 
     the entry.
   - Set a short TTL on feed entries and rebuild periodically.
   - When displaying an order in the feed, do a real-time check against 
     the system of record to verify it's still valid.
   - Design the UI to handle stale data gracefully (e.g., show 
     "Updating..." states).

GRADING_RUBRIC:
- Must identify the feed as derived data
- Must identify the correct systems of record
- Must describe the consistency issue
- Must propose at least one solution
```

---

## 💡 Key Takeaway

> **Every piece of data in your system is either a system of record (the authoritative source, where data is first written) or derived data (a copy transformed for a specific purpose). Being explicit about which is which brings clarity to your architecture and tells you exactly where to look when data is inconsistent: the system of record is always right.**

---

→ [Module 5: Cloud vs. Self-Hosting](./05-module-cloud-vs-selfhost.md)
