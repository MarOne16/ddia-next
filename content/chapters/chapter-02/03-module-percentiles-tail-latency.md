---
book_pages: "40-41"
pdf_pages: "64-65"
---

# Module 3: Percentiles & Tail Latency

## 🎯 Learning Objective
Describe response time as a distribution, use the median and high percentiles (p95, p99, p999) instead of the mean, and explain why tail latencies matter to the business.

---

## 🎭 Situation: "Our Average Is Great"

You're on the platform team of an online bookstore. The monthly ops review shows the order-history API's dashboard:

> **Average response time: 120 ms** ✅

At the same meeting, the customer success lead reads complaints aloud:

> *"Our biggest B2B customers (libraries and universities) say the order history page 'takes forever', sometimes 4 or 5 seconds. These accounts have thousands of orders. They're 3% of our customers and 40% of our revenue."*

Here are the raw response times of 20 sampled requests (in ms), sorted:

```
45 50 52 55 58 60 62 63 65 68 70 72 75 80 85 90 110 160 450 4,200
```

---

## 🤔 YOUR TURN — Read the Distribution

```
QUESTION_1:
Using the 20 sampled values above:
1. Compute the mean and the median.
2. Roughly what is the 95th percentile (p95)? What does it mean in
   plain words?
3. Why is the average a misleading way to answer "are customers having
   a good experience"?
4. Why might the slowest requests belong to the MOST valuable customers?
```

```
CORRECT_ANSWER_1:
1. Sum = 5,970 ms → mean ≈ 299 ms (not 120 ms; the sample includes the
   4.2 s outlier). Median (p50) = average of the 10th and 11th values =
   (68 + 70) / 2 = 69 ms.

2. p95 ≈ 450 ms (19 of the 20 requests take 450 ms or less; 1 in 20
   takes longer). In plain words: 95 out of 100 requests are faster than
   this, and 5 out of 100 are this slow or slower.

3. The mean doesn't tell you how many users actually experienced that
   delay. A single 4.2 s outlier pulls it up, while hiding that most
   requests are ~70 ms and a few are terrible. No user actually
   experienced "299 ms".

4. Customers with the slowest requests often have the most data on
   their accounts (thousands of orders), and that's often because
   they've bought the most. Amazon uses exactly this reasoning to set
   targets at the 99.9th percentile.

GRADING_RUBRIC:
- Mean ≈ 299 ms and median ≈ 69 ms (accept small rounding differences)
- p95 roughly 450 ms with a correct plain-language interpretation
- Must explain that the mean doesn't describe what a typical user
  experiences
- Must connect slow requests to accounts with more data → more valuable
  customers
- Bonus: mentioning the Amazon p999 example
- Common mistake: describing p95 as "95% of the max"
```

---

## 📖 The Reveal: Think in Distributions

Because the same request can take very different amounts of time, Kleppmann says response time should be treated **not as a single number but as a distribution of values**.

- **Mean (average)**: sum divided by count. Useful for estimating throughput limits, but "not a very good metric if you want to know your 'typical' response time, because it doesn't tell you how many users actually experienced that delay."
- **Median (p50)**: sort from fastest to slowest; the halfway point. If the median is 200 ms, half the requests return in under 200 ms. Good for "how long do users typically wait?"
- **High percentiles (p95, p99, p999)**: how bad your outliers are. If p95 is 1.5 s, then 5 in 100 requests take 1.5 s or more.

High percentiles are also called **tail latencies**. Variation in network delay specifically is called **jitter**.

```
 count
   │ ▇
   │ ▇▇
   │ ▇▇▇
   │ ▇▇▇▇▇
   │ ▇▇▇▇▇▇▇▇▁▁▁   ▁        ▁                    ▁
   └──┬───────────┬─────────┬────────────────────┬────► response time
     p50         p95       p99                  p999
     "typical"   └──────────── the tail ──────────┘
```

---

## 🔑 Critical Concept: Why the Tail Matters

> Amazon describes response time requirements for internal services in terms of the 99.9th percentile, even though this affects only 1 in 1,000 requests.

Why go that far? Because **the customers with the slowest requests are often those with the most data on their accounts**: the ones who've made the most purchases, the most valuable customers.

But there's a limit. Amazon found that optimizing the **99.99th percentile** (1 in 10,000) was too expensive for the benefit. Very high percentiles are easily affected by **random events outside your control** (GC pauses, packet loss, a noisy neighbor), and the returns diminish.

So picking a percentile is itself a **trade-off**: high enough to protect important users, not so high that you spend your budget fighting randomness.

---

## 🤔 YOUR TURN — Should We Care About Speed?

```
QUESTION_2:
A product manager quotes a famous stat: "Akamai showed a 100 ms slowdown
cuts e-commerce conversion by 7%!" and uses it to justify a 6-month
performance project.

What does the book say about this study and about latency statistics in
general? How should the team actually decide whether the project is
worth it?
```

