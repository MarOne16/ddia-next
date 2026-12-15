# Module 10: Chapter 2 — Final Assessment

## 🎯 Purpose
This is a comprehensive scenario-based exam covering ALL the non-functional requirements from Chapter 2: performance, reliability, scalability and maintainability. There are no hints here, just realistic situations requiring your judgment. Each scenario tests several concepts at once.

---

## 📋 Assessment Structure

- **6 scenarios**, increasing in complexity
- **Estimated time:** 30-45 minutes
- **Grading:** Each scenario has a rubric for LLM evaluation
- **Passing criteria:** Demonstrate understanding of trade-offs (not just "right answers")

---

## Scenario 1: The Notification Fan-Out
**Difficulty: ⭐⭐**

```
QUESTION:
You're building notifications for a professional networking app. When a
company posts a job, every follower of that company must get a
notification in their in-app inbox.

- 20,000 job posts per day; at a hiring-season peak, 50 posts/second
- Median company has 300 followers; the largest 50 companies have
  2–15 million followers each
- Users open their inbox ~40 million times per day
- Product requirement: notifications should appear within 1 minute

1. Compare computing each inbox at read time vs fanning out at write
   time. Estimate the work involved.
2. Which design do you choose, and how do you handle the 50 huge
   companies?
3. What happens during the hiring-season peak, and how does your
   design keep inbox reads fast?
```

```
CORRECT_ANSWER:
1. Load estimates:
   - Average post rate: 20,000 / 86,400 ≈ 0.23 posts/second; fan-out at
     the median of 300 followers ≈ 70 inbox writes/second on average
     (much more at peak: 50 posts/s × 300 = 15,000 writes/s for typical
     companies).
   - Inbox reads: 40M / 86,400 ≈ 460 reads/second on average. At read
     time, each read would have to query posts from every company the
     user follows and merge them.
   Fan-out on write is modest for typical companies; read-time
   computation repeats the merge on every inbox open.

2. Hybrid (as in the book's celebrity solution): fan out on write for
   normal companies (precomputed/materialized inbox), but store posts
   from the huge companies separately and merge them in at read time
   (a single post from a 15M-follower company would otherwise create 15
   million writes). The threshold should be based on measured fan-out
   cost. Celebrity-company posts can be cached since many users read
   them.

3. During the peak, enqueue fan-out work. The queue absorbs the spike;
   notifications may take longer to appear (possibly missing the
   1-minute target briefly), but inbox reads stay fast because they're
   served from the materialized inbox. This trades freshness for read
   performance.

GRADING_RUBRIC:
- Must produce reasonable load estimates (order of magnitude is enough)
- Must choose fan-out on write for typical companies with justification
- Must handle large companies separately (merge at read time)
- Must use a queue to absorb peaks and explain that reads stay fast
- Must acknowledge the freshness trade-off during spikes
- Key insight: extreme cases (huge companies), not the median, drive
  the design
- Penalty: fanning out 15 million writes synchronously per post
```

---

## Scenario 2: The Latency Dashboard Audit
**Difficulty: ⭐⭐⭐**

```
QUESTION:
You join a fintech company and review its monitoring. You find:

- The main dashboard shows "average response time: 95 ms" for the
  payments API
- The "global p99" panel is computed by averaging the p99 of each of 12
  servers, every minute, then averaging those per-minute values into an
  hourly figure
- Response time is measured inside the application handler, from the
  first line of the handler to the last
- The payments page makes 25 parallel calls to internal services; each
  service reports "p99 < 300 ms"
- The SLA promises corporate clients "fast payments"

List every problem you see, explain why each matters, and propose a
corrected monitoring and SLO/SLA setup.
```

