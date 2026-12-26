---
book_pages: "229-235"
pdf_pages: "253-259"
---

# Module 8: Leaderless Replication & Quorums

## 🎯 Learning Objective
Understand Dynamo-style leaderless replication: writing while a node is down, how replicas catch up (read repair, hinted handoff, anti-entropy), how quorum parameters n, w and r work, why w + r > n is not an absolute guarantee, and how to monitor staleness.

---

## 🎭 Situation: The IoT Sensor Store

A smart-building company stores readings from **2 million sensors** in Cassandra, with each value replicated on **n = 3** nodes. The team uses `w = 1, r = 1` because "it's the fastest". Lately, dashboards sometimes show a thermostat setting that was changed minutes ago, and after a node was rebuilt from a replica, a few settings "un-changed" themselves.

A new architect proposes `n = 3, w = 2, r = 2` and says:

> *"With w + r > n, every read is guaranteed to see the latest write. Problem solved forever."*

The SRE lead is unconvinced:

> *"And when a node is down for a reboot, do writes fail? How does it catch up afterwards? How would we even know replicas are falling behind?"*

---

## 🤔 YOUR TURN — How Leaderless Writes Work

```
QUESTION_1:
1. In a leaderless system with three replicas, one is rebooting. How is
   a write handled, and why is there no failover?
2. When that replica comes back, a client reads from it and gets an old
   value. How do leaderless reads avoid returning stale data?
3. Describe the three mechanisms by which a replica catches up on
   missed writes. Which one covers values that are never read?
4. Why do people call this kind of database "Dynamo-style"? Is Amazon
   DynamoDB a leaderless database?
```

```
CORRECT_ANSWER_1:
1. The client (or a coordinator node on its behalf) sends the write to
   all three replicas in parallel. The two available replicas accept it;
   once the required number of acknowledgments (say 2 of 3) arrive, the
   write is considered successful and the missed replica is ignored.
   All replicas are equal, so there is no leader to fail over. Unlike a
   leader, a coordinator doesn't enforce an ordering of writes.

2. Reads are also sent to several replicas in parallel. Each value is
   tagged with a version number or timestamp; the client uses the value
   with the greatest one, even if only one replica returned it.

3. Read repair: a client reading from several nodes detects a stale
   response and writes the newer value back to that replica (works well
   for frequently read values). Hinted handoff: another replica stores
   writes for the unavailable one as hints and sends them when it
   returns, then deletes them; this covers values that are never read.
   Anti-entropy: a background process looks for differences between
   replicas and copies missing data, in no particular order and possibly
   with significant delay.

4. Amazon's in-house Dynamo system (2007) revived leaderless
   replication, and Riak, Cassandra and ScyllaDB were inspired by it.
   DynamoDB is not leaderless: despite the name, it has a completely
   different architecture, using single-leader replication based on
   Multi-Paxos.

GRADING_RUBRIC:
- Must describe parallel writes, ack threshold, no failover
- Must describe parallel reads with version numbers and choosing the
  newest
- Must explain read repair, hinted handoff and anti-entropy, and that
  hinted handoff covers rarely read values
- Must say DynamoDB is single-leader (Multi-Paxos), not Dynamo-style
```

---

## 📖 The Reveal: No Leader, No Failover

Some of the earliest replicated systems were leaderless. The idea became fashionable again after Amazon's **Dynamo** paper (2007). **Riak, Cassandra and ScyllaDB** are open source Dynamo-style datastores. (Amazon **DynamoDB** is *not*: it uses single-leader replication based on Multi-Paxos.)

```
write v7 ─┬─► replica 1  ✓ ok
user 1234 ├─► replica 2  ✓ ok        2 of 3 acks → success
          └─► replica 3  ✗ down

read     ─┬─► replica 1  → v7
user 2345 ├─► replica 2  → v7        newest = v7
          └─► replica 3  → v6 (stale) ──► read repair: write v7 back
```

**Catching up on missed writes**

