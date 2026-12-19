---
book_pages: "33-36"
pdf_pages: "57-60"
---

# Module 1: Case Study: Social Network Home Timelines

## 🎯 Learning Objective
Use the book's social network case study to see how load numbers drive architecture, and understand the trade-off behind **materialization**: doing more work on writes so that reads become cheap.

---

## 🎭 Situation: The Timeline Is Melting

You've joined the backend team of a social network in the style of X (formerly Twitter). Users post short messages and follow each other. Here are the numbers the data team gave you, the same ones Kleppmann uses in the book:

- **500 million posts per day**, about **5,800 posts per second** on average
- Spikes up to **150,000 posts per second** during big events
- The average user **follows 200 people** and **has 200 followers**
- But the range is huge: most people have a handful of followers, and a few celebrities have **over 100 million**
- At peak, **10 million users** are online at the same time

Today, everything lives in a relational database with three tables: `users`, `posts` and `follows`. The home timeline is computed with this query:

```sql
SELECT posts.*, users.* FROM posts
  JOIN follows ON posts.sender_id = follows.followee_id
  JOIN users   ON posts.sender_id = users.id
  WHERE follows.follower_id = current_user
  ORDER BY posts.timestamp DESC
  LIMIT 1000
```

The product manager says:

> *"Posts need to show up in followers' timelines within five seconds. Right now the mobile app just re-runs the timeline query every five seconds while the app is open. The database team says it's on fire. Can you fix it?"*

---

## 🤔 YOUR TURN — Do the Math

```
QUESTION_1:
Using the numbers above, estimate the load created by the current design
(every online client re-runs the timeline query every 5 seconds).

1. How many timeline queries per second does the database receive?
2. Each query has to fetch recent posts from each followed account and
   merge them. How many per-account post lookups per second is that?
3. Which users make this query especially expensive, and why?

Show your arithmetic.
```

```
CORRECT_ANSWER_1:
1. 10,000,000 online users / 5 seconds = 2,000,000 timeline queries per
   second.

2. Each query looks up recent posts for ~200 followed accounts:
   2,000,000 × 200 = 400,000,000 lookups per second. And that's the
   average case.

3. Users who follow tens of thousands of accounts. For them, a single
   query must fetch and merge posts from tens of thousands of senders,
   which is very expensive and hard to make fast.

The deeper problem is that almost all of this work is wasted: most of the
time, nothing has changed since the last poll five seconds ago.

GRADING_RUBRIC:
- Must arrive at ~2 million queries/second (10M / 5s)
- Must arrive at ~400 million lookups/second (2M × 200)
- Must identify users who follow many accounts as the expensive case
- Key insight: polling repeats the same expensive computation even when
  nothing changed
- Bonus: noting that polling less often reduces load but breaks the
  "visible within 5 seconds" requirement
- Common mistake: using posts/second (5,800) instead of online users to
  compute the read load
```

---

## 📖 The Reveal: Polling an Expensive Query Doesn't Scale

Kleppmann walks through exactly this calculation. With 10 million users polling every five seconds, the database must run **2 million timeline queries per second**, each merging posts from about 200 accounts: **400 million lookups per second**. Polling less often helps a bit, but it's still "a lot", and some users follow tens of thousands of accounts.

The book proposes two changes:

1. **Push instead of poll**: the server actively pushes new posts to followers who are online.
2. **Precompute the answer**: store each user's home timeline so that a request can be served from a cache.

---

## 🤔 YOUR TURN — Redesign It

```
QUESTION_2:
You decide to precompute each user's home timeline: a per-user data
structure holding recent posts from the accounts they follow.

1. Describe what has to happen every time a user makes a post.
2. With 5,800 posts/second and an average of 200 followers per poster,
   how many timeline writes per second does this create? Compare it to
   the 400 million lookups/second from the polling design.
3. What happens during a spike to 150,000 posts/second? Does it break
   the "timelines load fast" requirement?
```

