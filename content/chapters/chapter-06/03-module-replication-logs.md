---
book_pages: "206-208"
pdf_pages: "230-232"
---

# Module 3: Implementation of Replication Logs

## 🎯 Learning Objective
Compare the three ways a leader can describe its writes to followers (statement-based, write-ahead log shipping and logical row-based logs) and understand how that choice affects correctness, upgrades and change data capture.

---

## 🎭 Situation: The Upgrade That Needs Downtime

A logistics company runs a 2 TB PostgreSQL 15 cluster with physical streaming replication. They want PostgreSQL 17. The DBA explains that the followers can't run a newer major version than the leader, so the upgrade needs a maintenance window of about **2 hours**. The business allows **5 minutes** of downtime per quarter.

Meanwhile, a developer on another team writes:

> *"Why not just send the SQL statements to the followers? Then any version can run them. Our old MySQL 5.0 setup did that."*

And the analytics team wants every change to the `shipments` table streamed to their warehouse.

The head of infrastructure asks:

> *"Is there one replication method that solves all three: correct replicas, upgrades without downtime, and a feed for analytics?"*

---

## 🤔 YOUR TURN — What Goes in the Log?

```
QUESTION_1:
1. Give three ways statement-based replication can make replicas
   diverge. Use this statement as one example:
   UPDATE shipments SET eta = NOW() + INTERVAL '2 days', tracking_id = RAND()
   WHERE status = 'pending';
2. How can statement-based replication be made safe? Name a system that
   does this.
3. What is write-ahead log (WAL) shipping, and why does it make the
   PostgreSQL major-version upgrade require downtime?
4. What is a logical (row-based) log? What does it contain for an
   insert, a delete and an update?
5. Which method answers all three of the head of infrastructure's needs,
   and why?
```

```
CORRECT_ANSWER_1:
1. (a) Nondeterministic functions such as NOW() and RAND() produce
   different values on each replica. (b) Statements that depend on
   existing data (UPDATE ... WHERE status = 'pending') or use
   auto-increment columns must execute in exactly the same order on
   every replica, which is limiting with concurrent transactions.
   (c) Statements with side effects (triggers, stored procedures,
   user-defined functions) may cause different side effects on each
   replica unless fully deterministic.

2. The leader can replace nondeterministic calls with fixed values when
   logging the statement. More generally, require all transactions to be
   deterministic and execute them in a fixed order (state machine
   replication, similar to event sourcing). VoltDB does this. MySQL
   (which used statement-based replication before 5.1) now switches to
   row-based replication when a statement is nondeterministic.

3. The leader sends its write-ahead log, the low-level log of which
   bytes changed in which disk blocks, to followers, which build an
   exact copy of the leader's files (PostgreSQL, Oracle). Because it's
   tightly coupled to the storage format, the leader and followers
   usually can't run different versions, so you can't upgrade followers
   first and fail over: the upgrade needs downtime.

4. A replication log decoupled from the storage engine, describing
   writes at row granularity. Insert: the new values of all columns.
   Delete: enough to identify the row (primary key, or all old column
   values if there's no primary key). Update: enough to identify the row
   plus the new values of all (or changed) columns. A multi-row
   transaction produces several records followed by a commit record.

5. Logical (row-based) replication. It is deterministic (it records
   resulting values, not statements); it can be kept backward
   compatible, so leader and followers can run different versions,
   enabling upgrades with minimal downtime (upgrade followers, then fail
   over); and external systems can parse it, which is change data
   capture for the warehouse. PostgreSQL implements it by decoding the
   WAL into row events; MySQL's binlog is a separate logical log.

GRADING_RUBRIC:
- Must name nondeterminism, ordering dependence and side effects
- Must mention replacing nondeterministic values / deterministic
  transactions (VoltDB)
- Must explain WAL shipping's coupling to the storage format and the
  version-mismatch consequence
- Must describe row-level insert/delete/update contents
- Must choose logical replication and link it to zero-downtime upgrades
  and change data capture
```

---

## 📖 The Reveal: Three Kinds of Replication Log

| Method | What's sent | Pros | Cons | Used by |
|---|---|---|---|---|
| **Statement-based** | Every `INSERT`/`UPDATE`/`DELETE` statement, re-executed on followers | Compact | Nondeterminism (`NOW`, `RAND`), order-dependence, side effects | MySQL before 5.1; VoltDB (with deterministic transactions) |
| **WAL shipping** | The storage engine's write-ahead log: which bytes changed in which disk blocks | Exact copy of the leader's files | Tightly coupled to the storage engine; versions usually can't differ | PostgreSQL, Oracle |
| **Logical (row-based)** | Row-level records: new values, identifying keys, commit markers | Decoupled from storage; backward compatible; parsable by external systems | Separate from the physical format (MySQL keeps a binlog *in addition* to the WAL) | MySQL binlog, PostgreSQL logical decoding |

