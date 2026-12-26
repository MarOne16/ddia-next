---
book_pages: "209-215"
pdf_pages: "233-239"
---

# Module 4: Problems with Replication Lag

## 🎯 Learning Objective
Understand eventual consistency in read-scaling architectures, recognize the three anomalies replication lag causes (reading your own writes, monotonic reads, consistent prefix reads) and know the techniques that prevent each one.

---

## 🎭 Situation: The Vanishing Comments

A Q&A forum serves **50,000 reads per second** but only **300 writes per second**. To handle the load, it has one PostgreSQL leader and **12 asynchronous read replicas** behind a load balancer that picks a replica at random for every request. Replication lag is usually 100 ms, but during the evening peak it climbs to **20–40 seconds**.

Three bug reports arrive the same week:

1. *"I posted an answer, the page reloaded, and my answer was gone. I posted it again. Now there are two."*
2. *"I saw a new comment from a moderator, refreshed, and it disappeared. Refreshed again and it was back."*
3. *"In a thread, I saw the reply 'Yes, use an index!' appear before the question it was answering."* (Questions and answers live on different shards.)

The product manager says:

> *"The database is supposed to be consistent. Is it broken? Do we need to throw out the replicas?"*

---

## 🤔 YOUR TURN — Name the Anomalies

```
QUESTION_1:
1. Why does read scaling (many followers) only realistically work with
   asynchronous replication?
2. Is the database broken? Explain the term eventual consistency and
   what "eventually" means.
3. For each of the three bug reports, name the guarantee that was
   violated and explain the mechanism that caused it.
```

```
CORRECT_ANSWER_1:
1. With synchronous replication to all followers, a single node failure
   or network outage would make the whole system unavailable for writes,
   and the more nodes you have, the likelier one is down. So adding many
   followers only works if they're asynchronous.

2. Not broken. With asynchronous followers, a follower that has fallen
   behind returns outdated data. This inconsistency is temporary: if
   writes stop, followers eventually catch up. That's eventual
   consistency. "Eventually" is deliberately vague: there's no limit to
   how far a replica can fall behind; lag is normally a fraction of a
   second but can grow to seconds or minutes near capacity or during
   network problems.

3. (1) Read-after-write (read-your-writes) consistency: the user wrote
   to the leader, then the reload was served by a follower that hadn't
   received the write yet, so their own answer looked lost.
   (2) Monotonic reads: successive requests hit different replicas,
   first one with little lag (comment visible), then one with more lag
   (comment gone), so time appeared to go backward.
   (3) Consistent prefix reads: the question and the reply were on
   different shards replicated with different lag, so the observer saw
   the reply before the question, violating causality.

GRADING_RUBRIC:
- Must explain why synchronous replication to many followers fails
- Must define eventual consistency and note "eventually" has no bound
- Must correctly map 1 → read-your-writes, 2 → monotonic reads,
  3 → consistent prefix reads, each with its mechanism
- Common misconception: thinking eventual consistency is a NoSQL-only
  property (async relational followers behave the same)
```

---

## 📖 The Reveal: Three Anomalies of Replication Lag

In a **read-scaling architecture** you add followers to serve more reads. It works for read-heavy workloads, but only with **asynchronous** replication, and asynchronous followers can serve **stale** data. Run the same query on the leader and on a follower at the same moment and you may get different answers. Wait long enough without writes and they converge: **eventual consistency**.

> 💬 The term was coined by Douglas Terry et al. and popularized by Werner Vogels, and it became a NoSQL battle cry. But asynchronously replicated relational databases have exactly the same characteristics.

| Anomaly | What the user sees | Guarantee that prevents it |
|---|---|---|
| Write, then read from a stale replica | *"My post vanished!"* | **Read-after-write** (read-your-writes) consistency |
| Read a fresh replica, then a staler one | Data appears, then disappears | **Monotonic reads** |
| Causally related writes replicated at different speeds | The answer before the question | **Consistent prefix reads** |

