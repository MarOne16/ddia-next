# Module 10: Chapter 6 — Final Assessment

## 🎯 Purpose
This is a comprehensive scenario-based exam covering ALL of Chapter 6: single-leader replication, synchronous and asynchronous followers, failover, replication logs, replication lag anomalies, multi-leader replication, sync engines, conflict resolution, leaderless replication, quorums and version vectors. There are no hints here, just realistic situations requiring your judgment. Each scenario tests several concepts at once.

---

## 📋 Assessment Structure

- **6 scenarios**, increasing in complexity
- **Estimated time:** 30-45 minutes
- **Grading:** Each scenario has a rubric for LLM evaluation
- **Passing criteria:** Demonstrate understanding of trade-offs (not just "right answers")

---

## Scenario 1: The Payments Database
**Difficulty: ⭐⭐**

```
QUESTION:
A fintech company stores account balances in PostgreSQL with one leader
and two followers, all in one region across three availability zones.
Replication is fully asynchronous. The compliance team requires that no
confirmed payment can ever be lost, even if a machine is destroyed.

1. Does the current configuration meet the requirement? Explain what
   could happen during a leader failure.
2. Propose a replication configuration that meets it, and explain what
   happens to writes if a follower becomes unavailable.
3. The team also wants to stop taking nightly backups since "we now
   have three copies". Respond.
4. During failover, which follower should be promoted, and why?
```

```
CORRECT_ANSWER:
1. No. With asynchronous replication, the leader confirms writes before
   any follower has them. If it fails permanently, the new leader lacks
   those writes, and they're usually discarded: confirmed payments are
   lost.

2. Semisynchronous replication: one follower is synchronous, so a write
   is confirmed only once it exists on the leader and that follower.
   If the synchronous follower becomes unavailable or slow, an
   asynchronous follower is made synchronous, so writes keep flowing
   without losing the guarantee. (A majority quorum is also acceptable.)
   Making both followers synchronous would block writes whenever either
   one is down.

3. Keep backups. Replicas faithfully copy mistakes: an accidental
   deletion or bad update is replicated everywhere within seconds.
   Backups (snapshots, plus archived logs for point-in-time recovery)
   let you go back in time.

4. The synchronous follower (the one the leader waited for), since it
   has every confirmed write. With asynchronous replication, the one with
   the highest log sequence number. Promoting a lagging follower loses
   data and can cause issues like reused primary keys.

GRADING_RUBRIC:
- Must explain that async can lose confirmed writes on leader failure
- Must propose semisync (or a majority quorum) and explain promotion of
  an async follower when the sync one fails
- Must reject dropping backups with the replicated-mistake argument
- Must choose the most up-to-date follower
- Penalty: proposing all followers synchronous without noting writes
  block on any outage
```

---

## Scenario 2: The Social Feed With Replicas
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A social network serves profile pages and feeds from 20 asynchronous
MySQL read replicas spread across two regions; writes go to a leader in
region 1. Users use the web app and the mobile app interchangeably.
Typical lag is 200 ms; under load it reaches 45 seconds.

Bug reports:
a) "I edited my bio on my laptop, opened the app on my phone, and the
   old bio was there."
b) "A like count went from 120 to 118 to 121 as I refreshed."
c) "I saw a reply notification for a comment that doesn't exist yet."

1. Name the violated guarantee for each report and explain the cause.
2. For (a), design a solution that works across devices and regions.
3. For (b), propose a fix and say what happens when a replica fails.
4. For (c), suggest a fix.
5. The CTO asks whether they should move to a database with stronger
   guarantees. What does the book say about the trade-off?
```

```
CORRECT_ANSWER:
1. (a) Read-after-write consistency, across devices: the write went to
   the leader, the phone read from a lagging replica. (b) Monotonic
   reads: successive refreshes hit replicas with different lag, so
   values went backward. (c) Consistent prefix reads: the reply and the
   comment were replicated with different lag (e.g., different shards),
   so the effect was seen before the cause.