**Statement-based replication** is a form of **state machine replication**: execute deterministic operations in a fixed order and every replica ends up in the same state, like event sourcing (Chapter 3). The catch is that determinism is hard to guarantee in practice.

**WAL shipping** reuses the log a B-tree engine already writes for crash recovery (Chapter 4): the leader writes it to disk and also sends it over the network.

---

## 🔑 Critical Concept: The Log Format Decides How You Upgrade

```
If followers can run a NEWER version than the leader:

  1. upgrade follower A ──► 2. upgrade follower B ──► 3. fail over to A
  4. upgrade old leader (now a follower)          =  zero-downtime upgrade

If the protocol forbids a version mismatch (often the case with WAL shipping):

  stop everything ──► upgrade all ──► restart       =  downtime
```

It looks like an implementation detail, but it has a big operational impact. A logical log can be kept **backward compatible**, which is what makes the first path possible.

---

## 🤔 YOUR TURN — Change Data Capture

```
QUESTION_2:
The analytics team plans to build their warehouse feed by polling:
SELECT * FROM shipments WHERE updated_at > :last_poll every minute.

1. What does a logical replication log offer that this polling approach
   doesn't? Think about deletes and intermediate states.
2. What is this technique called in the book, and which other use cases
   does the book mention for it?
3. A transaction updates three rows. What records appear in the logical
   log?
```

```
CORRECT_ANSWER_2:
1. The logical log records every insert, update and delete as it
   happens, in commit order. Polling misses deletes entirely (deleted
   rows no longer match the query), misses intermediate updates between
   polls, depends on every writer maintaining updated_at correctly, and
   adds query load.

2. Change data capture (CDC), covered in Chapter 12. The book mentions
   sending database contents to a data warehouse for offline analysis,
   or to specialized systems for building custom indexes and caches.

3. Three row-level records (each identifying its row and giving the new
   column values), followed by a record indicating that the transaction
   was committed.

GRADING_RUBRIC:
- Must say polling misses deletes and intermediate changes; the log
  captures every change in order
- Must name change data capture and at least one use case (warehouse,
  indexes, caches)
- Must describe one record per row plus a commit record
```

---

## 📖 The Reveal: Logs Are Also an Integration Point

Because a logical log is decoupled from storage internals, it's also **easy for external applications to parse**. That makes it the foundation of **change data capture**: streaming every change from the database into a data warehouse, search index or cache. Chapter 12 returns to this in depth.

---

## 🧪 Checkpoint Quiz

### Q1: Safe or Not?
```
QUESTION:
For each statement, say whether plain statement-based replication would
keep replicas identical, and why:
a) INSERT INTO events (id, created_at) VALUES (42, '2026-01-01 10:00');
b) INSERT INTO events (created_at) VALUES (CURRENT_TIMESTAMP);
c) UPDATE accounts SET balance = balance * 1.01 WHERE balance > 1000;
   (with other transactions running concurrently)
```
```
CORRECT_ANSWER:
a) Safe: fully deterministic literal values (assuming no triggers).
b) Unsafe: CURRENT_TIMESTAMP is nondeterministic and would differ on
   each replica (unless the leader substitutes a fixed value); if
   created_at is the only value, an auto-increment id also depends on
   execution order.
c) Unsafe unless executed in exactly the same order relative to
   concurrent transactions: its effect depends on existing data, so a
   different interleaving gives different results.

GRADING_RUBRIC:
- a safe; b unsafe (nondeterminism); c unsafe (order dependence)
```

### Q2: Coupling
```
QUESTION:
In one or two sentences: why is WAL shipping "tightly coupled to the
storage engine", and what is the practical consequence?
```
```
CORRECT_ANSWER:
The WAL describes data at a very low level (which bytes changed in which
disk blocks), so followers must use exactly the same storage format as
the leader. If the format changes between versions, leader and followers
can't run different versions, so upgrades typically require downtime.

GRADING_RUBRIC:
- Low-level byte/block description
- Version mismatch impossible → downtime for upgrades
```

### Q3: MySQL Today
```
QUESTION:
MySQL supports both statement-based and row-based replication. What does
it do by default when a statement contains nondeterminism, and why?
```
```
CORRECT_ANSWER:
It switches to row-based (logical) replication for that statement,
because a nondeterministic statement could produce different results on
each replica, while row-based records capture the actual resulting
values. Statement-based replication is still used sometimes because it's
compact.

GRADING_RUBRIC:
- Switches to row-based for nondeterministic statements
- Explains why (replica divergence) and notes compactness as the reason
  statements are still used
```

---

## 💡 Key Takeaway

> **A replication log can carry statements (compact but fragile under nondeterminism), physical WAL records (exact but tied to one storage version) or logical row changes (decoupled, backward compatible and parsable), which is why logical logs enable zero-downtime upgrades and change data capture.**

---

## 🔗 What's Next

Now we know how followers get their data. But what does a user see when reading from a follower that's a few seconds, or minutes, behind?

→ [Module 4: Problems with Replication Lag](./04-module-replication-lag.md)
