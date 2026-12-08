---
book_pages: "43-47"
pdf_pages: "43-47"
---

# Module 7: Distributed vs. Single-Node Systems

## 🎯 Learning Objective
Understand when distribution is necessary, when it's premature, and the real costs of going distributed. Learn to push back on "let's just add more servers."

---

## 🎭 Situation: The Startup's Dilemma

You're the tech lead at a fast-growing SaaS startup. Your single PostgreSQL database handles:
- 2,000 requests/second
- 500 GB of data
- 99.9% uptime (about 8.7 hours downtime/year)

The CEO reads a blog post about how Netflix uses hundreds of microservices and distributed databases.

> *"Our database is a single point of failure! We need to distribute it across multiple nodes for scalability and fault tolerance. Let's move to CockroachDB or Cassandra!"*

---

## 🤔 YOUR TURN — Should You Distribute?

```
QUESTION_1:
Before reading further, answer honestly:

1. Is the CEO's concern about "single point of failure" valid?
2. Is 2,000 req/s a lot? Can a single PostgreSQL handle it?
3. Is 500 GB a lot? Does this NEED to be distributed?
4. What would you actually recommend, and what would you say to the CEO?
```

```
CORRECT_ANSWER_1:
1. The SPOF concern has SOME validity but is overstated:
   - A single node IS a single point of failure for hardware crashes
   - BUT: PostgreSQL supports streaming replication (primary + standby)
   - A primary + standby setup handles most failure scenarios WITHOUT 
     going distributed
   - This is NOT the same as a distributed database — it's just basic 
     high availability

2. Is 2,000 req/s a lot? NO.
   - A well-tuned PostgreSQL on modern hardware can handle 10,000-50,000 
     simple queries per second
   - 2,000 req/s is comfortable for a single node
   - You're at ~4-20% of PostgreSQL's capacity

3. Is 500 GB a lot? NO.
   - A single machine today can easily have 2-16 TB of SSD storage
   - 500 GB is trivially small by modern hardware standards
   - DuckDB can query 500 GB on a laptop

4. Recommendation:
   "We do NOT need a distributed database. Here's what we need:
   - A streaming replica for failover (PostgreSQL + Patroni)
   - Connection pooling (PgBouncer) to handle more connections
   - Read replicas if read load grows
   - Proper indexing and query optimization
   
   Going to CockroachDB or Cassandra would add enormous complexity 
   (distributed transactions, eventual consistency, network partitions) 
   for ZERO benefit at our scale. We'd be solving problems we don't 
   have while creating new problems we can't afford to debug."

   Quote Kleppmann: "A simple single-threaded program on one computer 
   can perform significantly better than a cluster with over 100 
   CPU cores."

GRADING_RUBRIC:
- MUST push back against distributing at this scale
- MUST provide concrete numbers showing PostgreSQL can handle it
- MUST suggest simpler alternatives (replication, connection pooling)
- Key insight: distribution adds ENORMOUS complexity; don't do it 
  unless forced
- Bonus: mentioning Patroni for HA PostgreSQL
- Bonus: quoting the "one big server" principle
- Penalty: recommending a distributed database for 500 GB / 2K req/s
```

---

## 📖 The Reveal: When Distribution IS Necessary

![Distributed vs Single-Node Systems](./assets/distributed_vs_single.png)

Kleppmann identifies **eight valid reasons** to go distributed:

### The Eight Reasons

```
QUESTION_2:
Before reading the list, try to come up with at least 5 legitimate 
reasons why a system MUST be distributed across multiple machines. 
Think beyond just "more data."
```

