---
book_pages: "41-42"
pdf_pages: "65-66"
---

# Module 4: SLOs, SLAs & Measuring Latency in Practice

## 🎯 Learning Objective
Understand tail latency amplification in fan-out requests, write a concrete SLO, distinguish it from an SLA, and compute percentiles correctly in monitoring (without averaging them).

---

## 🎭 Situation: The Product Page With 40 Backend Calls

You work at a travel booking site. Rendering one hotel page requires **40 parallel backend calls**: prices, availability, reviews, photos, maps, loyalty points, and so on. Each backend team proudly reports:

> *"Our service is fast: only 1% of our calls take longer than 1 second."*

Yet the front-end team measures that **about a third of hotel page loads** take more than a second. Meanwhile, sales is negotiating with a big corporate client who wants contractual guarantees:

> *"We need a commitment that your booking API is fast and available. What exactly can you promise us, and what happens if you miss it?"*

---

## 🤔 YOUR TURN — Where Did the Slow Pages Come From?

```
QUESTION_1:
Each of the 40 backend calls independently has a 1% chance of taking
more than 1 second. The calls run in parallel.

1. What is the probability that a page load is slow (> 1 s)? Show your
   reasoning.
2. Why doesn't running the calls in parallel solve the problem?
3. What does this imply about the percentile each backend team should
   be measured on?
```

```
CORRECT_ANSWER_1:
1. The page is fast only if ALL 40 calls are fast:
   P(all fast) = 0.99^40 ≈ 0.67
   P(page slow) = 1 − 0.67 ≈ 0.33, about one page load in three.

2. With parallel calls, the end-user request still has to wait for the
   SLOWEST call to finish. It takes just one slow call to make the
   whole page slow. Parallelism removes the sum of the latencies, not
   the maximum.

3. Backends that are called many times per user request must be judged
   on much higher percentiles (p99.9 or beyond), because their tail
   becomes the user's typical experience. This effect is called tail
   latency amplification.

GRADING_RUBRIC:
- Must compute 1 − 0.99^40 ≈ 33% (accept 30–35%)
- Must explain that the request waits for the slowest parallel call
- Must conclude that backend tails need stricter targets
- Bonus: naming "tail latency amplification"
- Common mistake: multiplying 40 × 1% = 40% (close but conceptually
  wrong; probabilities aren't additive)
```

---

## 📖 The Reveal: Tail Latency Amplification

Kleppmann explains that high percentiles are **especially important in backend services that are called multiple times** as part of serving one end-user request. Even if you make the calls in parallel, the request waits for the slowest one:

```
user request ──┬──► backend A   ███ 20 ms
               ├──► backend B   ████ 25 ms
               ├──► backend C   ███████████████████████████ 1,200 ms  ◄── one slow call
               └──► backend D   ███ 18 ms
                                                        │
user waits ─────────────────────────────────────────────┘ 1,200 ms
```

Even if only a small percentage of backend calls are slow, the chance of hitting one grows with the number of calls, so a **higher proportion of end-user requests end up slow**. This is **tail latency amplification**.

This connects directly to Module 1: fan-out multiplies not just load, but also *exposure to the tail*.

---

## 📖 The Reveal: SLOs and SLAs

Percentiles are commonly used to define **service level objectives (SLOs)** and **service level agreements (SLAs)**. The book's example SLO:

- median response time **< 200 ms**
- 99th percentile **< 1 second**
- at least **99.9% of valid requests** result in non-error responses

| | SLO | SLA |
|---|---|---|
| What | A **target** for performance and availability | A **contract** that specifies what happens if the SLO isn't met |
| Example | "p99 < 1 s, 99.9% non-error" | "If monthly availability < 99.9%, the customer gets a 10% credit" |
| Who cares | Engineering team, internal consumers | Customers, legal, finance |

The book adds a caveat: that's the basic idea, but "in practice, defining good availability metrics for SLOs and SLAs is not straightforward." (Which requests count as "valid"? Over what time window? Measured where?)

---

## 🤔 YOUR TURN — Write the SLO

```
QUESTION_2:
Write an SLO for the booking API that the corporate client asked about.
Include:
- at least one latency target expressed with percentiles
- an availability target
- the measurement window and where it's measured

Then describe what the SLA would add on top of it. Finally, name two
ambiguities you'd have to resolve before signing.
```

```
CORRECT_ANSWER_2:
Example SLO:
- Median response time of POST /bookings < 300 ms; p99 < 1.5 s
- At least 99.9% of valid requests return a non-error response
- Measured over a rolling 30-day window, at the load balancer / client
  side (so that queueing delay is included)

SLA on top: a contract stating the consequences of missing the SLO,
e.g., service credits (10% of the monthly fee if availability < 99.9%,
25% if < 99%), how the client claims them, and exclusions (planned
maintenance announced 7 days in advance, client-caused errors).

Ambiguities to resolve (any two):
- What is a "valid" request? (Do 4xx client errors count? Requests
  rejected by rate limiting?)
- Where is latency measured: server, load balancer, client?
- Over what window are percentiles computed (per minute, per day,
  per month)?
- Does a slow-but-successful response count as "available"?
- How is partial unavailability (one region down) counted?

GRADING_RUBRIC:
- Must include a percentile-based latency target (median and/or p99)
- Must include an availability target expressed as a percentage of
  valid requests
- Must state the window and measurement point
- Must describe the SLA as the contract with consequences (refund/credit)
- Must name at least two real ambiguities
- Penalty: using only an average for latency
- Bonus: setting the internal SLO stricter than the external SLA to
  keep a safety margin
```