```
Monotonic reads violation (Figure 6-4 in the book):

user 2345 ── read ──► follower 1 (lag 0.1 s) ──► "1234's comment"   ✓
user 2345 ── read ──► follower 2 (lag 30 s)  ──► (nothing)          ✗ time went backward
```

---

## 🔑 Critical Concept: Each Guarantee Is About One Thing

- **Read-after-write**: a user always sees the updates **they themselves** submitted. It promises nothing about other users' updates.
- **Monotonic reads**: you may see old data, but once you've seen newer data **you won't see older data** later. Weaker than strong consistency, stronger than eventual consistency.
- **Consistent prefix reads**: if writes happen in a certain order, **anyone reading them sees them in that order**. It's mainly a problem in sharded databases, where shards operate independently with no global ordering of writes.

---

## 🤔 YOUR TURN — Fix Them

```
QUESTION_2:
Propose concrete fixes for the forum.

1. Give at least three techniques from the book for read-after-write
   consistency. For each, say when it works well and its cost.
2. A user posts from their laptop and then checks on their phone. What
   extra problems does cross-device read-after-write create?
3. How would you guarantee monotonic reads? What happens when a
   replica fails?
4. How could you prevent the answer-before-question anomaly?
```

```
CORRECT_ANSWER_2:
1. (a) Read anything the user may have modified from the leader (or a
   synchronous follower), and everything else from followers; e.g.,
   always read your own profile from the leader. Works when you can tell
   without querying what the user might have modified; if most things
   are editable by the user, most reads go to the leader and read
   scaling is lost.
   (b) Use other criteria: for one minute after the user's last update,
   read from the leader; or stop routing queries to any follower more
   than a minute behind.
   (c) The client remembers the timestamp of its latest write (a logical
   timestamp such as a log sequence number, or a system clock, in which
   case clock synchronization matters); the replica serving the read
   must be up to date to at least that timestamp, otherwise another
   replica handles it or the query waits.
   (d) If replicas span regions, requests that need the leader must be
   routed to the leader's region.

2. The other device doesn't know the timestamp of the user's last write,
   so that metadata must be centralized. And the devices may be routed to
   different regions (home broadband vs cellular), so if reads must go to
   the leader, you may need to route all of a user's devices to the same
   region first.

3. Make each user always read from the same replica, e.g., choose the
   replica by hashing the user ID instead of at random (different users
   can use different replicas). If that replica fails, the user's
   queries must be rerouted to another replica.

4. Ensure causally related writes go to the same shard (e.g., store a
   thread's question and answers together), since a database that
   applies writes in one order always shows a consistent prefix. That
   isn't always efficient; alternatively, use algorithms that track
   causal dependencies explicitly.

GRADING_RUBRIC:
- Must give at least three read-after-write techniques with their costs,
  including the last-write timestamp approach
- Must mention centralized metadata and region routing for cross-device
- Must propose per-user replica affinity (hash of user ID) and mention
  rerouting on failure
- Must propose keeping causally related writes on one shard or tracking
  causal dependencies
- Bonus: noting that system-clock timestamps depend on clock
  synchronization
```

---

## 📖 The Reveal: Solutions for Replication Lag

**Read-after-write techniques**

| Technique | Good for | Cost |
|---|---|---|
| Read user-editable data from the leader (e.g., your own profile) | Data only its owner can edit | Breaks down if almost everything is editable |
| Read from the leader for 1 minute after the user's last update; avoid followers more than 1 minute behind | Mixed workloads | Requires tracking last-update time and lag |
| Client sends its last write timestamp (e.g., an LSN); replica must have caught up to it, or another replica serves the read, or the read waits | Precise and general | Wall-clock timestamps need clock sync (Chapter 9) |
| Route leader reads to the leader's region | Multi-region deployments | Extra routing logic and latency |