| Mechanism | How | Best for |
|---|---|---|
| **Read repair** | Reader writes the newer value back to stale replicas | Values read often |
| **Hinted handoff** | Another replica stores *hints* for the down replica and hands them over later | Values that are never read |
| **Anti-entropy** | Background process compares replicas and copies missing data, unordered, possibly slow | Everything else |

---

## 🔑 Critical Concept: Quorums, w + r > n

With **n** replicas, every write must be confirmed by **w** nodes and every read must query at least **r** nodes. If **w + r > n**, the set of nodes written to and the set read from **must overlap**, so at least one of the r nodes has the latest value. These are **quorum reads and writes**: think of w and r as the minimum votes needed.

```
n = 5, w = 3, r = 3:      written: [1][2][3] [4] [5]
                          read:            [3][4][5]
                                            ▲ overlap guarantees ≥ 1 fresh copy
```

- Requests normally go to **all n** replicas in parallel; w and r are how many responses you **wait for**.
- If fewer than w or r nodes respond, the operation **returns an error**. The client doesn't care why a node failed.
- Common choice: **n odd (3 or 5), w = r = (n + 1) / 2** rounded up. n = 3 tolerates 1 unavailable node; n = 5 tolerates 2.
- Read-heavy workloads might use **w = n, r = 1**: fast reads, but a single failed node makes all writes fail.
- Quorums don't have to be majorities; only the **overlap** matters.
- A cluster may have more than n nodes; each value lives on n of them (sharding, Chapter 7).

---

## 🤔 YOUR TURN — Is w + r > n a Guarantee?

```
QUESTION_2:
1. The team currently uses n = 3, w = 1, r = 1. What does w + r ≤ n give
   them, and what does it cost?
2. The architect claims w + r > n guarantees every read sees the latest
   write. Give at least four edge cases from the book where this fails.
   Which one explains the settings that "un-changed" themselves?
3. How does the book characterize what w and r really give you?
4. How would you monitor replication health in this leaderless system,
   and why is it harder than with a leader?
```

```
CORRECT_ANSWER_2:
1. Reads and writes still go to all n nodes, but fewer successful
   responses are required. Benefits: lower latency and higher
   availability: they keep working until fewer than w (or r) replicas
   are reachable. Cost: a higher chance of reading stale values, because
   the read may not include the node with the latest value.

2. (a) A node with a new value fails and is restored from a replica with
   an old value: the number of replicas with the new value can drop
   below w. This explains the settings that "un-changed" after the
   rebuild. (b) During rebalancing, nodes may disagree about which nodes
   hold the n replicas, so quorums may not overlap. (c) A read
   concurrent with a write may or may not see the new value; one read
   can see it and a later read the old value. (d) A write that succeeded
   on fewer than w replicas is reported as failed but isn't rolled back
   where it succeeded, so later reads may or may not return it.
   (e) With real-time clock timestamps (Cassandra, ScyllaDB), writes can
   be silently dropped if a node with a faster clock wrote the same key.
   (f) Concurrent writes may be applied in different orders on different
   replicas, causing a conflict.

3. Dynamo-style databases are generally optimized for use cases that
   can tolerate eventual consistency. w and r let you adjust the
   probability of reading stale values, but it's wise not to treat them
   as absolute guarantees.

4. Leader-based systems expose replication lag metrics: writes are
   applied in the same order everywhere, so lag = leader's log position
   minus follower's position. Leaderless systems have no fixed order of
   writes, so that's not possible. The number of stored hints for handoff
   is one measure, but it's hard to interpret. Still, you need to
   quantify "eventual" and alert when replication falls behind (network
   problems, overloaded nodes).

GRADING_RUBRIC:
- Must explain the latency/availability vs staleness trade-off for
  w + r ≤ n
- Must list at least four edge cases, and link restore-from-stale-replica
  to the observed bug
- Must characterize quorums as probabilistic tuning, not absolute
  guarantees, for eventual-consistency use cases
- Must contrast log-position lag monitoring with leaderless difficulty
  (hint counts)
```

---

## 📖 The Reveal: The Limits of Quorum Consistency