```
CORRECT_ANSWER_2:
The eight reasons:

1. INHERENT DISTRIBUTION: Multiple users on different devices. If your 
   app has two users, it's already distributed (their devices communicate 
   via a network).

2. CLOUD SERVICE INTERACTIONS: If data is in one service but processed 
   in another (e.g., S3 → Spark), it must cross the network. Cloud 
   native = inherently distributed.

3. FAULT TOLERANCE / HIGH AVAILABILITY: If one machine dies, another 
   takes over. Requires redundancy across machines.

4. SCALABILITY: Data volume or computation exceeds what one machine 
   can handle. (But first verify you've actually hit this limit!)

5. LATENCY: Users around the world need servers geographically close 
   to them. A user in Tokyo shouldn't wait for a packet to reach 
   Virginia and back.

6. ELASTICITY: Load varies dramatically (Black Friday). Cloud can 
   scale up/down dynamically — not feasible on a single machine.

7. SPECIALIZED HARDWARE: Different parts of the system need different 
   hardware (object store = many disks, ML training = GPUs, 
   analytics = lots of RAM).

8. LEGAL COMPLIANCE: Data residency laws require data about people in 
   certain jurisdictions to be stored within that country. Users in 
   multiple countries = data in multiple locations.

9. SUSTAINABILITY: Running jobs where and when renewable energy is 
   available. Different locations at different times.

GRADING_RUBRIC:
- Must identify at least 5 of the 9 reasons
- Must include at least one non-obvious one (legal, sustainability, 
  latency)
- Key insight: many of these are NOT about scale — they're about 
  geography, law, and hardware specialization
```

---

## 🤔 YOUR TURN — The Problems with Distribution

```
QUESTION_3:
Now for the OTHER side. Kleppmann says distribution has serious downsides. 
For each problem below, explain it in your own words and give a concrete 
example of how it would bite you:

1. Network failures
2. Latency overhead
3. Distributed debugging
4. Data consistency across services
5. The "sometimes, one big server is faster" problem
```

```
CORRECT_ANSWER_3:
1. NETWORK FAILURES:
   Every network call can fail, timeout, or get lost. You don't know 
   if the request was received or not.
   Example: Your payment service calls the inventory service to reserve 
   an item. The network drops. Did the reservation happen? If you retry, 
   you might double-reserve. If you don't, the item might not be reserved.

2. LATENCY OVERHEAD:
   A function call within the same process: ~nanoseconds. A network 
   call to another service: ~milliseconds (1,000-1,000,000x slower).
   Example: A page load that requires data from 5 microservices means 
   5 sequential network calls. Even at 10ms each, that's 50ms just in 
   network overhead — before any actual computation.

3. DISTRIBUTED DEBUGGING:
   When the system is slow, WHERE is the bottleneck? Is it service A, 
   the network between A and B, service B, or the database behind B?
   Example: Users report slow checkout. The request touches 8 services. 
   You need distributed tracing (OpenTelemetry, Jaeger) to even BEGIN 
   diagnosing the issue. Without tracing, it's like debugging in the dark.

4. DATA CONSISTENCY:
   Each service has its own database. When two services need to agree 
   on data, there's no easy way to do it atomically.
   Example: An order is placed (order service writes to its DB) and 
   payment is charged (payment service writes to its DB). What if the 
   order is created but the payment fails? Now you have an inconsistent 
   state across two databases. Distributed transactions are theoretically 
   possible but practically avoided in microservices.

5. ONE BIG SERVER CAN BE FASTER:
   Network overhead, serialization, coordination, and consensus 
   protocols can make a distributed system SLOWER than a single machine.
   Example: Research by Frank McSherry showed that a single-threaded 
   program on one computer outperformed a 128-core Spark cluster on 
   graph processing benchmarks. The overhead of distributing the 
   computation exceeded the benefit of parallelism.

GRADING_RUBRIC:
- Must explain all 5 problems with concrete examples
- Key insight for #5: distribution has OVERHEAD that can exceed benefits
- Bonus: mentioning specific tools (OpenTelemetry, Jaeger, Zipkin)
- Bonus: mentioning the Frank McSherry "Scalability! But at what COST?" paper
```

---

## 🤔 YOUR TURN — Decision Framework

