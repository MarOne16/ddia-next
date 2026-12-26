---
book_pages: "197-201"
pdf_pages: "221-225"
---

# Module 1: Leaders, Followers & Synchronous vs Asynchronous Replication

## 🎯 Learning Objective
Understand why we replicate, why replication doesn't replace backups, how single-leader replication works, and the durability and availability trade-off between synchronous and asynchronous followers.

---

## 🎭 Situation: The Profile Photo Platform

You run the database for a social app with **8 million users**. Today everything sits on one PostgreSQL server in Frankfurt. Last month a disk controller failed, and the app was down for **3 hours** while the server was restored from last night's backup. **14 hours of writes** were lost.

The CTO wants replicas: one in another Frankfurt availability zone and one in Virginia for American users. Two proposals are on the table:

- **Alice:** *"Make both replicas synchronous. Every write must be on all three machines before we say OK. We never lose data again."*
- **Bob:** *"Make both asynchronous. Writes stay fast, and since we'll have replicas we can drop the nightly backups."*

The CTO asks:

> *"Who's right? I want no lost data, no downtime and fast writes. Pick a configuration and tell me what I'm giving up."*

---

## 🤔 YOUR TURN — Pick a Configuration

```
QUESTION_1:
1. Give the three reasons the book lists for replicating data. Which of
   them apply to this app?
2. Bob wants to drop backups because "we have replicas". Is he right?
   Explain with an example.
3. What happens to writes under Alice's plan if the Virginia replica
   becomes unreachable for ten minutes?
4. What can happen to recently confirmed writes under Bob's plan if the
   Frankfurt leader dies and can't be recovered?
5. Propose a configuration that balances the two, and say what it
   guarantees.
```

```
CORRECT_ANSWER_1:
1. (a) Keep data geographically close to users (lower latency); (b) keep
   working when some parts fail (availability and durability); (c) scale
   out the machines that serve read queries (read throughput). The
   failed disk is about availability and durability; the Virginia
   replica is about latency for American users; read scaling may help
   too.

2. No. Replication and backups have different purposes. Replicas
   quickly reflect writes, including mistakes: if someone accidentally
   deletes data (e.g., a bad DELETE), the deletion propagates to every
   replica. Backups store old snapshots so you can go back in time.
   They are complementary (backups can seed new followers, archived
   replication logs can be part of a backup).

3. With all followers synchronous, the leader must wait for every
   follower to confirm each write. If one is unreachable, writes cannot
   be processed: the leader blocks all writes until it is back. Any one
   node outage halts writes for the whole system.

4. With fully asynchronous replication, writes that were confirmed to
   the client but not yet replicated are lost if the leader fails
   permanently. A confirmed write is not guaranteed to be durable.

5. Semisynchronous: one follower (e.g., the Frankfurt-zone replica)
   is synchronous and the other (Virginia) is asynchronous. If the
   synchronous follower becomes slow or unavailable, an asynchronous one
   is made synchronous. This guarantees an up-to-date copy on at least
   two nodes (leader + synchronous follower) without letting one slow
   node halt writes. Keep the backups.

GRADING_RUBRIC:
- Must list all three reasons (latency, availability/durability, read
  throughput)
- Must reject dropping backups, with the accidental-deletion example or
  equivalent
- Must state that fully synchronous replication blocks writes when any
  follower is unavailable
- Must state that asynchronous replication can lose confirmed writes on
  leader failure
- Must propose semisynchronous (one sync follower) or a majority quorum
- Bonus: placing the synchronous follower in the nearby zone rather than
  across the Atlantic, because of latency
```

---

## 📖 The Reveal: Why Replicate, and Why Backups Still Matter

The book gives three reasons to replicate:

| Reason | What it buys |
|---|---|
| Keep data **geographically close** to users | Lower access latency |
| Keep working when **parts fail** | Higher availability and durability |
| **Scale out** read queries | Higher read throughput |

This chapter assumes every machine can hold the whole dataset (sharding comes in Chapter 7). The hard part is not copying data once; it's **propagating every change**.

**Backups and replication are complementary, not interchangeable.** Replicas reflect writes from one node on other nodes quickly. That includes your mistakes: an accidental deletion is replicated too. Backups store **old snapshots** so you can go back in time. In practice the two work together: a backup is often the starting point for a new follower, and archived replication logs can be part of a backup.

---

## 🔑 Critical Concept: Single-Leader Replication

Also called *leader-based*, *primary-backup* or *active/passive* replication:

```
              writes
  client ───────────────► LEADER ──► local storage
                             │
               replication log / change stream
                 ┌───────────┴───────────┐
                 ▼                       ▼
            FOLLOWER 1              FOLLOWER 2      ◄── reads OK here
         (applies writes         (applies writes
          in leader order)        in leader order)
```

1. One replica is the **leader** (or *primary*, *source*). All writes go to it, and it writes them to its local storage first.
2. The other replicas are **followers** (*read replicas*, *secondaries*, *hot standbys*). The leader sends every data change to them as a **replication log**, and each follower applies the writes **in the same order** as the leader.
3. Reads can go to the leader or any follower; **only the leader accepts writes**.

It's everywhere: PostgreSQL, MySQL, Oracle Data Guard, SQL Server Always On, MongoDB, DynamoDB, Kafka, DRBD, and consensus algorithms such as Raft (used in CockroachDB, TiDB, etcd and RabbitMQ quorum queues), which add automatic leader election. In a sharded database each shard has its own leader.

---

