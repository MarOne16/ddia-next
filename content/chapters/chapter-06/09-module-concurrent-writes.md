---
book_pages: "235-242"
pdf_pages: "259-266"
---

# Module 9: Leaderless Performance & Detecting Concurrent Writes

## 🎯 Learning Objective
Compare the performance and resilience of leaderless and single-leader replication, see how leaderless systems run across regions, and learn how the happens-before relation, version numbers and version vectors let a database tell overwrites from concurrent writes.

---

## 🎭 Situation: The Slow Node and the Lost Cart Items

An e-commerce company is deciding between two architectures for its **shopping-cart service** (40,000 requests per second at peak, deployed in two regions):

- **Option A:** PostgreSQL with one leader and read replicas, automatic failover.
- **Option B:** a Dynamo-style leaderless store (Riak) with n = 3.

Two incidents shape the debate. Last month, a disk in the PostgreSQL leader started failing slowly: it never went down, but its response time went from **2 ms to 800 ms**, and the failover tool didn't trigger for 20 minutes. Meanwhile, a prototype on Cassandra-style LWW lost cart items: two devices of the same customer added items concurrently, and **one device's additions vanished**.

The architect asks:

> *"Which option handles slow nodes better? And if we go leaderless, how do we make sure concurrent cart updates are merged instead of silently overwritten?"*

---

## 🤔 YOUR TURN — Leader or Leaderless?

```
QUESTION_1:
1. Give three performance problems of reading from (and writing to) a
   single leader, as listed in the book.
2. Why is a leaderless architecture more resilient to the slow disk
   incident? What is request hedging, and what is a gray failure?
3. Give three performance problems that leaderless systems still have.
4. How do Cassandra/ScyllaDB and Riak handle multi-region operation
   differently? What's the trade-off of a local quorum?
```

```
CORRECT_ANSWER_1:
1. (a) Read throughput is limited by the leader's capacity (unless you
   read from async followers and accept stale reads). (b) If the leader
   fails, you wait for detection and failover; users notice the higher
   response times, and the system is unavailable during a long failover.
   (c) The system is very sensitive to performance problems on the
   leader: if it's slow (overload, resource contention), users feel it
   immediately.

2. There's no failover, and requests go to several replicas in parallel
   anyway, so one slow or unavailable replica barely affects response
   times: the client uses the faster responses. Using the fastest
   responses is request hedging, which can significantly reduce tail
   latency. A leaderless system doesn't distinguish between the normal
   case and the failure case, which helps with gray failures (a node
   that isn't down but runs degraded and unusually slowly) and
   overloaded nodes. A leader-based system must decide whether things
   are bad enough to fail over, which can itself cause disruption.

3. (a) Replicas must still detect unavailable peers to store hints, and
   the handoff adds load when the system is already strained.
   (b) More replicas means bigger quorums and more responses to wait
   for, raising the chance of hitting a slow replica (quorums are seldom
   more than 4 of 7 or 5 of 9). (c) A large network interruption can
   make it impossible to form a quorum; sloppy quorums (Riak, Dynamo) or
   consistency level ANY (Cassandra, ScyllaDB) let any reachable replica
   accept writes, with no guarantee later reads see them.

4. Cassandra/ScyllaDB: the client sends a multi-region write to a
   coordinator in its local region, which forwards it to all replicas in
   its region and one replica in every other region, which forwards it
   locally (avoiding repeated cross-region requests). Consistency levels
   choose a quorum across all regions, per region, or only local. Riak
   keeps client communication within one region (n counts replicas in
   that region) and replicates between clusters asynchronously, similar
   to multi-leader. A local quorum avoids waiting for slow cross-region
   requests but is more likely to return stale results.

GRADING_RUBRIC:
- Must list throughput limit, failover wait, sensitivity to a slow leader
- Must explain parallel requests, request hedging and gray failures
- Must list hint load, large-quorum tail latency, and quorum loss with
  sloppy quorums
- Must describe both multi-region approaches and the local quorum
  trade-off
- Bonus: noting that multi-leader offers even more network resilience
  but arbitrarily stale reads, with quorums as a compromise
```

---

## 📖 The Reveal: Resilience Without Failover