```
QUESTION_4:
You're consulting for three different companies. For each, recommend 
whether to stay single-node or go distributed. JUSTIFY your answer 
with specific reasons.

Company A: A local bakery's ordering website
- 50 orders/day
- 100 products in catalog  
- 3 employees

Company B: A ride-sharing app operating in 15 countries
- 100,000 rides/day
- Real-time driver matching
- Users expect <2 second response times from anywhere in the world

Company C: A genomics research lab
- Processing 50 TB of DNA sequencing data
- Runs batch analysis jobs that take 72 hours on a single machine
- Results needed within 8 hours for clinical decisions
- No external users — internal tool only
```

```
CORRECT_ANSWER_4:
Company A: SINGLE NODE. Absolutely.
- 50 orders/day is trivially small. SQLite would handle this.
- 100 products fit in memory on any machine.
- No need for fault tolerance beyond regular backups.
- A Raspberry Pi could run this. Don't over-engineer.
- "You can keep it in a spreadsheet!" (Kleppmann)

Company B: DISTRIBUTED. Necessarily.
- LATENCY: Users in 15 countries need nearby servers. A user in 
  São Paulo can't wait for packets to reach Tokyo.
- SCALABILITY: 100K rides/day = ~70 rides/minute = real-time matching 
  requires significant compute.
- FAULT TOLERANCE: A ride-sharing app must be highly available — 
  people depend on it for transportation.
- LEGAL COMPLIANCE: Different countries have different data residency 
  requirements (EU data in EU, etc.)
- Specific architecture: Regional data centers with local databases, 
  global coordination for cross-region features.

Company C: DISTRIBUTED for compute, possibly single-node for storage.
- SCALABILITY: 50 TB of processing that takes 72 hours on one machine 
  but needs to complete in 8 hours → needs ~9x parallelism → distribute 
  across ~9-12 machines.
- BUT: No external users, so no latency or availability requirements.
- The DATA can potentially live on one big storage server (NAS/SAN).
- The COMPUTE should be distributed across multiple machines.
- This is more like HPC/supercomputing than cloud computing.
- Consider: Could a single machine with 128 cores and 1 TB RAM handle 
  it? Maybe — check before distributing.

GRADING_RUBRIC:
- Company A: MUST recommend single node
- Company B: MUST recommend distributed with multiple reasons
- Company C: Nuanced — MUST consider whether a big single machine 
  could work before defaulting to distribution
- Key insight: the decision depends on SPECIFIC requirements, not 
  general rules
- Penalty: recommending distributed for Company A
```

---

## 📖 Cloud Computing vs. Supercomputing

Kleppmann draws an important distinction between two types of large-scale computing:

```
QUESTION_5:
What are the key differences between cloud computing and supercomputing 
(HPC)? Think about:
- What types of problems each solves
- How they handle failures
- Network architecture
- Trust model
```

```
CORRECT_ANSWER_5:
| Aspect | Cloud Computing | Supercomputing (HPC) |
|--------|----------------|---------------------|
| Purpose | Online services, business systems, data processing | Scientific computing (weather, molecular dynamics, climate) |
| Failure handling | Services continue despite node failures (high availability) | Entire cluster stops, repairs, restarts from checkpoint |
| Network | IP/Ethernet, Clos topology, shared among tenants | Specialized (RDMA, mesh/torus topologies), dedicated |
| Trust | Mutually untrusting tenants (strong isolation) | High trust among users (shared research environment) |
| Geography | Distributed across multiple regions worldwide | All nodes in one location |
| Workload type | Many small requests or moderate batch jobs | Huge monolithic batch computations |
| Availability requirement | 99.99%+ uptime (services must always be running) | Not required (batch jobs have a defined end) |

WHY THIS MATTERS FOR DATA ENGINEERS:
Large-scale analytical systems (like Spark clusters) share some 
characteristics with supercomputing:
- Batch processing of large datasets
- Checkpoint and restart on failure
- High-bandwidth network requirements

Understanding both paradigms helps you choose the right approach 
for your specific workload.

GRADING_RUBRIC:
- Must identify at least 4 differences
- Must mention the failure handling difference (graceful degradation 
  vs. stop-and-restart)
- Must mention the network difference (shared vs. dedicated)
- Bonus: connecting it to data engineering (Spark resembles HPC)
```

