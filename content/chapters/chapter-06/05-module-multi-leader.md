---
book_pages: "215-220"
pdf_pages: "239-244"
---

# Module 5: Multi-Leader Replication Across Regions

## 🎯 Learning Objective
Understand multi-leader (active/active) replication, compare it with single-leader replication in a multi-region deployment, and see the pitfalls of replication topologies, including writes arriving in the wrong order.

---

## 🎭 Situation: Going Global

A project-management SaaS has customers in Europe, the US and Singapore. The single MySQL leader is in Ireland. Users in Singapore see **~250 ms** extra on every save because each write crosses the globe. Last quarter, a **40-minute** problem on the transatlantic link meant US users couldn't save anything.

An architect proposes a leader in each region (Ireland, Virginia, Singapore), each replicating asynchronously to the others. The billing team is worried: each workspace has a **seat limit** and usernames must be **globally unique**.

The CTO asks:

> *"Will three leaders make us faster and more resilient? What do we lose? And what's the best way to wire three leaders together?"*

---

## 🤔 YOUR TURN — One Leader or Three?

```
QUESTION_1:
1. Why does the book say synchronous multi-leader replication is
   essentially equivalent to single-leader replication?
2. Compare single-leader and multi-leader configurations across regions
   on: performance, tolerance of regional outages, tolerance of network
   problems, and consistency.
3. Can a multi-leader setup enforce the seat limit and the globally
   unique usernames? Why or why not?
4. Why is multi-leader replication often called "dangerous territory"
   even in databases that support it?
```

```
CORRECT_ANSWER_1:
1. If writes to leader A are synchronously replicated to B and the
   network between them breaks, you can't write to A until it's
   restored. That behaves just like making B the single leader with A
   forwarding writes to it. So the interesting case is asynchronous
   multi-leader, where any leader keeps accepting writes even when cut
   off from the others.

2. Performance: single-leader sends every write over the internet to the
   leader's region (Singapore's 250 ms); multi-leader processes writes
   locally and replicates asynchronously, hiding inter-region delay.
   Regional outages: single-leader needs a failover to promote a
   follower in another region; with multi-leader each region keeps
   operating and replication catches up when the offline region returns.
   Network problems: single-leader is very sensitive to the inter-region
   link (clients wait for the remote leader); multi-leader with async
   replication keeps processing writes during interruptions.
   Consistency: single-leader can provide strong guarantees such as
   serializable transactions; multi-leader's consistency is much weaker.
   That is its biggest downside.

3. No. Two leaders can each accept writes that are individually fine
   (adding a seat, registering a username) but violate the constraint
   when combined with a write on another leader. This is a fundamental
   limitation of distributed systems; if you need such constraints, use
   a single leader (at least for that data).

4. It's often retrofitted onto databases, so there are subtle
   configuration pitfalls and surprising interactions with other
   features: auto-incrementing keys, triggers and integrity constraints
   can be problematic.

GRADING_RUBRIC:
- Must explain the sync multi-leader ≈ single-leader argument
- Must compare all four dimensions correctly
- Must say constraints like uniqueness or limits can't be guaranteed,
  with the reason
- Must mention retrofitted feature: auto-increment, triggers,
  constraints
- Bonus: suggesting single-leader for billing data and multi-leader for
  the rest
```

---

## 📖 The Reveal: Leaders Everywhere

In a **multi-leader** configuration (also *active/active* or *bidirectional* replication), more than one node accepts writes, and each leader also acts as a follower to the others. Within each region, normal leader–follower replication is used; between regions, each region's leader replicates its changes to the other leaders.

| | Single-leader across regions | Multi-leader across regions |
|---|---|---|
| **Performance** | Every write crosses the internet to the leader's region | Writes processed locally; inter-region delay hidden |
| **Regional outage** | Failover promotes a follower in another region | Each region keeps operating; catch-up afterwards |
| **Network problems** | Very sensitive to the inter-region link | Leaders keep writing independently |
| **Consistency** | Strong guarantees possible (e.g., serializable transactions) | **Much weaker**; can't enforce uniqueness or "balance ≥ 0" |

It rarely makes sense **within a single region**: the benefits rarely outweigh the added complexity. Supported by MySQL, Oracle, SQL Server and YugabyteDB; sometimes as an add-on (Redis Enterprise, EDB Postgres Distributed, pglogical).

---

## 🔑 Critical Concept: Constraints Need a Single Point of Decision

A uniqueness check, a non-negative balance or a seat limit needs **one place** that sees all competing writes. Two leaders that each accept a write *locally and asynchronously* can't know about each other's writes in time. The book calls this *"simply a fundamental limitation of distributed systems."* If you need such constraints, you're better off with a single-leader system. Multi-leader systems can still offer useful consistency properties for apps without such constraints (Module 7).

---

## 🤔 YOUR TURN — Wiring the Leaders

```
QUESTION_2:
With three or more leaders you need a replication topology.

1. Describe the circular, star and all-to-all topologies.
2. In circular and star topologies, writes pass through several nodes.
   How are infinite replication loops prevented?
3. What's the main weakness of circular and star topologies?
4. All-to-all avoids that, but has its own problem. Client A inserts a
   task on leader 1; client B then updates that task on leader 3. What
   can leader 2 see, and why doesn't attaching a timestamp to each write
   fix it?
```

