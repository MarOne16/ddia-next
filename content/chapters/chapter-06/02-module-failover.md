---
book_pages: "201-206"
pdf_pages: "225-230"
---

# Module 2: New Followers, Node Outages & Failover

## 🎯 Learning Objective
Learn how to add a follower without downtime, how followers recover after an outage, why object storage is changing database architecture, and why failing over from a dead leader is full of traps.

---

## 🎭 Situation: The 3 a.m. Failover

An online marketplace runs MySQL with one leader and two asynchronous followers. Primary keys come from an auto-increment counter. The same IDs are used as keys in a Redis cache that stores each user's private session data.

At 3:02 a.m., monitoring stops receiving heartbeats from the leader. The automatic failover tool waits **5 seconds**, then promotes follower 2, which turns out to be **40 seconds** behind. At 3:09 a.m. the old leader comes back: it had been stuck in a long garbage-collection pause and still believes it's the leader.

By morning, customers report seeing **other people's orders** in their accounts.

The VP of Engineering asks:

> *"Explain to me what went wrong, step by step. Should we just turn automatic failover off?"*

---

## 🤔 YOUR TURN — Post-Mortem

```
QUESTION_1:
1. What are the three steps of an automatic failover according to the
   book?
2. What happened to the 40 seconds of writes that the old leader had
   accepted but not replicated? What is the most common way systems
   handle them?
3. How could promoting a lagging follower cause customers to see other
   people's data? (Hint: think about the auto-increment counter and
   Redis.)
4. The old leader came back still believing it was the leader. What is
   this situation called, and why is it dangerous?
5. Was a 5-second timeout a good choice? What is the trade-off?
6. Should they turn automatic failover off? Give the book's view.
```

```
CORRECT_ANSWER_1:
1. (a) Determine that the leader has failed, usually with a timeout
   (no response for, say, 30 seconds). (b) Choose a new leader, by
   election among the remaining replicas or appointment by a controller
   node; the best candidate is the most up-to-date replica (a consensus
   problem). (c) Reconfigure the system: clients send writes to the new
   leader, and the old leader must become a follower if it returns.

2. With asynchronous replication, the new leader never received them.
   The most common solution is to discard the old leader's unreplicated
   writes, which means writes clients believed committed weren't
   durable.

3. The new leader's auto-increment counter lagged behind the old
   leader's, so it reused primary keys already assigned by the old
   leader. Those keys were also used in Redis, so new rows were linked
   to cache entries belonging to other rows: data from one user was
   shown to another. This is the GitHub incident the book describes.
   Discarding writes is especially dangerous when other storage systems
   are coordinated with the database.

4. Split brain: two nodes both believe they are the leader. If both
   accept writes and there's no conflict resolution, data is likely lost
   or corrupted. Some systems shut one down when two leaders are
   detected (fencing), but a badly designed mechanism can shut both
   down, and by the time it acts, data may already be corrupted.

5. Too short, probably. A short timeout means faster recovery but more
   unnecessary failovers: a load spike or network glitch can delay
   responses past the timeout, and failing over a system already under
   stress makes things worse. A long timeout means longer recovery when
   the leader really is dead.

6. These problems have no easy solutions, so some operations teams do
   prefer manual failover even when the software supports automatic
   failover. Whatever they choose, the most important thing is to pick
   an up-to-date follower (the synchronous one, or the one with the
   highest log sequence number).

GRADING_RUBRIC:
- Must list detect / choose / reconfigure
- Must say unreplicated writes are usually discarded (lost)
- Must explain primary-key reuse leaking data through Redis
- Must name split brain and explain why it's dangerous
- Must describe the timeout trade-off in both directions
- Must mention that some teams prefer manual failover, and that the key
  is choosing the most up-to-date follower
- Bonus: mentioning fencing
```

---

## 📖 The Reveal: Failover Is Fraught

**Failover** = promoting a follower to leader, pointing clients at it, and making the other followers consume from it. It can be manual or automatic. Automatic failover has three steps:

