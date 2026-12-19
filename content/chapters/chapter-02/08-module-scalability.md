---
book_pages: "49-52"
pdf_pages: "73-76"
---

# Module 8: Scalability

## 🎯 Learning Objective
Describe load precisely, ask the right scalability questions instead of "is it scalable?", compare shared-memory, shared-disk and shared-nothing architectures, and apply the book's principles for scaling without over-engineering.

---

## 🎭 Situation: The Seed-Stage Architecture Debate

You're the second engineer at a B2B scheduling startup. You have **40 paying customers**, about **1,500 daily active users**, and **35 requests per second** at peak. Everything runs on one PostgreSQL instance (8 vCPUs, 32 GB RAM) at about **15% CPU**.

Your co-founder just came back from a conference:

> *"We need to be ready for scale. I want Kubernetes, Cassandra, Kafka between every service, and autoscaling everywhere. If we go viral, I don't want to be the next Friendster."*

The CEO asks you:

> *"Is our current system scalable or not? Just give me a yes or no."*

---

## 🤔 YOUR TURN — Yes or No?

```
QUESTION_1:
1. Why is "is our system scalable, yes or no?" the wrong question?
   Rewrite it as the questions the book suggests asking.
2. Should the startup adopt the co-founder's architecture now? Argue
   using the book's reasoning about early-stage products.
3. What would you measure today so you'd know when to start worrying
   about scale?
```

```
CORRECT_ANSWER_1:
1. Scalability isn't a one-dimensional label; it's meaningless to say
   "X is scalable" or "Y doesn't scale." Better questions:
   - If the system grows in a particular way, what are our options for
     coping with the growth?
   - How can we add computing resources to handle the additional load?
   - Based on current growth projections, when will we hit the limits
     of our current architecture?

2. No. For a new product with few users, the overriding goal is to keep
   the system simple and flexible so you can adapt features as you
   learn what customers need. Worrying about hypothetical future scale
   is counterproductive: at best it's wasted effort and premature
   optimization, at worst it locks you into an inflexible design that's
   harder to evolve. At 35 req/s and 15% CPU, one PostgreSQL instance
   has lots of headroom. A system with 5 services is simpler than one
   with 50.

3. Describe the current load: peak requests per second, read/write
   ratio, data growth per day, number of items per customer
   (e.g., bookings per calendar), plus p50/p99 response times and
   resource utilization. Track the growth trend to project when the
   current architecture will hit its limits. When the product succeeds,
   you'll learn where the bottlenecks are and along which dimensions
   you need to scale.

GRADING_RUBRIC:
- Must reject "scalable yes/no" as meaningless and give at least two of
  the book's three questions
- Must argue against premature scaling with the book's reasoning
  (simplicity/flexibility, wasted effort, lock-in to inflexible design)
- Must propose concrete load metrics and response-time percentiles to
  monitor
- Bonus: noting that you'll only learn the real bottlenecks once load
  actually grows
- Penalty: recommending the distributed stack for 35 req/s
```

---

## 📖 The Reveal: Scalability Is About Specific Growth

**Scalability** is a system's ability to cope with increased load. Kleppmann acknowledges the common advice "You're not Google or Amazon. Stop worrying about scale and just use a relational database," and says whether it applies **depends on the application**.

### Step 1: Understand the load

Usually a throughput measure: requests per second, GB of new data per day, checkouts per hour. Sometimes a **peak**: the number of simultaneously online users. And often other statistics shape the access patterns: **read/write ratio**, **cache hit rate**, **number of items per user** (followers in the case study). Sometimes the average matters, sometimes a few extreme cases dominate.

### Step 2: Ask what happens when it grows

Two ways to look at it:
- Increase the load, keep resources fixed: **how does performance change?**
- Increase the load: **how much must resources grow to keep performance unchanged?**

The goal is usually to stay within the SLA while minimizing cost.

### Linear scalability

If doubling resources lets you handle twice the load at the same performance, you have **linear scalability**, which is good. Occasionally you can do better than linear (economies of scale, better distribution of peak load). Much more often, **cost grows faster than linearly**, for example because a write may involve more work when there's more data, even if the request is the same size.

---

## 🔑 Critical Concept: Three Architectures for Adding Resources

| Architecture | What it is | Strengths | Limits |
|---|---|---|---|
| **Shared-memory** (vertical scaling, scaling up) | One bigger machine: more cores, RAM, disk; threads share RAM | Simple; no distributed systems problems | Cost grows faster than linearly (2× hardware costs much more than 2×), and bottlenecks mean it won't handle 2× load |
| **Shared-disk** | Several machines with their own CPU and RAM, sharing an array of disks over a fast network (NAS/SAN) | Traditional for on-premises data warehouses | Contention and locking overhead limit scalability |
| **Shared-nothing** (horizontal scaling, scaling out) | Many nodes, each with its own CPU, RAM and disks; coordination in software over a normal network | Potential for linear scaling, best price/performance hardware, easy to adjust capacity, fault tolerance across datacenters and regions | Requires explicit **sharding** (Chapter 7) and brings all the complexity of distributed systems (Chapter 9) |

Note that individual CPU cores are no longer getting significantly faster; vertical scaling means *more* cores, not faster ones.

Some **cloud native databases** separate storage and compute: multiple compute nodes share a storage service. It resembles shared-disk but avoids its scalability problems, because the storage service exposes a **specialized API designed for the database** instead of a generic filesystem (NAS) or block device (SAN).

---

## 🤔 YOUR TURN — Same Throughput, Different Systems