| Configuration | Effect |
|---|---|
| **w + r > n** | Read and write sets overlap → you *generally* read the latest value |
| **w + r ≤ n** | Lower latency, higher availability, more likely stale reads |
| **Majorities** (w, r > n/2) | Overlap plus tolerance of ⌊n/2⌋ failures |

Even with w + r > n, edge cases break the expectation:

1. **Restore from a stale replica**: the number of new copies can fall below w.
2. **Rebalancing** in progress: nodes disagree about which n nodes hold the value.
3. **Read concurrent with a write**: one read sees the new value, a later read the old one.
4. **Partially failed write**: succeeded on fewer than w replicas, reported as failed, **not rolled back**.
5. **Clock-based timestamps** (Cassandra, ScyllaDB): writes silently dropped due to clock skew.
6. **Concurrent writes** applied in different orders: a conflict (Module 9).

> Quorums *appear* to guarantee reading the latest value, but in practice it is not so simple. Treat w and r as tuning the **probability** of stale reads, not as absolute guarantees.

**Monitoring staleness.** Leader-based databases expose replication lag (leader position minus follower position) because every node applies writes in the same order. Leaderless systems have no fixed order, so monitoring is harder; hint counts help but are hard to interpret. Even if your app tolerates stale reads, you need to **quantify "eventual"** and be alerted when replication falls behind.

---

## 🧪 Checkpoint Quiz

### Q1: Quorum Arithmetic
```
QUESTION:
For each configuration, say whether reads are expected to be up to date
(w + r > n), and how many unavailable nodes reads and writes can each
tolerate:
a) n = 3, w = 2, r = 2
b) n = 5, w = 3, r = 3
c) n = 3, w = 3, r = 1
d) n = 5, w = 2, r = 2
```
```
CORRECT_ANSWER:
a) 4 > 3, quorum holds. Writes tolerate 1 down node, reads tolerate 1.
b) 6 > 5, quorum holds. Writes tolerate 2, reads tolerate 2.
c) 4 > 3, quorum holds. Writes tolerate 0 (any failure blocks writes),
   reads tolerate 2. Fast reads.
d) 4 ≤ 5, quorum not satisfied: stale reads are likely, but writes and
   reads each tolerate 3 unavailable nodes.

GRADING_RUBRIC:
- Correct quorum check for each
- Correct tolerance: n − w for writes, n − r for reads
```

### Q2: Which Catch-Up Mechanism?
```
QUESTION:
A sensor's configuration key is written once and almost never read. Its
replica was down during the write. Which catch-up mechanisms will fix
the stale replica, and which won't?
```
```
CORRECT_ANSWER:
Read repair won't help much, because it only fixes values when they are
read. Hinted handoff will: another replica stored the write as a hint and
hands it over when the replica returns. Anti-entropy will also
eventually copy the missing data, though in no particular order and
possibly with a significant delay.

GRADING_RUBRIC:
- Read repair: no (needs reads)
- Hinted handoff and anti-entropy: yes
```

### Q3: The Failed Write That Wasn't
```
QUESTION:
With n = 3 and w = 2, a client's write succeeds on one replica but fails
on the other two (disk full). The client gets an error and tells the
user "save failed". What might later reads return, and why?
```
```
CORRECT_ANSWER:
Later reads may or may not return the "failed" value. The write was not
rolled back on the replica where it succeeded, so a read that includes
that replica (and picks the newest version) can return it, while other
reads return the old value. A write reported as failed can still show up.

GRADING_RUBRIC:
- Must say the value may appear later
- Must explain there's no rollback on the successful replica
```

---

## 💡 Key Takeaway

> **Leaderless databases write to and read from several replicas in parallel, repair stale ones through read repair, hinted handoff and anti-entropy, and use w + r > n quorums to make fresh reads likely, but edge cases mean quorums tune the probability of staleness rather than guarantee freshness.**

---

## 🔗 What's Next

Why choose leaderless at all? And when two clients write the same key concurrently, how does the database know it's a conflict rather than an overwrite?

→ [Module 9: Leaderless Performance & Detecting Concurrent Writes](./09-module-concurrent-writes.md)
