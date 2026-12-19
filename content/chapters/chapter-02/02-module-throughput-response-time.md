---
book_pages: "37-39"
pdf_pages: "61-63"
---

# Module 2: Throughput, Response Time & Overload

## 🎯 Learning Objective
Distinguish throughput from response time, explain why response time explodes as a system nears capacity, and recognize the retry storms that can keep an overloaded system from recovering.

---

## 🎭 Situation: Black Friday at the Checkout Service

You run the checkout API of an online retailer. Load tests showed one cluster can handle about **2,000 checkouts per second**. On a normal day, traffic sits at **800 requests/second** and the median response time is **90 ms**.

On Black Friday morning, traffic climbs:

| Time | Requests/sec | Median response time |
|---|---|---|
| 08:00 | 800 | 90 ms |
| 09:00 | 1,400 | 140 ms |
| 10:00 | 1,800 | 450 ms |
| 10:15 | 1,950 | 3,200 ms |
| 10:20 | 2,600 (?!) | timeouts |

The VP of Engineering pings you:

> *"Traffic went up 2.4× but latency went up 35×. And why are we suddenly receiving 2,600 requests per second when the marketing team says real shoppers peaked at 1,950?"*

---

## 🤔 YOUR TURN — Explain the Curve

```
QUESTION_1:
1. Why did response time grow so much faster than traffic, especially
   between 1,800 and 1,950 requests/second?
2. Where could the "extra" 650 requests/second at 10:20 be coming from,
   if real shopper traffic didn't increase?
3. Traffic drops back to 800 req/s at 11:00, but the service is still
   timing out. How is that possible?
```

```
CORRECT_ANSWER_1:
1. Queueing. When a request arrives at a heavily loaded system, the CPU
   is likely still busy with earlier requests, so the new request waits.
   As throughput approaches the maximum the hardware can handle
   (~2,000/s), queueing delays increase sharply, not linearly. Most of
   the 3.2 seconds is time spent waiting in queues, not processing.

2. Retries. Responses got so slow that clients timed out and resent
   their requests. Each retry adds load to an already saturated
   service, which slows it further and causes more timeouts: a retry
   storm.

3. The system is in a metastable failure: a vicious cycle where
   overload makes it less efficient, which keeps it overloaded. Even
   after the original trigger (high real traffic) is gone, the backlog
   and retries keep it saturated. Such a system may stay overloaded
   until it is rebooted or otherwise reset.

GRADING_RUBRIC:
- Must identify queueing as the reason for the non-linear increase
- Must identify client timeouts + retries as the source of extra load
- Must explain the self-sustaining cycle (overload → timeouts → retries
  → more overload)
- Bonus: using the terms "retry storm" and "metastable failure"
- Common misconception: "the servers got slower". No: the service time
  per request barely changed; the waiting time exploded
```

---

## 📖 The Reveal: Two Metrics, One Relationship

Kleppmann defines the two main performance metrics:

- **Response time**: the elapsed time from when a user makes a request until they receive the answer. Measured in seconds (or ms, or µs).
- **Throughput**: the number of requests per second, or the data volume per second, that the system processes. Measured in "somethings per second". For a given hardware allocation, there is a **maximum throughput**.

In the timeline case study, "posts per second" and "timeline writes per second" are throughput metrics; "time to load the home timeline" and "time until a post reaches followers" are response time metrics.

They are related through **queueing**:

```
response
  time
   │                                   │
   │                                  ╱
   │                                 ╱
   │                               ╱
   │                           _.-'
   │                    __..--'
   │___________....----'
   └───────────────────────────────────┴──► throughput
                                   max capacity
```

At low throughput, requests are served almost immediately. As throughput approaches capacity, each new request is more likely to find the CPU busy, and **queueing delays increase sharply**.

The book also states what each metric is *for*:

> The response time is usually what users care about the most, whereas the throughput determines the required computing resources (e.g., how many servers you need) and hence the cost.

---

## 📖 The Reveal: When an Overloaded System Won't Recover

The book describes exactly what happened at 10:20. A system close to overload can enter a vicious cycle: long queues → clients time out and **resend** → even more load. This is a **retry storm**, and the resulting state, where the system stays overloaded even after load drops, is a **metastable failure**. It has caused serious production outages.

Defenses mentioned in the book:

| Where | Technique | What it does |
|---|---|---|
| Client | **Exponential backoff** | Increase *and randomize* the wait between successive retries |
| Client | **Circuit breaker** / **token bucket** | Temporarily stop sending requests to a service that recently errored or timed out |
| Server | **Load shedding** | Detect approaching overload and proactively reject some requests |
| Server | **Backpressure** | Tell clients to slow down |
| Both | Queueing & load-balancing algorithms | The choice of algorithm affects how overload plays out |

---

## 🤔 YOUR TURN — Response Time Isn't One Thing

```
QUESTION_2:
Your checkout service logs say each request takes 40 ms of processing.
Users measure 900 ms from tapping "Pay" to seeing the confirmation.

Using precise terms, explain where the other 860 ms could have gone.
Why does the book say you should measure response times on the CLIENT
side?
```

