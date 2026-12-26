---
book_pages: "222-229"
pdf_pages: "246-253"
---

# Module 7: Dealing with Conflicting Writes

## 🎯 Learning Objective
Learn what makes two writes concurrent, and compare the ways to deal with conflicts: avoiding them, last write wins, manual resolution with siblings, and automatic resolution with CRDTs and operational transformation. Then see which conflicts no merge algorithm can fix.

---

## 🎭 Situation: The Shared Shopping List

A grocery app lets families share a shopping list across phones, with offline support. Under the hood, each phone is a leader that syncs later. The first version resolves conflicts with **last write wins** using each phone's clock.

Complaints pile up:

- *"My wife renamed the list 'Weekend BBQ' and I renamed it 'Saturday party' on the train. Hers disappeared without a trace."*
- *"I removed the milk, my son removed the eggs, both offline. After syncing, both items were back!"* (This happened after the team switched to merging by taking the union of both versions.)
- *"My phone's clock was 10 minutes fast, and nobody else's changes ever seemed to stick on my edits."*

The CTO wants to fix conflicts once and for all:

> *"What are our options, what does each cost us, and which should we use for list titles, list items and the 'number of times bought' counter?"*

---

## 🤔 YOUR TURN — Diagnose the Conflicts

```
QUESTION_1:
1. What does it mean for two writes to be concurrent? Must they happen
   at the same time?
2. What does last write wins (LWW) really do with concurrent writes?
   When is it acceptable?
3. Why did the user with a fast clock see their colleagues' later edits
   ignored? How does the book suggest fixing this?
4. Why did deleted items reappear after the union-based merge? Which
   famous system had this bug?
5. Could the team simply avoid conflicts? Explain conflict avoidance
   and why it won't work for this app.
```

```
CORRECT_ANSWER_1:
1. Two writes are concurrent if neither was "aware" of the other when it
   was made. Literal timing doesn't matter: offline writes can be hours
   apart and still be concurrent. What matters is whether one write
   happened in a state where the other had already taken effect.

2. LWW attaches a timestamp to each write and keeps the one with the
   greatest timestamp (breaking ties by comparing values). With
   concurrent writes, "most recent" is undefined, so the timestamp order
   is essentially random: one write is randomly chosen to win and the
   others are silently discarded, even though they were successfully
   processed. Replicas converge, at the cost of data loss. It's
   acceptable when conflicts can't occur (e.g., only inserting records
   with unique keys and never updating them) or when lost updates don't
   matter.

3. With real-time clocks, a node whose clock is ahead writes high
   timestamps; a later write from another node may have a lower
   timestamp and be ignored even though it clearly happened later.
   Fix: use a logical clock instead of wall-clock time.

4. Taking the set union keeps every item present in any sibling. One
   sibling removed milk but the other still had it, and vice versa for
   eggs, so both reappeared. Amazon's shopping cart had this anomaly.
   A correct merge must track deletions too.

5. Conflict avoidance routes all writes for a record through the same
   leader (e.g., each user's data in their "home" region), making it
   effectively single-leader per record. It's not possible for sync
   engine clients updated offline, which is exactly this app: two
   family members edit the same list on their own phones. (It also
   breaks down whenever the designated leader changes.)

GRADING_RUBRIC:
- Must define concurrency as mutual unawareness, not simultaneity
- Must say LWW randomly discards concurrent writes (data loss) and give
  when it's acceptable
- Must explain the clock skew problem and logical clocks
- Must explain the union anomaly and name Amazon's shopping cart
- Must explain conflict avoidance and why offline clients can't use it
```

---

## 📖 The Reveal: Four Ways to Handle Conflicts

The biggest problem with multi-leader replication, in geo-distributed databases and on devices alike, is that **concurrent writes on different leaders can conflict**. Single-leader databases don't have this problem.

```
user 1:  title A ──► B   (leader 1)  ─┐
                                      ├── async replication ──► CONFLICT: B or C?
user 2:  title A ──► C   (leader 2)  ─┘
```