| | Single leader | Leaderless |
|---|---|---|
| Consistency | Strong guarantees possible | Hard or impossible to match |
| Slow/failed node | Users feel a slow leader; failover takes time and can itself disrupt | Other replicas answer; **request hedging** cuts tail latency |
| Gray failures | Must decide whether to fail over | Same code path for normal and failure cases |
| Weak spots | Read throughput bound by the leader | Hinted handoff load; big quorums hit slow replicas; quorum loss in large network splits |

> 💬 **Sloppy quorums**: when a client can't reach enough of a key's usual replicas, Riak and Dynamo can let any reachable replica accept the write (Cassandra and ScyllaDB call it consistency level ANY). Later reads may not see it, but that may beat a failed write.

Multi-leader replication is even more resilient to network interruptions (one nearby leader suffices) but reads can be arbitrarily out of date. **Quorums are a compromise**: good fault tolerance and a high likelihood of fresh reads.

**Multi-region:** Cassandra and ScyllaDB send writes to a local **coordinator**, which forwards them to every replica in its region and to one replica per other region. Consistency levels pick a quorum across all regions, one per region, or **local only** (faster, more likely stale). Riak keeps n within one region and replicates between regions asynchronously, much like multi-leader.

---

## 🔑 Critical Concept: Happens-Before Defines Concurrency

Writes can arrive at replicas in different orders. If each replica simply overwrote the value on every write, replicas would become **permanently inconsistent**:

```
node 1:  A            (missed B)        → X = A
node 2:  A, then B                      → X = B
node 3:  B, then A                      → X = A
```

Operation A **happens before** B if B knows about A, depends on it or builds on it. Two operations are **concurrent** if **neither happens before the other**. Physical time doesn't matter: two writes far apart in time are still concurrent if a network problem kept each unaware of the other. (People sometimes compare this to relativity: information can't travel faster than light.)

For any two operations there are three possibilities: A before B, B before A, or concurrent. **If one happened before the other, the later one overwrites; if they're concurrent, there's a conflict to resolve.** LWW can't tell the difference: a timestamp doesn't say whether two values conflict.

---

## 🤔 YOUR TURN — Version Numbers in Action

```
QUESTION_2:
Use the book's single-replica algorithm: the server keeps a version
number per key; a read returns all siblings plus the latest version; a
write must include the version from the prior read and merge all values
it received; the server overwrites values with that version or lower
and keeps higher-versioned values as siblings.

The cart is empty.
- Client 1 writes [milk] with no version.
- Client 2, not knowing about milk, writes [eggs] with no version.
- Client 1 writes [milk, flour] with version 1.

1. After each step, what does the server store (values and versions),
   and what does it return to the client?
2. Client 2 now writes [eggs, milk, ham] based on version 2. What
   remains on the server?
3. What happens to a write sent without any version number?
4. The real system has three replicas and no leader. Why is one version
   number per key no longer enough, and what replaces it? What does
   Riak call it?
```

```
CORRECT_ANSWER_2:
1. Step 1: stores [milk] as version 1, returns [milk], v1.
   Step 2: client 2's write has no version, so it's concurrent with
   everything; the server stores [eggs] as version 2 and keeps [milk]
   as a sibling, returning both values with v2.
   Step 3: version 1 means the write is based on [milk]; the server
   overwrites [milk] (v1) but keeps [eggs] (v2, concurrent). It stores
   [milk, flour] as version 3 and returns [milk, flour] and [eggs]
   with v3.

2. The write with version 2 overwrites everything at version ≤ 2 ([eggs];
   [milk] is already gone) but is concurrent with [milk, flour] (v3).
   The server keeps [milk, flour] (v3) and [eggs, milk, ham] (v4).
   No write was lost; the next writer merges the siblings.

3. It's concurrent with all other writes, so it overwrites nothing; it
   just becomes one more value returned on subsequent reads.

4. Several replicas accept writes concurrently, so we need a version
   number per replica as well as per key. Each replica increments its
   own counter and tracks the counters it has seen from other replicas.
   The collection is a version vector (the dotted version vector in
   Riak 2.0 is a notable variant). It's sent to clients on reads and
   back with writes; Riak encodes it as a string called the causal
   context. It distinguishes overwrites from concurrent writes and makes
   it safe to read from one replica and write back to another (siblings
   may result, but no data is lost if they're merged correctly).

GRADING_RUBRIC:
- Must trace the three steps correctly (v1, v2 with siblings, v3
  overwriting v1 but keeping v2)
- Must get step 4: [milk, flour] v3 and [eggs, milk, ham] v4
- Must say a versionless write overwrites nothing
- Must explain version vectors (per-replica counters), causal context,
  and reading from one replica / writing to another safely
- Common misconception: confusing version vectors with vector clocks
  (related but not the same; version vectors are right for comparing
  replica state)
```