```
CORRECT_ANSWER_2:
Terms (as the book uses them):
- Response time = what the client sees, including all delays anywhere.
- Service time = the time the service is actively processing (40 ms).
- Queueing delay = waiting for a CPU/thread before processing starts,
  or waiting for a network buffer before a response is sent.
- Latency = time when the request isn't being actively processed, e.g.,
  network latency (time travelling across the network).

The 860 ms is network latency in both directions + queueing delays
(before processing on the server, in load balancers, in outbound network
buffers) + delays from random events (GC pauses, TCP retransmission
after packet loss, context switches, page faults).

Measure on the client because queueing delay is not part of the service
time. A server-side timer that starts when your handler begins will
never see the time the request spent waiting in a queue. A few slow
requests can block subsequent fast ones (head-of-line blocking), and
only the client sees that.

GRADING_RUBRIC:
- Must distinguish response time from service time
- Must mention network latency and queueing delays
- Must explain that server-side measurements miss queueing time
- Bonus: naming head-of-line blocking
- Bonus: listing random delay sources (GC pause, packet loss + TCP
  retransmission, context switch, page fault)
- Common misconception: using "latency" and "response time" as exact
  synonyms (the book separates them)
```

---

## 🔑 Critical Concept: Latency vs. Response Time

The book uses these terms precisely (Figure 2-4):

```
client ──request──►  [ queue ]  [ service time ]  [ queue ] ──response──► client
        └─ network ─┘                                       └─ network ─┘
        latency                                               latency
|<──────────────────────── response time (what the client sees) ──────────────────────>|
```

- **Response time**: everything the client sees.
- **Service time**: active processing only.
- **Queueing delay**: waiting for a CPU, a thread, or a network buffer.
- **Latency**: catchall for time when the request is *latent*, not actively processed. **Network latency** is time spent travelling through the network.

**Head-of-line blocking**: a server can only process a few things in parallel (limited by CPU cores, for example), so a small number of slow requests can hold up the requests behind them. Those requests have fast service times but slow response times.

---

## 🧪 Checkpoint Quiz

### Q1: Which Metric?
```
QUESTION:
Classify each as a THROUGHPUT or RESPONSE TIME metric:
a) Kafka ingests 300 MB/s of events
b) The search page renders in 450 ms
c) The nightly batch job processes 2 TB per hour
d) A payment confirmation reaches the merchant 3 seconds after the
   customer pays
e) The API gateway handles 50,000 requests per second
```
```
CORRECT_ANSWER:
a) Throughput (data volume per second)
b) Response time
c) Throughput (data volume per unit of time)
d) Response time (end-to-end delay of one operation, like the book's
   "time until a post is delivered to followers")
e) Throughput

GRADING_RUBRIC:
- All five must be correct for full marks
- Key insight: throughput is "somethings per second"; response time is
  elapsed time for one request
- (d) is the trickiest: it's a delay for one event, so it's response time
```

### Q2: Breaking a Retry Storm
```
QUESTION:
Your mobile app retries a failed API call immediately, up to 5 times.
Explain why this is dangerous during an overload, and describe two
changes (one client-side, one server-side) that would help.
```
```
CORRECT_ANSWER:
Danger: during an overload, every timed-out request becomes up to 6
requests. Load multiplies exactly when the server has the least
capacity, causing a retry storm and possibly a metastable failure that
persists after the original spike.

Client-side (any one):
- Exponential backoff with randomization (jitter), so retries spread
  out instead of arriving in synchronized waves
- A circuit breaker or token bucket that stops sending requests to a
  service that has recently failed
- Fewer retries

Server-side (any one):
- Load shedding: reject excess requests early and cheaply (e.g., HTTP
  503) instead of queueing them until they time out
- Backpressure: tell clients to slow down

GRADING_RUBRIC:
- Must explain how retries multiply load during overload
- Must give one valid client-side technique
- Must give one valid server-side technique
- Bonus: explaining why randomization matters (avoid synchronized
  retries)
- Bonus: mentioning that rejecting quickly is cheaper than timing out
  slowly
```

### Q3: Cost vs. Experience
```
QUESTION:
Your CFO wants to cut infrastructure costs by running servers at 90%
average utilization instead of 50%. Using this module's concepts, what
would you tell them?
```
```
CORRECT_ANSWER:
Throughput determines cost, but users experience response time. Near
capacity, queueing delays rise sharply, so at 90% utilization response
times will be much higher and much more variable than at 50%. Any
spike would push the system over capacity, risking timeouts, retry
storms and metastable failure.

A reasonable answer: we can raise utilization somewhat, but only with
measured headroom for peaks, autoscaling or load shedding in place, and
an explicit response-time target (SLO) that we verify still holds.

GRADING_RUBRIC:
- Must connect throughput to cost and response time to user experience
- Must explain that response time grows non-linearly near capacity
- Must mention risk from spikes / lack of headroom
- Bonus: proposing to decide based on a response-time target rather
  than a utilization number
- Penalty: claiming response time stays constant until 100%
```

---

## 💡 Key Takeaway

> **Throughput decides what you pay; response time decides what users feel. Near capacity, queueing makes response times explode, and naive retries can turn a temporary overload into a metastable failure that outlasts the spike.**

---

## 🔗 What's Next

Response time isn't one number. It's a distribution. Next we learn how to describe it.

→ [Module 3: Percentiles & Tail Latency](./03-module-percentiles-tail-latency.md)