```
CORRECT_ANSWER_2:
1. When a user posts, we look up all their followers and insert the post
   into each follower's home timeline, like delivering a letter to
   every mailbox. Online followers can be notified via the stream of
   posts added to their timeline.

2. 5,800 × 200 ≈ 1.16 million timeline writes per second. That's a lot,
   but it's far less than 400 million lookups per second, roughly 350×
   less work.

3. During a spike we don't have to deliver immediately. We can enqueue
   the timeline deliveries and accept that posts take a bit longer to
   appear in followers' timelines. Reading timelines stays fast,
   because reads are served from the precomputed cache. The spike
   delays freshness; it doesn't slow down reads.

GRADING_RUBRIC:
- Must describe writing the post into every follower's timeline
- Must compute ~1.16 million writes/second (5,800 × 200), "just over 1
  million"
- Must state this is much less than 400 million lookups/second
- Must explain that spikes can be absorbed by a queue, delaying delivery
  rather than slowing reads
- Key insight: we moved work from read time to write time
- Bonus: using the term "fan-out"
- Bonus: noting the five-second freshness target may temporarily be
  missed during spikes, and that this is a deliberate trade-off
```

---

## 📖 The Reveal: Fan-Out and Materialization

When one incoming request causes many downstream requests, the factor by which requests multiply is called the **fan-out**. Here, one post fans out to ~200 timeline writes.

```
            ┌─────────────┐
 new post ─►│  fan-out    │──► timeline of follower 1
            │  service    │──► timeline of follower 2
            │             │──► ...
            └─────────────┘──► timeline of follower 200
                 (queue absorbs spikes)
```

Precomputing and continuously updating the result of a query is called **materialization**, and the timeline cache is a **materialized view**. Kleppmann's framing of the trade-off is the key idea of this module:

> The materialized view speeds up reads, but in return we have to do more work on writes.