```
CORRECT_ANSWER_2:
1. Circular: each node receives writes from one node and forwards them
   (plus its own) to one other node. Star: one designated root node
   forwards writes to all the others (generalizes to a tree). All-to-all:
   every leader sends its writes to every other leader.

2. Each node has a unique identifier, and each write in the replication
   log is tagged with the identifiers of all nodes it has passed
   through. A node that receives a change tagged with its own ID ignores
   it, since it has already processed it.

3. If just one node fails, it can interrupt the flow of replication
   messages between the other nodes until it's fixed. Reconfiguring the
   topology around the failed node is usually manual.

4. Some links are faster than others, so messages can overtake each
   other: leader 2 may receive the update before the insert, i.e., an
   update to a row that doesn't exist yet. It's a causality problem like
   consistent prefix reads. Timestamps aren't enough because clocks
   can't be trusted to be in sync well enough to order the events.
   Version vectors can order them correctly, but many multi-leader
   systems don't use good ordering techniques.

GRADING_RUBRIC:
- Must describe all three topologies
- Must explain node IDs tagged on writes to prevent loops
- Must identify the single point of failure in circular/star
- Must explain overtaking messages in all-to-all and why clock
  timestamps don't fix it
- Bonus: naming version vectors, and the advice to test the database's
  real guarantees
```

---

## 📖 The Reveal: Topologies and Their Problems

```
 (a) circular            (b) star                  (c) all-to-all

   L1 ──► L2               L2   L3                  L1 ◄──► L2
   ▲       │                 ╲ ╱                     ▲ ╲   ╱ ▲
   │       ▼                 root                    │  ╳    │
   L4 ◄── L3                 ╱ ╲                     ▼ ╱   ╲ ▼
                           L4   L5                  L4 ◄──► L3
```

| Topology | Strength | Weakness |
|---|---|---|
| Circular / star (tree) | Fewer links | One failed node can block replication for others; manual reconfiguration |
| All-to-all | Multiple paths, no single point of failure | Messages can **overtake** each other and arrive out of causal order |

> 💬 A star topology is unrelated to a *star schema* (Chapter 3), which describes a data model.

Loops are prevented by tagging each write with the IDs of the nodes it has passed through. Ordering requires **version vectors** (Module 9), not wall-clock timestamps. The book's advice: if you use multi-leader replication, be aware of these issues, read the documentation carefully and **test** that your database really provides the guarantees you believe it has.

---

## 🧪 Checkpoint Quiz

### Q1: When Does It Make Sense?
```
QUESTION:
A team wants multi-leader replication between two servers in the same
datacenter "for extra availability". What does the book say, and what
would you recommend instead?
```
```
CORRECT_ANSWER:
It rarely makes sense within a single region: the benefits rarely
outweigh the added complexity (conflicts, weaker consistency, pitfalls
with auto-increment, triggers, constraints). Within one region,
single-leader replication with followers in different availability zones
and failover gives availability without write conflicts.

GRADING_RUBRIC:
- Must say it rarely makes sense within one region
- Must recommend single-leader with followers (possibly multi-zone)
```

### Q2: Loop Prevention
```
QUESTION:
In a circular topology L1 → L2 → L3 → L1, a write originates at L1. Walk
through how it propagates and how L1 knows to stop it.
```
```
CORRECT_ANSWER:
L1 applies the write and tags it with [L1], sends it to L2. L2 applies
it, adds its ID ([L1, L2]) and forwards it to L3. L3 applies it, tags
[L1, L2, L3] and forwards it to L1. L1 sees its own ID in the tag list
and ignores the change, because it has already processed it.

GRADING_RUBRIC:
- Must show the tag list growing at each hop
- Must say L1 ignores the change because its own ID is present
```

### Q3: Pick a Topology
```
QUESTION:
You're choosing between a star and an all-to-all topology for five
regional leaders. Give one argument for each.
```
```
CORRECT_ANSWER:
Star: fewer links to operate, and the root forwards every write, but the
root (or any intermediate node) is a single point of failure for
replication. All-to-all: better fault tolerance because messages can
travel along different paths, but writes can arrive out of order at some
leaders, so the system needs a proper ordering mechanism such as version
vectors.

GRADING_RUBRIC:
- Star: simplicity vs single point of failure
- All-to-all: fault tolerance vs out-of-order arrival
```

---

## 💡 Key Takeaway

> **Multi-leader replication lets each region write locally and survive outages and network problems, at the price of much weaker consistency (no global uniqueness or limits), write conflicts and topology pitfalls such as out-of-order delivery, so it's worth it across regions but rarely within one.**

---

## 🔗 What's Next

Take multi-leader replication to the extreme: every phone, laptop and browser tab becomes a "region" with a very unreliable network. That's how offline and collaborative apps work.

→ [Module 6: Sync Engines & Local-First Software](./06-module-sync-engines.md)