---

## 🔑 Critical Concept: Computing Percentiles Correctly

To put percentiles on a dashboard, you compute them continuously, e.g., over a rolling 10-minute window, recomputed every minute.

- **Simplest approach**: keep all response times in the window and sort them every minute.
- **Efficient approach**: approximation algorithms with minimal CPU and memory cost. The book lists open source libraries: **HdrHistogram**, **t-digest**, **OpenHistogram** and **DDSketch**.

And the trap that catches many teams:

> Averaging percentiles (e.g., to reduce the time resolution or to combine data from several machines) is mathematically meaningless. The right way of aggregating response time data is to **add the histograms**.

---

## 🧪 Checkpoint Quiz

### Q1: The Averaged Percentile Bug
```
QUESTION:
Your dashboard combines 4 servers' p99 values by averaging them:
Server A: 100 ms, B: 110 ms, C: 105 ms, D: 4,000 ms → "p99 = 1,079 ms".

Server D handles only 1% of the traffic. Explain why the averaged value
is meaningless and how you should compute the fleet-wide p99.
```
```
CORRECT_ANSWER:
A percentile is a property of the whole distribution. Averaging
percentiles ignores how many requests each server handled and the
shape of each distribution. Here, server D (1% of traffic) gets the
same weight as the others, so the "fleet p99" is wildly inflated. In
other cases averaging can just as easily hide a problem. The result
doesn't correspond to any real percentile of user requests.

Correct method: each server records a histogram (or sketch) of response
times; you merge (add) the histograms across servers and time windows,
then compute the p99 from the merged histogram. Tools like
HdrHistogram, t-digest or DDSketch support merging.

GRADING_RUBRIC:
- Must state that averaging percentiles is mathematically meaningless
- Must explain the weighting / distribution-shape problem
- Must propose adding/merging histograms, then computing the percentile
- Bonus: naming a mergeable sketch library
```

### Q2: SLO or SLA?
```
QUESTION:
Classify each statement as an SLO, an SLA, or neither:
a) "99.95% of requests will succeed each month; otherwise the customer
   receives a 15% credit."
b) "Our internal target: p99 of the search API under 400 ms."
c) "The service is really fast."
d) "The team will be paged if the error rate exceeds 0.5% over 5 min."
```
```
CORRECT_ANSWER:
a) SLA: a contract specifying what happens (credit) if the target isn't
   met. (It contains an SLO, the 99.95% target, inside it.)
b) SLO: a measurable target, no contractual consequence.
c) Neither: not measurable.
d) Neither, strictly: it's an alerting rule. It may be derived from an
   SLO (alerting before the SLO is breached) but is not itself an
   objective or agreement.

GRADING_RUBRIC:
- a SLA, b SLO, c neither
- For d, accept "neither / alert derived from an SLO" with justification
- Key insight: SLA = SLO + consequences in a contract
```

### Q3: Amplification in Your Own Design
```
QUESTION:
A request to your API calls 3 backends in sequence and then 10 backends
in parallel. Name two design techniques that reduce the impact of tail
latency amplification, and explain the trade-off of each.
```
```
CORRECT_ANSWER:
Any two of:
- Reduce fan-out: combine or cache backend results (e.g., precompute
  part of the response, as with materialized timelines). Trade-off:
  more work on writes, possible staleness.
- Timeouts with graceful degradation: render the page without the slow
  component (e.g., show the page without reviews). Trade-off: an
  incomplete response.
- Tighter percentile targets for heavily called backends (p999 instead
  of p99). Trade-off: more engineering cost for those teams.
- Hedged/backup requests: send a duplicate request to another replica
  if the first is slow, use whichever answers first. Trade-off: extra
  load on backends.

GRADING_RUBRIC:
- Two valid techniques with a trade-off each
- Key insight: every mitigation costs something (freshness,
  completeness, load, engineering effort)
- Bonus: noting that the 3 sequential calls add up, so their medians
  matter too
```

---

## 💡 Key Takeaway

> **When one request fans out to many backends, the backends' tail becomes the user's typical experience, so define SLOs with percentiles (an SLA is the contract that says what happens when they're missed) and aggregate latency by merging histograms, never by averaging percentiles.**

---

## 🔗 What's Next

We've defined "working fast". Now: what does it mean for a system to keep working at all, when parts of it break?

→ [Module 5: Faults, Failures & Fault Tolerance](./05-module-faults-and-fault-tolerance.md)