2. Track the user's last write (a logical timestamp such as the log
   position) in centralized metadata accessible from all devices; serve
   the user's reads from a replica caught up to that position, or from
   the leader (e.g., for a minute after an update, or always for the
   user's own profile). Route all of a user's devices to the same region
   (the leader's) when reads must go to the leader, since devices on
   different networks may reach different regions.

3. Pin each user to one replica, e.g., by hashing the user ID. If that
   replica fails, reroute the user's queries to another replica (and
   ideally to one that's at least as up to date).

4. Store causally related writes on the same shard (a comment with its
   replies), or use an approach that tracks causal dependencies; the
   notification could also be generated only after the comment is
   visible.

5. Handling lag in application code is complex and easy to get wrong;
   pretending async replication is synchronous causes problems. The
   simplest model is a database with strong consistency (linearizability)
   and transactions; NewSQL systems offer this with distributed fault
   tolerance. Weaker models remain valid when you need more resilience
   to network interruptions and lower overhead.

GRADING_RUBRIC:
- Must map a → read-after-write (cross-device), b → monotonic reads,
  c → consistent prefix
- Must address centralized metadata and region routing for (a)
- Must propose replica affinity by user ID with failover rerouting
- Must propose same-shard placement or causal tracking for (c)
- Must present the strong-consistency trade-off, not just "yes"
```

---

## Scenario 3: The Upgrade and the Warehouse
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A company runs a large MySQL cluster. Their replication is
statement-based (legacy configuration). They have three goals:
- replicas must never diverge
- major-version upgrades with minimal downtime
- a real-time feed of every change to their data warehouse

Recently, replicas diverged after this statement ran:
UPDATE coupons SET code = UUID() WHERE campaign_id = 7;

1. Explain the divergence, and two other ways statement-based
   replication breaks.
2. Compare statement-based, WAL shipping and logical (row-based)
   replication against the three goals.
3. Describe how they would perform a zero-downtime major-version upgrade
   with the method you recommend, step by step, including failover
   precautions.
```

```
CORRECT_ANSWER:
1. UUID() is nondeterministic, so each replica generated different
   codes. Other failures: statements that depend on existing data or
   auto-increment must run in the same order everywhere (hard with
   concurrent transactions); triggers, stored procedures and UDFs can
   have different side effects on each replica.

2. Statement-based: compact but can diverge, and isn't a clean
   integration feed. WAL shipping: exact copy, but tied to the storage
   format, so leader and followers usually can't run different versions
   (upgrades need downtime), and it's too low-level to parse for a
   warehouse. Logical (row-based): records resulting row values (no
   divergence from nondeterminism), can be kept backward compatible so
   versions can differ, and is easy for external systems to parse
   (change data capture). Logical replication meets all three goals;
   MySQL's binlog in row-based mode.

3. Upgrade followers one at a time to the new version (they can consume
   the logical log from the older leader); let them catch up; then
   perform a controlled failover to an upgraded, fully caught-up
   follower (planned handoff: the leader hands off safely instead of
   relying on a timeout, avoiding lost writes and split brain); make
   the old leader a follower and upgrade it. Monitor lag throughout.

GRADING_RUBRIC:
- Must identify nondeterminism and name ordering and side-effect issues
- Must compare all three methods against all three goals and pick
  logical replication
- Must describe upgrade-followers-then-failover and mention planned
  handoff / choosing an up-to-date follower
- Bonus: mentioning CDC by name
```

---

## Scenario 4: The Collaborative Planning App
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
You're designing a trip-planning app. Groups of friends edit a shared
itinerary: a title, an ordered list of activities, free-text notes per
activity, and a "votes" counter per activity. Users often edit while
travelling with no signal. The team also wants the app to keep working
if the startup shuts down.

1. What replication model is this, and why? Which architecture would you
   use on the client?
2. For each data type (title, activity list, notes text, votes counter),
   choose a conflict resolution approach and justify it. Explain why a
   naive union merge of the activity list would be wrong.
3. Explain how OT and a CRDT would merge two concurrent edits to an
   activity's notes ("museum" → "art museum" on one phone and
   "museum" → "museum!" on another).
4. A new requirement: "each activity has at most 10 participants". Can
   your design enforce it? What does the book say?
5. Which sync engines would you consider, given the "keep working if we
   shut down" requirement?
```

```
CORRECT_ANSWER:
1. Multi-leader replication taken to the extreme: each device holds a
   local replica that accepts writes, synced asynchronously, with lag of
   hours or days. Use a sync engine: local reads/writes, background
   sync, offline-first. The shut-down requirement makes it local-first.

2. Title: LWW with a logical clock (losing one concurrent rename may be
   acceptable) or keep siblings and let users pick. Activity list: a
   list CRDT (or OT) that tracks insertions, deletions and order. Notes:
   a text CRDT/OT that preserves all insertions and deletions. Votes: a
   counter CRDT that sums increments per replica without double
   counting. A union merge re-adds deleted activities (Amazon's cart
   anomaly), because it doesn't remember deletions.

3. OT: operations are expressed by index, e.g., insert "art " at 0 and
   insert "!" at 6; when the second is applied after the first, its
   index is transformed (to 10) to account for the earlier insertion,
   giving "art museum!". CRDT: each character has a unique ID; "!" is
   inserted after the ID of the last character (the final "m"), and
   "art " at the start (after nil); positions are by ID, so both apply
   in any order with no transformation and converge to "art museum!".

4. No, not strictly. Concurrent offline additions can push an activity
   over 10, and the merge can only drop someone afterwards. The book
   notes that such constraints can't be preserved by conflict
   resolution; enforcing them needs a single point of decision (e.g., a
   server-side check, which conflicts with offline writes).

5. Engines with an open source backend, which suit local-first software:
   Automerge, Yjs, PouchDB/CouchDB (rather than proprietary backends like
   Firestore, Realm or Ditto), ideally with an open sync protocol for
   which multiple providers exist.

GRADING_RUBRIC:
- Must identify multi-leader / sync engine / local-first
- Must pick suitable per-type strategies and explain the union anomaly
- Must explain OT index transformation and CRDT ID-based insertion
- Must say the participant limit can't be guaranteed by merging
- Must prefer open source sync backends for local-first
- Penalty: recommending LWW for everything without noting data loss
```

---

## Scenario 5: Tuning a Leaderless Cluster
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
A ride-sharing company stores driver locations and trip states in a
Cassandra cluster across two regions, n = 3 per region. Current settings:
writes at consistency ANY, reads at ONE. Problems:
- Riders sometimes see a trip as "requested" after the driver accepted.
- During a network partition, writes "succeeded" but disappeared.
- Nobody can say how far behind replicas are.

1. Explain each problem using the book's concepts.
2. Propose new settings for trip states (where freshness matters) and
   for driver locations (updated every 4 seconds, staleness OK). Justify
   each with quorum arithmetic and the local vs global quorum trade-off.
3. Even with w + r > n, list three reasons a rider might still see stale
   trip state.
4. Cassandra uses LWW with real-time clocks. What risk does this add for
   trip state transitions, and what would detect concurrent updates
   properly?
5. How would you monitor replication health?
```

```
CORRECT_ANSWER:
1. Stale "requested": reads at ONE with weak writes means w + r ≤ n, so
   reads often miss the replica with the latest value. Disappearing
   writes: consistency ANY is a sloppy quorum, so any reachable node can
   accept the write, with no guarantee later reads see it; data
   accepted outside the usual replicas may not be found. Unknown lag:
   leaderless systems apply writes in no fixed order, so there's no
   simple log-position lag metric.

2. Trip state: LOCAL_QUORUM-style w = 2, r = 2 per region (2 + 2 > 3),
   tolerating one down replica per region; local quorums avoid waiting
   on cross-region latency but cross-region reads may be stale, so
   route a trip's reads to the region that handles its writes, or use a
   global quorum for critical transitions at the cost of latency.
   Driver locations: w = 1, r = 1 (w + r ≤ n) for lowest latency and
   highest availability; a slightly stale location is overwritten 4
   seconds later anyway.

3. Any three: a read concurrent with the write; a node with the new
   value failing and being restored from a stale replica; rebalancing
   changing which nodes hold the replicas; a partially failed write not
   rolled back; clock-skew LWW dropping a write; concurrent writes
   applied in different orders.

4. With wall-clock timestamps, a node with a fast clock can make an
   earlier transition win, silently dropping a later one (e.g., "accepted"
   overwritten by "requested"). LWW also can't tell concurrent writes
   from sequential ones. Version vectors (or other causal tracking)
   detect concurrency so siblings can be resolved explicitly; for
   strict state machines, a single-leader/consensus store may be better.

5. Monitor hint counts (hard to interpret), read repair rates, repair
   (anti-entropy) progress, and node health; alert when these grow.
   The goal is to quantify "eventual" even though there's no clean lag
   metric.

GRADING_RUBRIC:
- Must explain w + r ≤ n staleness, sloppy quorum semantics, and the
  missing ordering for lag metrics
- Must choose quorum settings per data type with correct arithmetic
- Must discuss local vs global quorum trade-off
- Must list three quorum edge cases
- Must explain clock-skew LWW risk and version vectors
- Bonus: suggesting single-leader/consensus for strict state transitions
```

---

## Scenario 6: Architecture Review — Pick the Replication Model
**Difficulty: ⭐⭐⭐⭐⭐**

```
QUESTION:
A global company asks you to choose a replication approach for four
systems. For each, choose single-leader, multi-leader (including sync
engines) or leaderless; describe the configuration; name the main risk
and how you'd mitigate it.

A) Order and inventory management: stock must never go below zero; 
   customers on three continents; writes ~2,000/s.
B) A product-review and Q&A site: 95% reads, global audience, users
   must see their own posts immediately.
C) A note-taking app with offline support used on phones and laptops.
D) A metrics store ingesting 1 million data points per second from IoT
   devices; occasional loss or staleness is acceptable; must ride out
   slow and failed nodes with no hiccups.

Then answer: what single principle ties these choices together?
```

```
CORRECT_ANSWER:
A) Single-leader (or a consensus-based, strongly consistent NewSQL
   database): the non-negative stock constraint needs a single point of
   decision; multi-leader can't enforce it. Configuration: leader with
   a synchronous follower in another zone (semisync) plus async
   followers in other regions. Risk: write latency for remote continents
   and failover hazards (lost writes, split brain). Mitigate with
   semisync, promoting the most up-to-date follower, fencing, and
   careful timeouts; optionally conflict avoidance by giving each
   warehouse's stock a home region.

B) Single-leader with many async read replicas (read scaling) in
   several regions. Risk: replication lag anomalies. Mitigate with
   read-after-write techniques (own posts from the leader or a replica
   caught up to the user's last write LSN), monotonic reads via replica
   affinity, and lag monitoring.

C) Multi-leader via a sync engine: each device is a leader; offline is
   a long network delay. Risk: conflicting concurrent edits. Mitigate
   with CRDTs/OT for text and lists, tracking deletions; ideally an open
   source backend for local-first.

D) Leaderless (Dynamo-style, e.g., Cassandra/ScyllaDB) with low w and r
   (w + r ≤ n acceptable) for availability and latency; request hedging
   hides slow nodes and gray failures; no failover. Risk: stale or lost
   data and hard-to-measure staleness. Mitigate with hinted handoff,
   anti-entropy, monitoring hints, and higher quorums for any data that
   needs freshness.

Principle: every replication model trades consistency against
availability, latency and resilience to faults. Single-leader is simple
and strongly consistent; multi-leader and leaderless are more robust to
faulty nodes, network interruptions and latency spikes, at the cost of
conflict resolution and weaker guarantees. Pick based on the data's
constraints and how the app must behave when replication lags or nodes
fail.

GRADING_RUBRIC:
- A: must choose a single leader / strongly consistent system because of
  the constraint, and address failover risks
- B: must choose read scaling with explicit read-after-write handling
- C: must choose sync engine / multi-leader with CRDT-style merging
- D: must choose leaderless with relaxed quorums and justify with
  resilience to slow nodes
- Must articulate the consistency vs robustness trade-off as the
  unifying principle
- Penalty: picking the same model for all four without justification
```

---

## 🏆 Chapter 6 Complete!

If you've worked through all 10 modules, you now understand:

- ✅ Why replicate, and why replicas don't replace backups
- ✅ Single-leader replication and synchronous vs asynchronous followers
- ✅ Setting up followers, catch-up recovery and the traps of failover
- ✅ Statement-based, WAL shipping and logical replication logs
- ✅ Read-after-write, monotonic reads and consistent prefix reads
- ✅ Multi-leader replication across regions and its topologies
- ✅ Sync engines, offline-first and local-first software
- ✅ Conflict avoidance, LWW, siblings, CRDTs and OT
- ✅ Leaderless replication, quorums and their limits
- ✅ The happens-before relation and version vectors

**The meta-lesson of Chapter 6:** Keeping a copy of the same data on several machines sounds simple, but replication turns out to be remarkably tricky. Single-leader replication is popular because it's easy to understand and offers strong consistency; multi-leader and leaderless replication are more robust to faulty nodes, network interruptions and latency spikes, at the cost of conflict resolution and weaker consistency guarantees. Whatever you choose, plan for what happens when replication lag grows and nodes fail.

---

## 📝 Self-Reflection

Before moving to Chapter 7, ask yourself:

1. Is the replication in my current system synchronous or asynchronous, and what would be lost if the leader died right now?
2. Where does my application read from replicas, and which lag anomaly would users notice first?
3. Does any part of my system silently resolve conflicts with last write wins?
4. If I had to quantify "eventual" for my database, what metric would I use?

---

→ Return to [Chapter Overview](./00-chapter-overview.md)