The home timeline is **derived data** (Chapter 1's vocabulary): the posts and follows tables remain the system of record, and the timelines can always be rebuilt from them.

---

## 🔑 Critical Concept: The Extreme Cases

The cost of writes is modest *for most users*. The book points out two extreme cases that dominate the design:

| Extreme case | Problem | Book's approach |
|---|---|---|
| A user follows a huge number of very active accounts | Their timeline receives a very high rate of writes | They can't read everything anyway, so it's OK to **drop some writes** and show a sample |
| A celebrity with millions of followers posts | One post fans out to millions of timelines | Dropping writes is **not** OK. Store celebrity posts **separately** and **merge them in at read time** |

The second case is a **hybrid**: fan-out on write for normal users, fan-out on read for celebrities. Even with such optimizations, Kleppmann notes, handling celebrities "can require a lot of infrastructure".

The lesson goes beyond social networks: **averages hide the cases that drive your architecture.** "The average user has 200 followers" is true and nearly useless for designing celebrity posts.

---

## 🤔 YOUR TURN — Draw the Line

```
QUESTION_3:
Your platform uses the hybrid approach: normal posts are fanned out on
write, celebrity posts are stored separately and merged at read time.

1. How would you decide who counts as a "celebrity"? Propose a concrete
   rule.
2. What new cost does the merge add to reading a timeline?
3. A user follows 40 celebrities. What does that do to their timeline
   reads?
```

```
CORRECT_ANSWER_3:
1. A threshold on follower count (e.g., more than 1 million followers,
   or a threshold tuned so that fan-out cost per post stays below a
   target). Good answers base the threshold on measured cost: the
   point where fan-out on write becomes more expensive than merging at
   read time for that account's followers. The rule may also consider
   how often the account posts.

2. Each timeline read now has to fetch recent posts from every
   celebrity the user follows and merge them with the precomputed
   timeline. Reads get more expensive and slower again, though only
   for the celebrity part.

3. That user's reads require 40 extra lookups plus a merge. It's the
   same problem as the polling design, at a smaller scale. Possible
   mitigations: cache each celebrity's recent posts (they are read by
   millions, so the cache hit rate is excellent), or cap the number of
   celebrity sources merged per read.

GRADING_RUBRIC:
- Must propose a concrete, measurable threshold (follower count or
  fan-out cost)
- Must recognize that merging moves work back to read time
- Must recognize that users following many celebrities pay more on read
- Key insight: the hybrid approach balances write cost vs read cost per
  account; there is no free lunch
- Bonus: caching celebrity posts, since they're read by many users
- Bonus: mentioning posting frequency as well as follower count
```

---

## 🧪 Checkpoint Quiz

### Q1: Fan-Out
```
QUESTION:
Define "fan-out" in your own words and give an example from a system
other than a social network.
```
```
CORRECT_ANSWER:
Fan-out is the factor by which the number of requests increases when one
initial request results in several downstream requests being carried
out. In the case study, one post leads to ~200 timeline writes.

Other examples:
- A search query sent to 50 index shards (fan-out of 50)
- A group chat message delivered to 500 members' inboxes
- A product page request calling 30 backend services (pricing,
  inventory, reviews, recommendations…)

GRADING_RUBRIC:
- Must define fan-out as one request causing multiple downstream
  requests (a multiplication factor)
- Must give a valid example outside social networks
- Bonus: noting that fan-out multiplies load and also exposure to slow
  responses (a preview of tail latency amplification)
```

### Q2: When Materialization Is the Wrong Choice
```
QUESTION:
Materializing timelines worked because reads vastly outnumber writes.
Describe a workload where materializing a query result would be a BAD
idea, and explain why.
```
```
CORRECT_ANSWER:
Materialization is a bad idea when writes are frequent and the
materialized result is rarely read. Examples:
- An audit log that receives millions of events per second but is
  queried by a compliance officer once a month: precomputing views on
  every write wastes work; computing at read time is fine.
- A rarely used admin report whose inputs change constantly.
- Ad hoc analytical queries where you can't know in advance which
  results to precompute.

The rule of thumb: materialize when the read rate × cost of computing
on read is much larger than the write rate × fan-out cost of updating
the view.

GRADING_RUBRIC:
- Must identify the write-heavy / rarely-read condition
- Must give a concrete example
- Key insight: materialization shifts cost from reads to writes, so it
  only pays off when reads dominate
- Bonus: noting that materialized views also need storage and can be
  stale
```

### Q3: Spikes and Queues
```
QUESTION:
During a big sporting event, posts spike from 5,800/s to 150,000/s. With
fan-out on write and a queue in front of the timeline writers, what do
users experience? What would they experience with the original polling
design?
```
```
CORRECT_ANSWER:
With fan-out on write + queue:
- Timeline reads stay fast, since they're served from the precomputed
  cache.
- New posts take longer to appear (the queue backs up), so freshness
  degrades temporarily.
- The system catches up after the spike.

With the polling design:
- Every timeline read does the merge, and there are far more recent
  posts to merge, so each query becomes more expensive, on top of 2
  million queries per second.
- The database is overloaded, reads slow down or time out, and clients
  retrying make it worse.

GRADING_RUBRIC:
- Must state that reads stay fast but delivery is delayed in the
  fan-out design
- Must state that the polling design degrades read performance for
  everyone
- Key insight: a queue lets you trade freshness for availability during
  spikes
- Bonus: mentioning that client retries could make the polling design's
  overload worse (preview of Module 2)
```

---

## 💡 Key Takeaway

> **Materialization moves work from read time to write time: precomputing home timelines turns 400 million lookups per second into about 1 million writes per second, but the extreme cases (users with millions of followers) dominate the design and often need a hybrid approach.**

---

## 🔗 What's Next

The case study used words like "posts per second" and "time to load the timeline". Let's make those terms precise.

→ [Module 2: Throughput, Response Time & Overload](./02-module-throughput-response-time.md)