---

## 📖 The Reveal: From Version Numbers to Version Vectors

The book's shopping-cart example (Figure 6-15) runs five writes from two clients:

```
1. C1: [milk]                    → v1: [milk]
2. C2: [eggs]                    → v2: [milk] , [eggs]               (siblings)
3. C1: [milk, flour]   @v1       → v3: [eggs] , [milk, flour]
4. C2: [eggs, milk, ham] @v2     → v4: [milk, flour] , [eggs, milk, ham]
5. C1: [milk, flour, eggs, bacon] @v3
                                 → v5: [eggs, milk, ham] , [milk, flour, eggs, bacon]
```

The clients are never fully up to date, because another operation is always running concurrently. But old versions get overwritten eventually and **no writes are lost**. The server never needs to interpret the values; it only compares version numbers, so the value can be any data structure. Clients merge siblings, ideally with a CRDT.

| Single replica | Multiple leaderless replicas |
|---|---|
| One version number per key | **Version vector**: one counter per replica, per key |
| Server compares version numbers | Replicas compare vectors to find overwrites vs concurrent writes |
| | Sent to clients on read, returned on write (Riak: **causal context**) |

> 💬 **Version vectors vs vector clocks:** a version vector is sometimes called a vector clock, but they're not quite the same. When comparing the state of replicas, version vectors are the right data structure.

**Resolving what you detect:** once concurrent values are identified, use the strategies from Module 7: LWW (Cassandra, ScyllaDB), manual resolution, or CRDTs (Riak).

---

## 🧪 Checkpoint Quiz

### Q1: Before or Concurrent?
```
QUESTION:
Classify each pair:
a) Client A inserts a row; client B later increments a counter in that
   row after reading it.
b) Clients A and B each write key X without having read the other's
   value.
c) Two writes 3 hours apart, where the second client was offline and
   had never seen the first write.
```
```
CORRECT_ANSWER:
a) A happens before B: B builds on A's value (causal dependency).
b) Concurrent: neither knew about the other.
c) Concurrent: physical time doesn't matter; the second write was made
   without knowledge of the first.

GRADING_RUBRIC:
- a happens-before, b concurrent, c concurrent
- Must justify c by awareness, not time
```

### Q2: Why Not Just LWW?
```
QUESTION:
Cassandra resolves conflicts with LWW. Why can't LWW alone tell you
whether two values actually conflict, and what does that mean for the
cart prototype that lost items?
```
```
CORRECT_ANSWER:
A timestamp orders all writes but doesn't say whether two writes were
concurrent or one followed the other. LWW therefore treats concurrent
writes like sequential ones and discards all but one. In the cart, one
device's concurrent additions were overwritten. To keep both, the
system must detect concurrency (version numbers / version vectors) and
merge siblings (e.g., with a CRDT).

GRADING_RUBRIC:
- Timestamps don't distinguish concurrent from sequential writes
- Concurrent additions are discarded
- Fix: version vectors + merging
```

### Q3: Hedging
```
QUESTION:
A leaderless read with n = 3, r = 2 is sent to all three replicas. One
replica is in a gray failure and responds in 900 ms; the others respond
in 3 ms and 4 ms. How long does the read take, and what is this effect
called?
```
```
CORRECT_ANSWER:
About 4 ms: the client waits only for the two fastest responses (r = 2)
and ignores the slow replica. Using the fastest responses from requests
sent in parallel is request hedging, which reduces tail latency and
makes gray failures barely noticeable.

GRADING_RUBRIC:
- ~4 ms, because only r responses are needed
- Names request hedging (and/or gray failure resilience)
```

---

## 💡 Key Takeaway

> **Leaderless replication shrugs off slow and failed nodes because every request goes to several replicas and there is no failover, and by tracking happens-before with version numbers or version vectors it can tell overwrites from concurrent writes, keeping concurrent values as siblings to merge instead of silently discarding them.**

---

## 🔗 What's Next

You've now seen all three replication families. Time to put them together in realistic scenarios.

→ [Module 10: Chapter 6 Final Assessment](./10-module-final-assessment.md)