| Strategy | How it works | Cost |
|---|---|---|
| **Conflict avoidance** | All writes for a record go through one leader (a user's "home" region); or two leaders generate odd/even IDs | Impossible for offline clients; breaks down when the designated leader changes |
| **Last write wins (LWW)** | Keep the write with the greatest timestamp | **Silent data loss**; with wall-clock timestamps, sensitive to clock skew (use logical clocks) |
| **Manual resolution (siblings)** | Store all concurrent values; return them on read; app or user merges and writes back (e.g., CouchDB) | API becomes a set of values; UI work; careless merges surprise users |
| **Automatic resolution** | An algorithm merges concurrent writes into one state | Some constraints can't be preserved by any merge |

**Problems with siblings** (manual resolution):
- The API changes: a string title becomes a set of strings that usually holds one element.
- Asking users to merge is a lot of work for both the developer (conflict UI) and the user (confused about what is being asked).
- Automatic sibling merges can surprise users, as with **Amazon's shopping cart**: a union merge made **removed items reappear**.
- Several nodes may resolve the same conflict concurrently and inconsistently (B/C vs C/B), creating new conflicts like B/C/C/B.

---

## 🔑 Critical Concept: Strong Eventual Consistency

**Automatic conflict resolution** ensures all replicas **converge**: any replicas that have processed the same set of writes have the same state, **regardless of the order** in which the writes arrived. Eventual consistency plus this convergence guarantee is called **strong eventual consistency**.

LWW is the simplest such algorithm, but it loses data. Better algorithms aim to **preserve the intended effect of every update**:

| Data type | Merge approach |
|---|---|
| **Text** | Track inserted/deleted characters; keep all insertions and deletions; order concurrent inserts at the same spot deterministically |
| **Collections** (to-do list, cart) | Track insertions **and deletions**, so the cart merges to {Soap}, not back to {Book, DVD, Soap} |
| **Counters** (likes) | Count increments and decrements per sibling; no double-counting or dropped updates |
| **Key-value maps** | Merge each key with an appropriate algorithm; different keys are independent |

---

## 🤔 YOUR TURN — CRDTs, OT and Their Limits

```
QUESTION_2:
1. Two replicas start with the text "ice". Replica A prepends "n"
   (→ "nice"); replica B appends "!" (→ "ice!"). Explain how
   operational transformation (OT) and a CRDT each reach "nice!".
2. Where are OT and CRDTs used, according to the book?
3. A meeting-room booking system inserts a new record per booking. Two
   users, on different leaders, book room 4 for 10:00 at nearly the same
   time; each checked availability first. Why is this a conflict even
   though no field was updated twice, and can a CRDT fix it?
4. What would you choose for the shopping list's title, its items and
   its "times bought" counter?
```

```
CORRECT_ANSWER_2:
1. OT records indexes: insert "n" at 0, insert "!" at 3. When replica A
   (now "nice") receives "insert ! at 3", applying it as is would give
   "nic!e", so the operation is transformed to index 4 to account for
   the concurrent insertion at an earlier index. CRDT: each character
   gets a unique, immutable ID (e.g., i=1A, c=2A, e=3A); the insertion
   of "!" (ID 4B) is expressed as "after 3A", and "n" as "after nil"
   (start of string). Positions are defined by IDs, not indexes, so
   replicas converge without any transformation; concurrent insertions
   at the same position are ordered by their IDs.

2. OT is most often used for real-time collaborative text editing, as in
   Google Docs. CRDTs are found in distributed databases such as Redis
   Enterprise, Riak and Azure Cosmos DB. JSON sync engines use CRDTs
   (Automerge, Yjs) or OT (ShareDB). It's possible to combine the
   advantages of both in one algorithm.

3. Each insert is fine on its own, but together they violate the rule
   that a room can't have overlapping bookings. Both users saw the room
   as free before inserting. This is a subtle conflict that a merge
   algorithm can't fix by merging values: like the "no more than five
   items" limit, the only option after the fact is to drop or reject one
   booking. There's no quick ready-made answer; the book returns to it
   in Chapters 8 and 13.

4. Title: a register where losing one concurrent rename may be
   acceptable (LWW with a logical clock), or keep siblings and let the
   user choose. Items: a CRDT list/set that tracks insertions and
   deletions, so removed items stay removed. Counter: a CRDT counter
   that sums increments per replica without double-counting.

GRADING_RUBRIC:
- Must explain OT index transformation (3 → 4) and CRDT unique IDs with
  "insert after" references
- Must name Google Docs for OT and at least one database or sync engine
  for CRDTs
- Must identify the booking case as a constraint-violating conflict
  that merging can't fix
- Must pick sensible per-type strategies (set with tombstones/deletion
  tracking for items, CRDT counter)
- Bonus: mentioning that OT and CRDTs can be combined
```

---

## 📖 The Reveal: OT vs CRDT, and Conflicts You Can't Merge

```
start: "ice"         A: insert "n" at 0  → "nice"     B: insert "!" at 3 → "ice!"

OT:    A receives "insert ! at 3" ──transform──► "insert ! at 4" ──► "nice!"

CRDT:  chars have IDs: i=1A c=2A e=3A
       B's op: insert "!"(4B) after 3A      A's op: insert "n"(new ID) after nil
       apply in any order ──────────────────────────────────────► "nice!"
```

| | Operational transformation (OT) | CRDTs |
|---|---|---|
| Positions | Indexes, **transformed** against concurrent operations | **Unique immutable IDs**, no transformation |
| Typical use | Real-time text editing (Google Docs) | Databases (Redis Enterprise, Riak, Azure Cosmos DB) |
| JSON sync engines | ShareDB | Automerge, Yjs |

Both handle text, lists, maps and counters. They have different performance and functionality trade-offs, and the two approaches can be combined.

**Limits of conflict resolution.** Some conflicts are obvious (two different values for the same field). Others are subtle: two bookings for the same room at the same time, each inserted as a new record after an availability check. No merge can preserve a constraint like "no overlapping bookings" or "at most five items"; you can only drop something. Still, automatic resolution suffices for many useful apps. If you're building a collaborative offline-first or local-first app, conflict resolution is **inevitable**, and automating it is often the best approach.

---

## 🧪 Checkpoint Quiz

### Q1: Concurrent or Not?
```
QUESTION:
Are these writes concurrent?
a) Alice edits a document offline on Monday; Bob edits the same
   paragraph online on Tuesday; Alice syncs on Wednesday.
b) Bob reads Alice's synced edit and then changes it.
```
```
CORRECT_ANSWER:
a) Concurrent: neither edit was made with knowledge of the other, even
   though they were a day apart.
b) Not concurrent: Bob's write builds on Alice's (it happened in a state
   where her write had taken effect), so Alice's write happened before
   Bob's.

GRADING_RUBRIC:
- a concurrent, b not concurrent
- Must justify with awareness, not timing
```

### Q2: When LWW Is Fine
```
QUESTION:
Give one example from the book's reasoning where LWW causes no problems
and one where it causes silent data loss.
```
```
CORRECT_ANSWER:
Fine: records are only inserted with unique keys (e.g., unique IDs)
and never updated, so there are never concurrent writes to the same key.
Data loss: two leaders concurrently update the same record (e.g., a wiki
page title set to B and C); one write is chosen essentially at random and
the other is silently discarded even though it succeeded.

GRADING_RUBRIC:
- Insert-only with unique keys = fine
- Concurrent updates to the same key = silent loss
```

### Q3: Odd and Even
```
QUESTION:
Two leaders each generate auto-increment IDs. How can you configure them
to avoid ID conflicts, and which strategy does this illustrate?
```
```
CORRECT_ANSWER:
Have one leader generate only odd numbers and the other only even
numbers, so they can never concurrently assign the same ID. This is
conflict avoidance: preventing conflicts instead of resolving them.

GRADING_RUBRIC:
- Odd/even (or disjoint ranges)
- Names conflict avoidance
```

---

## 💡 Key Takeaway

> **Concurrent writes (neither aware of the other) conflict in any multi-leader system; avoiding them works only with a fixed leader per record, LWW converges by silently losing data, siblings push the work to users, and CRDTs or OT merge automatically while preserving intent, but no merge can enforce constraints like unique bookings.**

---

## 🔗 What's Next

So far every write went to a leader. Some databases abandon leaders altogether and let clients write to several replicas at once.

→ [Module 8: Leaderless Replication & Quorums](./08-module-leaderless-quorums.md)