```
CORRECT_ANSWER:
Problems:
1. Average response time: the mean doesn't tell you how many users
   experienced that delay; it hides the tail. Use median (p50) for
   typical experience and p95/p99/p999 for the tail.

2. Averaging p99s across servers and across time is mathematically
   meaningless. Correct approach: each server records histograms
   (HdrHistogram, t-digest, DDSketch…); merge (add) the histograms
   across servers and time windows, then compute percentiles.

3. Measuring inside the handler captures only service time. It misses
   queueing delays (waiting for a thread/CPU, load balancer queues,
   outbound buffers), network latency, and head-of-line blocking.
   Measure response time on the client side (or at least at the load
   balancer).

4. 25 parallel calls with each p99 < 300 ms: tail latency
   amplification. Probability that at least one call is slower than
   300 ms ≈ 1 − 0.99^25 ≈ 22%. So roughly 1 in 5 payment pages is
   slower than 300 ms even though each backend "meets p99". Internal
   services called in fan-out need targets on higher percentiles
   (p999), or the fan-out must be reduced.

5. "Fast payments" in the SLA is unmeasurable. An SLA must rest on a
   concrete SLO and specify consequences.

Corrected setup:
- Client-side (or LB) response-time histograms, merged correctly
- SLO, e.g.: p50 < 200 ms, p99 < 1 s for the payment page; ≥ 99.9% of
  valid requests non-error; over a 30-day window; with a clear
  definition of "valid request"
- SLA: the contract on top of the SLO, e.g., service credits if the
  availability target is missed, with exclusions defined
- Internal SLOs for fan-out backends at higher percentiles

GRADING_RUBRIC:
- Must identify all five problems (mean, averaged percentiles,
  server-side measurement, tail latency amplification, vague SLA)
- Must give the correct fix for each (percentiles, merge histograms,
  client-side measurement, stricter backend targets / less fan-out,
  concrete SLO + consequences)
- Must compute or estimate the amplification (~22%)
- Key insight: every one of these errors makes the system look better
  than users experience it
```

---

## Scenario 3: The Overload That Wouldn't Stop
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A ticketing platform opens sales for a stadium concert at 10:00.

- Normal capacity of the purchase API: 5,000 req/s
- 10:00:00: 40,000 people hit "Buy" within seconds
- The mobile app retries failed requests immediately, up to 3 times,
  with a 2-second timeout
- 10:02: response times exceed 20 seconds; error rate 85%
- 10:30: real demand has fallen to 3,000 req/s, but the API still
  receives 11,000 req/s and remains unusable until engineers restart
  everything at 10:55

1. Explain, step by step, what happened, using the book's terminology.
2. Why didn't the system recover at 10:30 when real demand was below
   capacity?
3. Propose a redesign covering client behavior, server behavior and
   the user experience.