**Cross-device** read-after-write adds two complications: last-write metadata must be **centralized**, and a user's devices may reach **different regions**.

**Monotonic reads:** pin each user to one replica (e.g., a hash of the user ID), with rerouting when that replica fails.

**Consistent prefix reads:** put causally related writes on the same shard, or track causal dependencies explicitly (see the happens-before relation in Module 9).

### Regions and Availability Zones

A **region** is one or more datacenters in a single geographic location. Each datacenter is an **availability zone** with its own power and cooling. Zones in a region are connected by high-speed links, so systems can span zones almost as if they were one. Multi-zone deployments survive a **zonal** outage but not a **regional** one. Surviving that requires multiple regions, which brings higher latency, lower throughput and higher networking bills.

### The Honest Option

The book's advice: think about how your application behaves if lag grows to **minutes or hours**. If that's a bad experience, design for a stronger guarantee. *"Pretending that replication is synchronous when in fact it is asynchronous is a recipe for problems down the line."* Handling it in application code is complex and easy to get wrong. The simplest model is a database with strong consistency (linearizability, Chapter 10) and ACID transactions (Chapter 8). The early-2010s NoSQL view held that such features couldn't scale; since then **NewSQL** databases have offered strong consistency and transactions with distributed fault tolerance. Weaker models still have a place: they resist network interruptions better and have lower overheads, which is what the rest of this chapter explores.

---

## 🧪 Checkpoint Quiz

### Q1: Which Guarantee?
```
QUESTION:
Name the guarantee each situation needs:
a) After changing my shipping address, I must see the new address on
   the next page.
b) A live sports score must never go from 2–1 back to 1–1 on my screen
   while I keep refreshing.
c) In a chat, a reply must never be shown before the message it replies
   to.
```
```
CORRECT_ANSWER:
a) Read-after-write (read-your-writes) consistency.
b) Monotonic reads (never see older data after newer data).
c) Consistent prefix reads (writes seen in the order they happened,
   respecting causality).

GRADING_RUBRIC:
- a read-after-write, b monotonic reads, c consistent prefix
```

### Q2: The Cost of "Read From the Leader"
```
QUESTION:
A team implements read-after-write by sending every read of any
user-editable content to the leader. Most of their app's content is
user-editable. What's the problem, and what alternative would you
suggest?
```
```
CORRECT_ANSWER:
Most reads go to the leader, which negates the benefit of read scaling
and makes the leader a bottleneck. Alternatives: read from the leader
only for a short window (e.g., one minute) after the user's last update,
or have the client remember the timestamp/LSN of its last write and
route reads to any replica that has caught up to it (or wait).

GRADING_RUBRIC:
- Must say read scaling is lost / leader overloaded
- Must propose a time-window or last-write-timestamp approach
```

### Q3: Monotonic Isn't Strong
```
QUESTION:
A user is pinned to one replica that is 10 seconds behind. Does this
satisfy monotonic reads? Does it satisfy read-after-write? Explain.
```
```
CORRECT_ANSWER:
Monotonic reads: yes. Reading from a single replica means the user never
sees older data after newer data, even though the data is 10 seconds
stale. Read-after-write: no. If the user writes something (to the
leader), their next read from the lagging replica may not show it for up
to 10 seconds.

GRADING_RUBRIC:
- Monotonic yes, with reason
- Read-after-write no, with reason
- Key insight: monotonic reads allow stale data; they only forbid going
  backward
```

---

## 💡 Key Takeaway

> **Asynchronous followers are eventually consistent with no bound on lag, so you must decide which guarantees users need (read-after-write, monotonic reads, consistent prefix reads) and engineer them explicitly instead of pretending replication is synchronous.**

---

## 🔗 What's Next

Single-leader replication has one big weakness: if you can't reach the leader, you can't write. What if several nodes could accept writes?

→ [Module 5: Multi-Leader Replication Across Regions](./05-module-multi-leader.md)