```
CORRECT_ANSWER_2:
The book says it's surprisingly hard to find reliable data on how
latency affects user behavior, and some often-cited statistics are
unreliable:
- The Akamai study claims a 100 ms increase reduced conversion by up to
  7%, but the same study shows very fast pages also correlate with LOWER
  conversion, because the fastest pages are often empty ones like 404
  errors. It doesn't separate page content from load time, so its
  results are probably not meaningful.
- Google's 2006 claim (400 → 900 ms linked to a 20% drop in traffic) is
  contrasted with a 2009 Google study finding a 400 ms increase caused
  only 0.6% fewer searches per day.
- More careful studies exist: Yahoo compared fast vs slow search results
  while controlling for result quality and found 20–30% more clicks
  when the difference was 1.25 s or more. Bing found a two-second
  slowdown reduced ad revenue by 4.3%.

How to decide: run your own controlled experiment (e.g., deliberately
add latency for a random sample of users, or A/B test the improvement)
that holds content constant, and measure your own business metrics. Look
at the percentiles that the affected users actually experience.

GRADING_RUBRIC:
- Must say that commonly cited latency stats are often unreliable
- Must explain the Akamai flaw (fast pages are often empty/error pages;
  content not controlled)
- Must propose measuring with a controlled experiment in their own
  context
- Bonus: citing the Google 2006 vs 2009 discrepancy or the Yahoo study
  controlling for result quality
- Key insight: correlation between speed and revenue is confounded by
  content
```

---

## 🧪 Checkpoint Quiz

### Q1: Interpreting Percentiles
```
QUESTION:
A dashboard shows: p50 = 80 ms, p99 = 2.1 s, p999 = 9 s, for a service
handling 5,000 requests/second. How many requests per second are slower
than 2.1 s? How many per hour are slower than 9 s? Is this a problem?
```
```
CORRECT_ANSWER:
- Slower than p99 (2.1 s): 1% of 5,000 = 50 requests per second.
- Slower than p999 (9 s): 0.1% of 5,000 = 5 per second = 18,000 per
  hour.

Whether it's a problem depends on who those requests belong to and on
the target. 18,000 requests per hour taking over 9 seconds is a lot of
unhappy users, and if they correlate with heavy (valuable) accounts,
it's likely a business problem. The gap between p50 (80 ms) and p99
(2.1 s) also suggests queueing or an expensive code path for certain
accounts.

GRADING_RUBRIC:
- 50 req/s above p99 and ~18,000/hour above p999
- Must explain that "only 0.1%" can be a large absolute number at scale
- Must say whether it's a problem depends on who's affected / the SLO
- Bonus: hypothesizing causes for the wide p50–p99 gap (queueing,
  large accounts, GC)
```

### Q2: Mean vs. Median
```
QUESTION:
Give one situation where the MEAN response time is the right metric to
use, and one where the MEDIAN is better.
```
```
CORRECT_ANSWER:
- Mean: estimating throughput limits / capacity. If each request takes
  on average 20 ms of CPU, a single core can handle about 50 requests
  per second. The book notes the mean is useful for estimating
  throughput limits.
- Median: knowing how long users typically wait, e.g., reporting the
  "typical" page load time. The median tells you that half the
  requests were faster than this value.

GRADING_RUBRIC:
- Mean: capacity / throughput estimation
- Median: typical user experience
- Must justify each choice
```

### Q3: The 99.99th Percentile
```
QUESTION:
Your team wants to set a target for the 99.99th percentile of a
user-facing API. Give one argument for and two arguments against.
```
```
CORRECT_ANSWER:
For: if the slowest requests come from your most valuable customers, or
if a request fans out to many backends, even rare slow calls hurt many
users.

Against:
1. Very high percentiles are dominated by random events outside your
   control (GC pauses, packet loss and TCP retransmission, context
   switches, hardware hiccups), so they're hard and expensive to
   improve.
2. Diminishing returns: Amazon found optimizing p9999 too expensive for
   the benefit.
3. (also acceptable) You need a lot of data to measure p9999 reliably;
   with low traffic it's noisy.

GRADING_RUBRIC:
- One valid argument for
- Two valid arguments against, including randomness/cost
- Bonus: citing Amazon's decision to stop at p999
```

---

## 💡 Key Takeaway

> **Response time is a distribution, not a number: use the median for the typical experience and high percentiles (p95, p99, p999) for the tail, because the slowest requests often belong to your most valuable users, though chasing p9999 usually costs more than it returns.**

---

## 🔗 What's Next

Percentiles become most important when you combine them: in fan-out requests, and in the targets you promise to others.

→ [Module 4: SLOs, SLAs & Measuring Latency in Practice](./04-module-slos-slas.md)