1. **Determine that the leader has failed.** There's no foolproof way to know what happened, so most systems use a **timeout** (e.g., 30 seconds without a response). Planned maintenance is different: the leader can hand off safely before shutting down.
2. **Choose a new leader**, by election among a majority of remaining replicas or appointment by a controller node. The best candidate is the most up-to-date replica. Getting all nodes to agree is a **consensus** problem (Chapter 10).
3. **Reconfigure the system** so clients write to the new leader and the old leader, if it returns, steps down and becomes a follower.

What can go wrong:

| Trap | What happens |
|---|---|
| **Lost writes** | With async replication, the new leader lacks the old leader's last writes. They're usually **discarded**, so "committed" writes weren't durable. |
| **External systems** | Discarded writes are especially dangerous when other stores depend on the database. At GitHub, a lagging MySQL follower was promoted, **reused auto-increment primary keys** that were also used in Redis, and private data was disclosed to the wrong users. |
| **Split brain** | Two nodes believe they're leader. If both accept writes, data is lost or corrupted. Shutting one down (**fencing**) helps, but a careless mechanism can shut both down, or act too late. |
| **Timeout choice** | Too long → slow recovery. Too short → unnecessary failovers during load spikes or network glitches, making a struggling system worse. |

> These issues (node failures, unreliable networks, and trade-offs around consistency, durability, availability and latency) are fundamental problems in distributed systems, discussed further in Chapters 9 and 10.

---

## 🔑 Critical Concept: Pick the Most Up-to-Date Follower

The book singles this out as the most important thing in failover. With synchronous or semisynchronous replication, choose the follower the old leader waited for. With asynchronous replication, choose the follower with the **highest log sequence number**. Losing a fraction of a second of writes may be tolerable; promoting a follower that is days behind could be catastrophic.

---

## 🤔 YOUR TURN — Adding and Recovering Followers

```
QUESTION_2:
The marketplace now wants a third follower. A junior engineer proposes:
"I'll rsync the leader's data directory to the new machine while the
database runs, then start MySQL on it."

1. Why won't that work? What's the naive fix, and why is it unacceptable?
2. Describe the book's four-step process for setting up a new follower
   without downtime. What must the snapshot be associated with?
3. Follower 1 was offline for 6 hours during a datacenter repair. How
   does it catch up when it returns, and what load does that create?
4. If a follower is offline for weeks, the leader faces a choice about
   its log. What is the choice?
```

```
CORRECT_ANSWER_2:
1. The database is constantly being written to, so a plain file copy sees
   different parts of the database at different points in time; the
   result may not make sense. Locking the database during the copy would
   make it consistent but would make it unavailable for writes, against
   the goal of high availability.

2. (a) Take a consistent snapshot of the leader, ideally without
   locking the whole database (also needed for backups; sometimes via
   third-party tools such as Percona XtraBackup for MySQL). (b) Copy the
   snapshot to the new follower. (c) The follower connects to the leader
   and requests all changes since the snapshot; this requires the
   snapshot to be associated with an exact position in the leader's
   replication log (PostgreSQL's log sequence number; MySQL's binlog
   coordinates or GTIDs). (d) Once it has processed the backlog, it has
   caught up and continues streaming changes.

3. Catch-up recovery: from its local log the follower knows the last
   transaction it processed, so it asks the leader for all changes since
   then and applies them. With 6 hours of writes there's a big backlog,
   putting high load on both the recovering follower and the leader,
   which has to send it.

4. Either retain the log until the follower returns (risking running
   out of disk space on the leader), or delete the log the follower
   hasn't acknowledged, in which case the follower can't recover from
   the log and must be restored from a backup.

GRADING_RUBRIC:
- Must explain why a live file copy is inconsistent and why locking is
  unacceptable
- Must give snapshot → copy → request changes since snapshot position →
  caught up, and name a log position (LSN, binlog coordinates, GTID)
- Must explain catch-up recovery and the extra load on both nodes
- Must state the retain-log vs delete-log choice
- Bonus: mentioning archived logs and snapshots in object storage
  (WAL-G, Litestream) to seed followers
```

---

## 📖 The Reveal: Followers Come and Go

**Setting up a new follower** (usually without downtime):

```
1. consistent snapshot of leader  ──►  tied to log position (LSN / GTID)
2. copy snapshot to new follower
3. follower asks leader: "all changes since position X"
4. backlog applied  ──►  caught up, keeps streaming
```

