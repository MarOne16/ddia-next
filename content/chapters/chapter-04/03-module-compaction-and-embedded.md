---
book_pages: "124-125"
pdf_pages: "148-149"
---

# Module 3: Compaction Strategies & Embedded Engines

## 🎯 Learning Objective
Choose between size-tiered and leveled compaction for a given workload, and decide when an embedded storage engine (running inside your application's process) is a better fit than a database server.

---

## 🎭 Situation: Two Clusters, One Default

Your platform team runs two Cassandra clusters, both with the default compaction settings:

- **Metrics cluster**: ingests **150,000 data points per second**. Dashboards read only a tiny fraction of them, mostly the last hour.
- **Profiles cluster**: stores **8 million user profiles**. Each profile is read about **50 times for every update**, and p99 read latency is creeping up.

The disks on the metrics cluster sometimes come close to full during compaction. The SRE lead asks:

> *"Should both clusters use the same compaction strategy? And why does compaction eat so much spare disk on the metrics cluster?"*

---

## 🤔 YOUR TURN — Pick a Strategy per Cluster

```
QUESTION_1:
Cassandra (like most LSM engines) offers size-tiered and leveled
compaction.

1. Describe how each strategy decides what to merge.
2. Which strategy would you choose for the metrics cluster, and which
   for the profiles cluster? Justify each.
3. Why can the metrics cluster temporarily need a lot of spare disk
   during compaction?
4. One of your services writes a small set of "hot" keys very often and
   a large number of other keys rarely. Which strategy can help there?
```

```
CORRECT_ANSWER_1:
1. Size-tiered: newer, smaller SSTables are successively merged into
   older, larger ones (e.g., four 256 MB files into one file of about
   898 MB, less than 1,024 MB because of deletions, overwrites and TTL
   expiry). Leveled: SSTable sizes stay fixed and are grouped into
   levels L0, L1, L2…; L0 holds the newest data, and higher levels are
   key-range partitioned and each larger than the one before. When a
   level exceeds its size limit, SSTables from level i are merged into
   level i+1.

2. Metrics (write-heavy, few reads): size-tiered, which handles very
   high write throughput because most data is rewritten only a few times
   in large sequential merges. Profiles (read-heavy): leveled, which is
   more efficient for reads because a lookup needs to check fewer
   SSTables, and it uses less disk space.

3. With size-tiered compaction, SSTables holding older data become very
   large, and merging them needs a lot of temporary disk space (the old
   and new files coexist until the merge finishes).

4. Leveled compaction can also be advantageous when a small number of
   keys is written frequently and a large number rarely.

GRADING_RUBRIC:
- Must describe size-tiered as merging smaller into larger SSTables and
  leveled as fixed-size SSTables in key-range-partitioned levels
- Must map write-heavy → size-tiered and read-heavy → leveled, with
  reasons
- Must explain the temporary disk space needed to merge large SSTables
- Must answer leveled for the hot-keys case
- Bonus: noting that the 898 MB example shows space reclaimed by
  overwrites, deletions and TTLs
```

---

## 📖 The Reveal: Compaction Strategies

How an LSM engine chooses *when* to compact and *which* SSTables to merge matters, and many engines let you configure it. The two most common strategies:

| | Size-tiered | Leveled |
|---|---|---|
| How it works | Newer, smaller SSTables are merged into older, larger ones | Fixed-size SSTables grouped in levels L0, L1, L2…; levels above L0 are partitioned by key range |
| Example | Four 256 MB SSTables → one ~898 MB SSTable | L1 has two SSTables: keys a–m and n–z; L2 is larger than L1 |
| Strength | Very high **write throughput**: most data is rewritten only a few times, in large sequential merges | More efficient **reads** (fewer SSTables to check), **incremental** compaction, **less disk space** |
| Weakness | Old SSTables get huge; merging them needs **a lot of temporary disk space** | More rewriting work on write-heavy loads |
| Rule of thumb | Mostly writes, few reads | Reads dominate; or a few keys written often and many rarely |

```
Leveled compaction (simplified)

L0:  [new] [new] [new]          ← freshly flushed memtables, overlapping key ranges
L1:  [a–m]        [n–z]          ← size limit: small
L2:  [a–f] [g–m] [n–s] [t–z]     ← size limit: larger
         ▲
         └── when L1 exceeds its limit, some of its SSTables are merged into L2
```

The book's verdict: despite the subtleties, *keeping a cascade of SSTables merged in the background is simple and effective*, and most LSM implementations offer several strategies for different workloads.

---

## 🤔 YOUR TURN — Server or Library?

```
QUESTION_2:
Three teams ask whether they should run a database server or use an
embedded database:

a) A note-taking mobile app that stores each user's notes on the phone.
b) A B2B SaaS with 3,000 customers; each customer's data is under 2 GB,
   and you never run queries that combine data from several customers.
c) A payments ledger shared by 40 microservices with thousands of
   concurrent transactions.

1. What is an embedded storage engine, and how does an application talk
   to it? Name three examples.
2. For each team, recommend embedded or client/server, and explain.
```

```
CORRECT_ANSWER_2:
1. An embedded database is a library that runs in the same process as
   the application, usually reading and writing files on the local disk.
   It exposes no network API; you use it through normal function calls.
   Examples: RocksDB, SQLite, LMDB, DuckDB, KùzuDB.

2. a) Embedded (e.g., SQLite): embedded databases are very commonly
      used in mobile apps to store the local user's data.
   b) Embedded can work: in a multitenant system where each tenant is
      small and completely separate (no cross-tenant queries), you can
      use one embedded database instance per tenant.
   c) Client/server: the data is shared by many services and there are
      many concurrent transactions, which doesn't fit an embedded
      database inside one process.

GRADING_RUBRIC:
- Must define embedded as an in-process library without a network API
- Must name at least three examples from the book
- Must choose embedded for (a), per-tenant embedded as viable for (b),
  client/server for (c)
- Must cite the book's conditions: data fits one machine, not many
  concurrent transactions, tenants fully separate
- Bonus: noting that the same storage techniques apply to both kinds of
  database
```

---

## 📖 The Reveal: Embedded Storage Engines

Many databases run as a service you query over the network. **Embedded databases** are libraries running *inside your process*, reading and writing local files, called through normal functions: **RocksDB, SQLite, LMDB, DuckDB, KùzuDB**.

When they fit:
- **Mobile apps**: storing the local user's data.
- **Backends**: when the data fits on a single machine and there aren't many concurrent transactions.
- **Multitenant systems** where each tenant is small and fully separate: potentially **one embedded database per tenant**.

The storage and retrieval techniques in this chapter apply to both embedded and client/server databases. Scaling across machines comes in Chapters 6 and 7.

---

## 🧪 Checkpoint Quiz

### Q1: Diagnose the Cluster
```
QUESTION:
A cluster using size-tiered compaction serves a read-heavy API. Reads
for some keys check 12 SSTables and p99 latency is high. What would you
change and why? What do you gain and lose?
```
```
CORRECT_ANSWER:
Switch to leveled compaction. In levels above L0 the SSTables are
partitioned by key range, so a lookup checks fewer SSTables, which makes
it more efficient for reads; it also compacts incrementally and uses
less disk space. The cost is more compaction work on writes, so it
handles very high write throughput less well than size-tiered. Measure
with the real workload before and after.

GRADING_RUBRIC:
- Must propose leveled compaction
- Must explain fewer SSTables per lookup
- Must name the write-throughput trade-off
- Bonus: recommending a benchmark on the real workload
```

### Q2: The 898 MB Puzzle
```
QUESTION:
In the book's example, four 256 MB SSTables are compacted into one
898 MB SSTable, not 1,024 MB. Where did the other 126 MB go?
```
```
CORRECT_ANSWER:
Compaction keeps only the most recent value for each key and drops
values that are no longer needed: older versions of overwritten keys,
keys deleted by tombstones, and values whose time-to-live expired. So
the merged file is smaller than the sum of its inputs.

GRADING_RUBRIC:
- Must mention overwrites, deletions/tombstones and TTL expiry
- Must link to "keep only the latest value per key"
```

### Q3: True or False
```
QUESTION:
True or false, with a one-line justification:
a) Embedded databases can't be used on servers.
b) Leveled compaction generally needs more temporary disk space than
   size-tiered.
c) SQLite and DuckDB are examples of embedded databases.
```
```
CORRECT_ANSWER:
a) False: they're a good backend choice when the data fits on one
   machine and there aren't many concurrent transactions (e.g., one per
   tenant).
b) False: size-tiered needs more, because merging its very large
   SSTables requires a lot of temporary space; leveled compacts
   incrementally.
c) True: both run as libraries inside the application process.

GRADING_RUBRIC:
- a False, b False, c True
- Each with a correct justification
```

---

## 💡 Key Takeaway

> **Size-tiered compaction favors write throughput but needs lots of temporary disk space, while leveled compaction favors reads and disk usage; and an embedded engine like SQLite or RocksDB is a library inside your process, a good fit when data fits on one machine and concurrency is low.**

---

## 🔗 What's Next

LSM-trees are popular, but the most widely used index structure works on a completely different principle: overwriting fixed-size pages in place.

→ [Module 4: B-Trees, Pages & the Write-Ahead Log](./04-module-b-trees.md)