```

```
CORRECT_ANSWER:
1. Step by step:
   - Demand far exceeded maximum throughput, so requests queued.
     Response times grew sharply as throughput approached and exceeded
     capacity (queueing).
   - With a 2-second timeout, clients gave up while requests were still
     queued (the server kept doing work for clients who'd left), and
     immediately retried up to 3 times. Each original request became up
     to 4. That's a retry storm.
   - The server spent capacity on requests whose clients had already
     timed out, becoming less efficient while load increased.

2. This is a metastable failure: a vicious cycle where overload makes
   the system less efficient, which keeps it overloaded. Retries (and
   work on abandoned requests) kept effective load at 11,000 req/s,
   above capacity, even though real demand was 3,000. Such a system can
   stay overloaded until it's rebooted or reset.

3. Redesign:
   - Client: exponential backoff with randomization (jitter); fewer
     retries; a circuit breaker or token bucket to stop hammering a
     failing service.
   - Server: load shedding (reject excess requests quickly and cheaply
     instead of queueing them until they time out); backpressure
     (tell clients to slow down / retry after N seconds); bounded
     queues; drop requests whose clients have already timed out.
   - User experience: a virtual waiting room that admits users at the
     rate the system can handle. This turns an uncontrolled spike into
     controlled throughput (it's queueing, but explicit and fair).

GRADING_RUBRIC:
- Must explain queueing as the cause of rising response times
- Must identify the retry storm and the multiplication of load
- Must name metastable failure and explain why it persisted
- Must propose client-side (backoff, circuit breaker) AND server-side
  (load shedding, backpressure) measures
- Bonus: noting that the server wasted work on abandoned requests
- Bonus: a waiting room / admission control for the user experience
```

---

## Scenario 4: The Reliability Review
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
You're asked to review the reliability of a hospital's lab-results
system before it's rolled out to 30 hospitals.

Architecture:
- One PostgreSQL primary with one replica in the same rack
- 6 identical application servers, deployed all at once by a script
- A single message broker instance that delivers results to doctors'
  devices
- Nightly backups to a disk in the same datacenter; restoring has never
  been tested
- Configuration is edited directly on production servers

Recent history: last month, a config change by an on-call engineer
caused 2 hours of missing results. Management's response was to require
two signatures on every change.

1. Identify the single points of failure and the correlated-fault risks.
2. Which matters more here: avoiding outages, or avoiding permanent
   data loss/corruption? Justify.
3. Critique management's response to the config incident and propose a
   better one.
4. Propose a prioritized plan (top 5 actions) with justifications.
```

```
CORRECT_ANSWER:
1. SPOFs and correlated risks:
   - The single message broker is a SPOF: if it fails, results stop
     reaching doctors.
   - Primary and replica in the same rack: a correlated fault (rack
     power, switch) takes both down. Redundancy works best when faults
     are independent; spread across racks/availability zones.
   - Backups in the same datacenter: a datacenter-level fault (fire,
     flood, power) can destroy both production data and backups.
   - Deploying all 6 app servers at once: a bad release is a correlated
     software fault hitting every node simultaneously.
   - Untested restore: backups you can't restore may not exist.

2. Both matter, but permanent data loss or corruption of lab results is
   the catastrophe: wrong or missing results can directly harm
   patients and can't be undone. A brief outage is serious in a
   hospital, but recoverable (with fallback procedures like phoning the
   lab). Correctness also matters enormously (cf. Post Office Horizon:
   unreliable software can harm people).

3. Two signatures treats "human error" as the cause and tries to
   control behavior with tighter procedures. The book: "human error"
   is a symptom of the sociotechnical system. Better: blameless
   postmortem to learn what happened; config in version control,
   validated and tested; gradual rollout of config changes; fast
   rollback; monitoring/alerting on result delivery; no manual edits
   on production servers.

4. Example prioritized plan:
   1. Test restores and store backups off-site / in another region
      (data loss is the worst outcome).
   2. Make the message broker redundant (remove the SPOF).
   3. Move the replica to another rack or zone; practice failover.
   4. Gradual (rolling/canary) deploys of code and config, with
      rollback; config managed as code.
   5. Monitoring of end-to-end result delivery (client-side), plus
      blameless postmortems; later, fault injection to verify the
      fault tolerance actually works.

GRADING_RUBRIC:
- Must identify the broker SPOF, the same-rack replica, and same-DC
  backups as risks
- Must identify all-at-once deploys as a correlated software fault risk
- Must prioritize avoiding data loss/corruption with justification
- Must critique the two-signature rule as blaming individuals and
  propose systemic fixes (gradual rollout, rollback, validation,
  blameless postmortem)
- Must produce a prioritized plan with justifications
- Bonus: testing restores; fault injection after redundancy is in place
- Bonus: referencing the Post Office Horizon scandal
```

---

## Scenario 5: The Scaling Proposal
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
A SaaS analytics company runs on a single PostgreSQL instance (32
cores, 256 GB RAM). Numbers:

- Today: 1,200 req/s peak, 60% CPU at peak, 2 TB of data
- Growth: load and data double every 12 months
- p99 response time is 400 ms today; SLO is p99 < 800 ms
- 10 engineers, no dedicated operations team

The principal engineer proposes migrating to a 30-node shared-nothing
cluster with autoscaling, "designed to handle 100× today's load."

1. Using the book's principles, evaluate the "100×" target.
2. Estimate roughly when the current setup will hit its limits.
3. Compare scaling up vs scaling out for this team, including
   operational and maintainability costs.
4. Make a recommendation with a timeline.
```

```
CORRECT_ANSWER:
1. Planning for 100× is planning two orders of magnitude ahead. The
   book: an architecture suitable for one level of load is unlikely to
   cope with 10×, so you'll likely rethink on every order of magnitude;
   it's usually not worth planning more than one order of magnitude
   ahead, as requirements will evolve. 100× risks wasted effort and an
   inflexible design.

2. At 60% CPU at peak with load doubling yearly, CPU would exceed 100%
   in less than a year (60% → 120% after 12 months). Since response
   time rises sharply near capacity (queueing), the p99 SLO will likely
   be breached well before 100%, perhaps in 6–9 months. Data (2 TB →
   4 TB → 8 TB) is less urgent but should be watched.

3. Scale up: move to a larger instance (e.g., 64–96 cores). Simple, no
   sharding, no distributed systems complexity; fits a 10-person team
   without ops staff. But cost grows faster than linearly, bottlenecks
   mean 2× hardware may not give 2× throughput, and there's a ceiling.
   It buys perhaps 1–2 years.
   Scale out (shared-nothing): potential linear scaling, flexible
   capacity, fault tolerance across zones. But it requires explicit
   sharding and brings distributed-systems complexity; autoscaling adds
   operational surprises if load is predictable (here it's steady
   growth, quite predictable). For a team without ops, this is a big
   maintainability and operability cost.
   Also consider: read replicas for read-heavy analytics, query
   optimization, a cloud native database separating storage and compute.

4. Recommendation: scale up now (buys time cheaply), optimize the
   heaviest queries, and add read replicas if reads dominate. In
   parallel, design for ~10× (one order of magnitude): identify a
   natural sharding key (e.g., tenant ID, since it's multi-tenant SaaS)
   and prototype it, so the move to shared-nothing happens in 12–18
   months based on measured bottlenecks, not speculation. Re-evaluate
   with fresh load measurements every quarter.

GRADING_RUBRIC:
- Must critique 100× using the "one order of magnitude" principle
- Must estimate that limits arrive within roughly a year (and that the
  SLO breaks before 100% CPU due to queueing)
- Must compare scale up vs scale out including complexity and
  operational burden
- Must make a concrete recommendation with timeline
- Bonus: tenant ID as a natural shard key; noting that predictable load
  may not need autoscaling
- Penalty: either "never distribute" or "distribute 100× now" without
  nuance
```

---

## Scenario 6: The Platform Rewrite Debate
**Difficulty: ⭐⭐⭐⭐⭐**

```
QUESTION:
You're the new head of engineering at a 15-year-old logistics company.
Situation:

- A monolith (2M lines of Java) backed by an Oracle database; features
  take 3–4 months to ship
- 3 outages last quarter: one hardware failure in the single datacenter
  (6 hours), one bad config push (2 hours), one leap-day bug in a date
  library (all servers crashed at midnight, 3 hours)
- An in-house deployment automation tool that "nobody dares to touch"
- p50 for the tracking API is 150 ms, but p99 is 12 s, and the 20
  largest shippers (55% of revenue) complain constantly
- Load grows 25% per year
- The board offers you a choice: (A) an 18-month big-bang rewrite into
  60 microservices on a new cloud platform, or (B) incremental
  improvement

Write a recommendation to the board covering performance, reliability
(hardware, software, human), scalability and maintainability. Be
explicit about trade-offs, and explain what you'd measure to know you're
succeeding.
```

```
CORRECT_ANSWER:
A strong answer recommends (B) incremental improvement (possibly
including gradual extraction of components), and addresses each area:

PERFORMANCE
- p99 of 12 s with p50 of 150 ms → a huge tail. The largest shippers
  likely have the most data (like Amazon's most valuable customers), so
  the tail hits the most important accounts. Investigate those code
  paths (large accounts, queueing, head-of-line blocking).
- Define SLOs with percentiles (e.g., p99 < 1.5 s for tracking),
  measured client-side, aggregated by merging histograms.

RELIABILITY
- Hardware: the single datacenter is a SPOF; add a second availability
  zone/datacenter for failover (and enable rolling upgrades).
- Software: the leap-day bug is a classic correlated software fault
  (same bug on every node, dormant until an unusual circumstance,
  like the 2012 leap second). Mitigate with testing of date/time edge
  cases, gradual rollouts, process isolation, and monitoring.
- Human: the config outage is a symptom of the system, not "human
  error". Gradual config rollout, validation, fast rollback, blameless
  postmortems.

SCALABILITY
- 25% growth per year is moderate and predictable. No need to plan for
  100×; design for ~10× at most. Scaling up and read replicas may
  suffice for years; extract components only where measured
  bottlenecks demand it.

MAINTAINABILITY
- Operability: the untouchable deployment tool is an automation
  problem: make it observable, documented, with manual override, or
  replace it with a well-understood standard tool.
- Simplicity: the 2M-line monolith may be a big ball of mud, but 60
  microservices would add distributed-systems complexity (a system with
  5 services is simpler than one with 50). Introduce good abstractions
  and modular boundaries inside the monolith first; extract services
  where boundaries are clear.
- Evolvability: the big-bang rewrite is highly irreversible: 18 months
  with no way back, while the old system must still be maintained and
  business needs keep changing. Prefer incremental, reversible steps
  (strangler pattern, run old and new side by side, switch back if
  needed).

TRADE-OFFS OF (B)
- Slower to reach a "clean" architecture; living with legacy for
  longer; requires discipline to keep improving rather than only
  shipping features (organizational priorities, cf. the book on
  features vs testing).

MEASURES OF SUCCESS
- p50/p99 of tracking per customer tier vs SLO
- Number and duration of incidents, % caused by changes
- Lead time for features (3–4 months → target)
- Deployment frequency and rollback time
- Headroom vs projected load growth

GRADING_RUBRIC:
- Must recommend incremental improvement (or a strongly justified
  alternative) and explain why the big-bang rewrite is risky
  (irreversibility, unnecessary complexity of 60 services)
- Performance: must interpret the p50/p99 gap and connect it to large,
  valuable customers; must propose percentile-based SLOs
- Reliability: must classify the three outages (hardware SPOF,
  correlated software fault, human/config) and propose a fix for each
- Must reject blaming individuals for the config outage
- Scalability: must state that 25%/year doesn't justify a massive
  redesign; one order of magnitude planning
- Maintainability: must address operability (deployment tool),
  simplicity and evolvability (irreversibility)
- Must propose concrete success metrics
- Key insight: non-functional requirements interact; the rewrite would
  trade known problems for new, larger, irreversible ones
```

---

## 🏆 Chapter 2 Complete!

If you've worked through all 10 modules, you now understand:

- ✅ Fan-out, materialization and the trade-off between read and write work
- ✅ Throughput vs response time, queueing, and metastable failures
- ✅ Percentiles, tail latency and why the mean misleads
- ✅ Tail latency amplification, SLOs and SLAs, and how to aggregate percentiles
- ✅ Faults vs failures, single points of failure and fault injection
- ✅ Independent hardware faults vs correlated software faults
- ✅ Humans in reliability and blameless postmortems
- ✅ Describing load, and vertical vs shared-disk vs shared-nothing scaling
- ✅ Operability, simplicity and evolvability

**The meta-lesson of Chapter 2:** "Fast", "reliable", "scalable" and "maintainable" mean nothing until you make them precise: which percentile, which faults, which growth, which changes. The skill of a senior engineer is turning vague wishes into measurable requirements, and knowing which trade-offs to accept to meet them.

---

## 📝 Self-Reflection

Before moving to Chapter 3, ask yourself:

1. Which of the four non-functional requirements is the weakest in a system I know?
2. Do I know the p99 response time of the services I work on, and is it measured correctly?
3. When did I last see an incident blamed on "human error"? What was the real systemic cause?
4. Which decision in my current project is the least reversible?

---

→ Return to [Chapter Overview](./00-chapter-overview.md)