You can also archive the replication log plus periodic snapshots to an **object store**. That gives you backups and disaster recovery, and steps 1–2 become a download. WAL-G does this for PostgreSQL, MySQL and SQL Server; Litestream does it for SQLite.

**Follower failure: catch-up recovery.** Each follower keeps a log of changes on local disk. After a crash or network interruption, it asks the leader for everything since its last processed transaction. Simple in concept, but a long outage at high write throughput means a large backlog and heavy load on both sides. If the follower is gone too long, the leader must choose between keeping the log (disk may fill up) and deleting it (the follower must be restored from a backup).

### Databases Backed by Object Storage

Many databases now serve live queries from object stores (Amazon S3, Google Cloud Storage, Azure Blob Storage):

| Benefits | Costs |
|---|---|
| Cheap storage for less-queried data; hot data served from memory and SSDs | Much higher read/write latency than local disks or EBS |
| Built-in multi-zone or multi-region replication, very high durability, avoids inter-zone network fees | Per-API-call fees force batching, adding more latency |
| Conditional writes (compare-and-set) can implement transactions and leader election | Objects are often immutable, so random writes in a large object are very expensive |
| Open formats (Parquet, Iceberg) simplify data integration | Often no standard filesystem interface; FUSE mounts may lack POSIX features |

Responses vary: **tiered storage** (cold data in object storage, hot data on SSD/NVMe), object storage as the primary tier with a separate low-latency store for the WAL (Amazon EBS, Neon's Safekeepers), or a **zero-disk architecture (ZDA)**, where all data lives in object storage and disks and memory are only caches. Nodes then have no persistent state. WarpStream, Confluent Freight, Bufstream and Redpanda Serverless (all Kafka-compatible), Turbopuffer, SlateDB and nearly every modern cloud data warehouse take this approach.

---

## 🧪 Checkpoint Quiz

### Q1: Snapshot Position
```
QUESTION:
Why must a snapshot used to seed a new follower be associated with an
exact position in the leader's replication log? What would go wrong
without it?
```
```
CORRECT_ANSWER:
The follower must request exactly the changes that happened after the
snapshot. Without a precise position (LSN, binlog coordinates, GTID), it
would either miss changes made between the snapshot and the start of
streaming, or apply some changes twice, leaving it inconsistent with the
leader.

GRADING_RUBRIC:
- Must explain the follower needs to know where to resume
- Must name the risk of missing or duplicating changes
```

### Q2: Planned vs Unplanned
```
QUESTION:
You need to reboot the leader to install a kernel security patch. Why is
this less risky than an unplanned leader crash, according to the book?
```
```
CORRECT_ANSWER:
For planned maintenance, the system doesn't need to detect the failure
with a timeout: the leader can trigger a safe handoff to a follower
before shutting down, so there's no guessing whether it's dead, no
waiting for a timeout and no risk of losing unreplicated writes.

GRADING_RUBRIC:
- Must mention the leader can hand off safely before shutting down
- Must contrast with timeout-based detection of an unplanned failure
```

### Q3: Zero-Disk Trade-off
```
QUESTION:
A team is choosing between a Kafka-compatible system with a zero-disk
architecture and classic Kafka on local disks. Give one operational
advantage of the zero-disk design and one performance cost.
```
```
CORRECT_ANSWER:
Advantage: nodes hold no persistent state (disks and memory are only
caches), which dramatically simplifies operations: replacing or scaling
nodes doesn't require copying data, and the object store provides
replication and durability. Cost: object stores have much higher read
and write latency than local disks, and per-request fees push the system
to batch writes, increasing latency further.

GRADING_RUBRIC:
- Must name stateless nodes / simpler operations (or durability from the
  object store)
- Must name higher latency (and/or batching due to per-call fees)
```

---

## 💡 Key Takeaway

> **New followers start from a snapshot tied to a log position and then catch up; failed followers replay what they missed; but a failed leader needs failover, which risks lost writes, split brain and badly tuned timeouts, so always promote the most up-to-date follower.**

---

## 🔗 What's Next

We keep saying the leader "sends its log" to followers. But what does that log actually contain? It turns out the choice has a big effect on upgrades.

→ [Module 3: Implementation of Replication Logs](./03-module-replication-logs.md)