---

## 🧪 Checkpoint Quiz

### Q1: The Distribution Checklist
```
QUESTION:
Create a "should I distribute?" decision checklist. A new system is 
proposed. What 5 questions should you ask BEFORE deciding to distribute 
it across multiple machines?
```

```
CORRECT_ANSWER:
The Distribution Decision Checklist:

1. "CAN ONE MACHINE HANDLE IT?"
   Check: Does the data fit on a single machine? Can one machine 
   handle the query load? Modern machines have 128+ cores, terabytes 
   of RAM, and petabytes of SSD. Often the answer is yes.

2. "WHAT'S THE AVAILABILITY REQUIREMENT?"
   If 99.9% uptime is enough, a single machine with regular backups 
   and manual failover may suffice. If 99.99%+ is required, you need 
   redundancy across machines.

3. "ARE USERS GEOGRAPHICALLY DISTRIBUTED?"
   If all users are in one region, a single data center works. 
   If users are worldwide, you need multi-region deployment for latency.

4. "ARE THERE LEGAL/COMPLIANCE REQUIREMENTS?"
   Data residency laws may force data distribution across jurisdictions, 
   regardless of technical needs.

5. "WHAT'S THE TEAM'S EXPERTISE?"
   A distributed system requires expertise in: distributed consensus, 
   network debugging, eventual consistency, distributed transactions, 
   observability. Does the team have these skills? Can they afford 
   the learning curve?

BONUS QUESTION: "Have we optimized the single-node solution first?"
   Before distributing, try: better indexes, query optimization, 
   connection pooling, caching, vertical scaling (bigger machine).

GRADING_RUBRIC:
- Must include the "can one machine handle it?" question
- Must include at least one non-technical factor (legal, team expertise)
- Must emphasize optimization before distribution
- Key insight: distribution should be the LAST resort, not the first
```

### Q2: Observability
```
QUESTION:
Kleppmann mentions "observability" as a key challenge in distributed 
systems. What does observability mean in this context, and name 3 
specific tools or techniques used for it.
```

```
CORRECT_ANSWER:
OBSERVABILITY: The ability to understand the internal state of a 
distributed system by examining its outputs (logs, metrics, traces). 
It's about being able to ask NEW questions about system behavior, 
not just checking predefined dashboards.

Three pillars of observability:

1. LOGGING: Recording events as they happen.
   Tools: ELK Stack (Elasticsearch, Logstash, Kibana), Grafana Loki
   Example: "Service A received request X at time T and returned 
   error code 500"

2. METRICS: Numerical measurements aggregated over time.
   Tools: Prometheus, Grafana, Datadog
   Example: "Request latency p99 is 250ms, error rate is 0.1%"

3. DISTRIBUTED TRACING: Tracking a request as it flows through 
   multiple services, showing the timing of each step.
   Tools: OpenTelemetry, Jaeger, Zipkin
   Example: "Request R went: API Gateway (2ms) → Auth Service (5ms) 
   → Product Service (150ms) → Database (145ms). The bottleneck is 
   the database query."

WHY IT'S HARD: In a monolithic application, you can look at one log 
file and one set of metrics. In a distributed system, the relevant 
information is spread across dozens of services, each with their 
own logs and metrics. Tracing CORRELATES these across services.

GRADING_RUBRIC:
- Must define observability correctly (not just "monitoring")
- Must name at least 3 specific tools
- Must mention distributed tracing specifically
- Bonus: explaining the three pillars (logs, metrics, traces)
```

---

## 💡 Key Takeaway

> **Don't go distributed until you have to. A single well-optimized server handles far more than most engineers assume. When distribution IS necessary (for latency, compliance, fault tolerance, or genuine scale), embrace it — but understand the costs: network failures, debugging complexity, consistency challenges, and operational overhead. Always ask: "Have we maxed out what one machine can do?"**

---

→ [Module 8: Microservices, Serverless & Architecture Patterns](./08-module-microservices-serverless.md)