```
QUESTION_2:
Two teams both say they need to handle "100 MB/second":
- Team A: an API receiving 100,000 requests per second, each 1 kB
- Team B: a video ingest system receiving 3 uploads per minute, each 2 GB

1. Why would their architectures look very different?
2. The book says you'll probably need to rethink your architecture on
   every order-of-magnitude increase in load. What does that imply for
   how far ahead Team A should plan?
3. State the book's two general principles for scalability.
```

```
CORRECT_ANSWER_2:
1. Same data throughput (100 MB/s), completely different load profiles.
   Team A is dominated by per-request overhead: connection handling,
   request parsing, many small reads/writes, response-time percentiles
   for 100,000 tiny requests. It needs many request handlers and fast
   lookups. Team B is dominated by bulk data transfer: large sequential
   writes, resumable uploads, storage bandwidth and object storage; per
   request overhead is irrelevant. There's no generic, one-size-fits-all
   scalable architecture ("magic scaling sauce").

2. An architecture suited to one level of load is unlikely to cope with
   10× that load, and requirements evolve, so it's usually not worth
   planning future scaling needs more than one order of magnitude
   ahead. Team A should design for ~1,000,000 req/s at most, not 100×.

3. Principles:
   - Break the system into smaller components that can operate largely
     independently (the idea behind microservices, sharding, stream
     processing and shared-nothing). The challenge is knowing where to
     draw the line between what belongs together and what belongs
     apart.
   - Don't make things more complicated than necessary. If a
     single-machine database does the job, it's probably preferable to
     a complicated distributed setup. Autoscaling is cool, but with
     predictable load, manual scaling may have fewer operational
     surprises. Good architectures are a pragmatic mixture.

GRADING_RUBRIC:
- Must explain that the same throughput can hide very different load
  characteristics (request count vs data size)
- Must mention there's no generic scalable architecture ("magic scaling
  sauce")
- Must say not to plan more than ~one order of magnitude ahead
- Must state both principles (independent components; avoid
  unnecessary complexity)
- Bonus: noting the difficulty of drawing component boundaries
```

---

## 🧪 Checkpoint Quiz

### Q1: Describe the Load
```
QUESTION:
For the social network case study (Module 1), list four load parameters
that matter for scalability, including at least one that is NOT a
simple throughput number.
```
```
CORRECT_ANSWER:
Examples:
- Posts per second (average 5,800, peaks 150,000): throughput
- Timeline reads per second: throughput
- Number of simultaneously online users (10 million): a peak value
- Distribution of followers per user (average 200, but celebrities with
  100M+): items per user, where extreme cases dominate
- Ratio of timeline reads to posts (read/write ratio)
- Cache hit rate of the timeline cache

GRADING_RUBRIC:
- Four valid parameters
- At least one non-throughput characteristic (followers per user
  distribution, read/write ratio, hit rate, peak concurrency)
- Bonus: noting that the follower distribution's extremes (celebrities)
  drive the design more than the average
```

### Q2: Scale Up or Scale Out?
```
QUESTION:
Your PostgreSQL primary is at 70% CPU on a 16-core machine, load grows
~30% per year, and the data fits comfortably on one disk. Would you
scale up or scale out first? Justify with the trade-offs from the book.
```
```
CORRECT_ANSWER:
Scale up first (vertical scaling): move to a larger instance (e.g., 32
or 64 cores). Reasons:
- Keeps the system simple: no sharding, no distributed systems
  complexity. The book's principle: if a single-machine database does
  the job, it's probably preferable.
- At 30% growth per year, one or two larger machine sizes buy several
  years, and you shouldn't plan more than an order of magnitude ahead.

Trade-offs to acknowledge:
- Cost grows faster than linearly for high-end machines, and a 2×
  machine won't necessarily handle 2× load due to bottlenecks.
- There is a ceiling to the largest machine available.
- Fault tolerance still needs replicas (a single machine is a SPOF).

Scale out (shared-nothing) would make sense if growth were much faster,
data outgrew one machine, or you needed cross-region fault tolerance.

GRADING_RUBRIC:
- Either choice accepted if well justified, but scaling up is the
  expected answer for this scenario
- Must mention the simplicity of a single machine vs sharding and
  distributed complexity
- Must mention the super-linear cost / ceiling of vertical scaling
- Bonus: separating fault tolerance (replicas) from scalability
```

### Q3: Shared-Disk vs Cloud Native Storage
```
QUESTION:
Some cloud native databases let multiple compute nodes share one
storage service. How is this different from a traditional shared-disk
(NAS/SAN) architecture, and why does it scale better?
```
```
CORRECT_ANSWER:
Traditional shared-disk exposes a generic filesystem (NAS) or block
device (SAN) abstraction to multiple machines; contention and the
overhead of locking limit how far it scales.

Cloud native separation of storage and compute uses a storage service
with a specialized API designed for the specific needs of the database
(not a generic file or block interface). That lets it avoid the
locking/contention problems of older shared-disk systems while still
letting compute nodes share data.

GRADING_RUBRIC:
- Must say traditional shared-disk is limited by contention and locking
- Must say cloud native storage offers a database-specific API rather
  than a filesystem/block device
- Bonus: linking back to "separation of storage and compute" (Chapter 1)
```

---

## 💡 Key Takeaway

> **Scalability isn't a yes/no property: describe your load precisely, ask how you'll add resources as it grows in a specific way, plan no more than an order of magnitude ahead, and prefer the simplest architecture (often a single machine) until measured growth proves you need sharding and shared-nothing complexity.**

---

## 🔗 What's Next

Scaling is a growth problem. Maintainability is the long-term problem: most of a system's cost comes after it ships.

→ [Module 9: Maintainability: Operability, Simplicity, Evolvability](./09-module-maintainability.md)