## 🤔 YOUR TURN — Timing the Acknowledgement

```
QUESTION_2:
A user updates their profile photo. The leader has two followers:
follower 1 is synchronous, follower 2 is asynchronous.

1. At what moment does the leader tell the user "success"?
2. Follower 2 is usually under a second behind. Name three situations in
   which it could fall minutes behind.
3. Why does the book say it's impracticable for all followers to be
   synchronous? What do databases do instead?
4. A colleague says: "Asynchronous replication weakens durability, so no
   serious system uses it." How does the book answer this?
```

```
CORRECT_ANSWER_2:
1. After follower 1 confirms it received the write (and only then is the
   write made visible to other clients). The leader does not wait for
   follower 2: it sends the change and moves on.

2. When the follower is recovering from a failure, when the system is
   operating near maximum capacity, or when there are network problems
   between the nodes. There is no upper bound on how far behind it can
   fall.

3. Any one node outage would halt all writes, because the leader must
   wait for every synchronous follower. In practice, "synchronous" often
   means one synchronous follower and the rest asynchronous
   (semisynchronous), with an asynchronous follower promoted to
   synchronous if the synchronous one fails or slows down. Some systems
   update a majority (e.g., 3 of 5 including the leader) synchronously,
   a quorum.

4. Asynchronous replication is widely used anyway, especially with many
   followers or geographically distributed followers. Its advantage is
   that the leader keeps processing writes even if all its followers
   have fallen behind.

GRADING_RUBRIC:
- Must say the leader waits for the synchronous follower only
- Must give three causes of large lag (recovery, near capacity, network)
- Must explain the one-outage-halts-everything problem and
  semisynchronous replication
- Must correct the colleague: async is widely used, keeps writes going
- Bonus: mentioning majority quorums as another option
```

---

## 📖 The Reveal: Synchronous Versus Asynchronous

```
client      leader          follower 1 (sync)     follower 2 (async)
  │ update ──►│                    │                       │
  │           │── change ─────────►│                       │
  │           │◄──────── ok ───────│                       │
  │◄── ok ────│── change ──────────────────────────────────►  (some time later…)
```

| Mode | Advantage | Disadvantage |
|---|---|---|
| **Synchronous** follower | Guaranteed up-to-date copy; data survives leader failure | If it doesn't respond, the leader **blocks all writes** |
| **Semisynchronous** (one sync, rest async) | Up-to-date data on at least two nodes | Slightly higher write latency |
| **Majority quorum** (e.g., 3 of 5) | Tolerates minority failures | Waits for several nodes (more in Chapter 10) |
| **Fully asynchronous** | Leader never waits; keeps writing even if all followers lag | Confirmed writes **can be lost** if the leader fails permanently |

Normally followers apply changes in under a second, but there is no guarantee. Weakening durability sounds bad, yet fully asynchronous replication is widely used, especially with many followers or followers spread across regions. You'll see its consequences for readers in Module 4.

> 💬 **Terminology:** older documents call this *master–slave* replication. The book recommends avoiding the term, as it is widely considered offensive.

---

## 🧪 Checkpoint Quiz

### Q1: Who Can Accept Writes?
```
QUESTION:
In single-leader replication, which replicas accept writes from clients,
which serve reads, and in what order do followers apply changes? What
changes if the database is sharded?
```
```
CORRECT_ANSWER:
Only the leader accepts writes; reads can be served by the leader or any
follower (followers are read-only from the client's view). Followers
apply writes from the replication log in the same order the leader
processed them. In a sharded database, each shard has exactly one leader,
but different shards may have their leaders on different nodes.

GRADING_RUBRIC:
- Writes only to the leader; reads anywhere
- Followers apply changes in the leader's order
- One leader per shard, leaders spread across nodes
```

### Q2: Durability Check
```
QUESTION:
A leader with two asynchronous followers confirms a write to a client,
then its disk is destroyed 50 ms later. Is the write safe? How would
the answer change with semisynchronous replication?
```
```
CORRECT_ANSWER:
Not necessarily. With fully asynchronous replication, the write may not
have reached either follower yet, so it can be lost even though it was
confirmed. With semisynchronous replication, the leader only confirms
after the synchronous follower has received the write, so the write
exists on at least two nodes and survives the leader's loss.

GRADING_RUBRIC:
- Must say the write may be lost under async
- Must explain that semisync guarantees a second copy before the OK
```

### Q3: Replicas Are Not Backups
```
QUESTION:
An engineer runs `DELETE FROM orders;` without a WHERE clause on the
leader. The database has five replicas. What happens, and what would have
saved the data?
```
```
CORRECT_ANSWER:
The deletion is a write like any other, so it is replicated to all five
followers within seconds; every replica loses the orders. Only a backup
(an old snapshot, possibly combined with archived replication logs for
point-in-time recovery up to just before the DELETE) can restore the data.

GRADING_RUBRIC:
- Must say the delete propagates to all replicas
- Must name backups / snapshots as the remedy
- Bonus: point-in-time recovery from archived logs
```

---

## 💡 Key Takeaway

> **In single-leader replication all writes go through one leader that streams changes to followers; making followers synchronous protects durability but lets one slow node block writes, so most systems use one synchronous follower or none, and still keep backups, because replicas faithfully copy mistakes too.**

---

## 🔗 What's Next

Replicas only help if you can add new ones and survive the loss of old ones, including the leader. That's where things get tricky.

→ [Module 2: New Followers, Node Outages & Failover](./02-module-failover.md)
