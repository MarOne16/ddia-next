---
book_pages: "25-27"
pdf_pages: "25-27"
---

# Module 1: The Anatomy of Data-Intensive Applications

## 🎯 Learning Objective
Understand the 5 fundamental building blocks of any data-intensive application and recognize which building block solves which problem.

---

## 🎭 Situation: Your First Day as CTO

You just joined a fast-growing e-commerce startup as the new CTO. The CEO pulls you aside:

> *"We have 50,000 daily active users. They browse products, place orders, search for items, and we send them recommendation emails every morning based on their browsing history. Our system is a mess — everything runs on a single PostgreSQL database and it's falling apart. I need you to redesign the architecture. What systems do we need?"*

---

## 🤔 YOUR TURN — Before reading further

```
QUESTION_1:
Think about this e-commerce application. List all the different types of 
data operations happening:
- Browsing products (what kind of data access?)
- Placing orders (what kind of data access?)
- Searching for items (what kind of data access?)
- Morning recommendation emails (what kind of data access?)
- Product page load speed (what problem does this solve?)

For each one, what kind of system would be best suited?
Write your answers before scrolling down.
```

```
CORRECT_ANSWER_1:
- Browsing products → DATABASE (reading product records by ID/category)
- Placing orders → DATABASE (writing order records, updating inventory)
- Searching for items → SEARCH INDEX (full-text search, filtering, faceting)
- Morning recommendation emails → BATCH PROCESSING (periodically crunching 
  browsing history to generate recommendations)
- Product page load speed → CACHE (storing frequently accessed product data 
  in memory for fast retrieval)

Additionally, if we want real-time features (e.g., "3 people are viewing 
this item right now"), we'd need STREAM PROCESSING.

GRADING_RUBRIC:
- Award points for identifying at least 3 distinct system types
- Key insight: a single database CANNOT efficiently serve all these patterns
- Bonus: mentioning that search requires inverted indexes, not B-trees
- Bonus: recognizing batch vs. stream distinction
- Common misconception: "PostgreSQL can do full-text search" — yes, but 
  dedicated search engines like Elasticsearch handle faceting, ranking, 
  and typo tolerance much better at scale
```

---

## 📖 The Reveal: Five Building Blocks

Kleppmann identifies **five standard building blocks** that data-intensive applications are composed of:

![The five building blocks of data-intensive applications](./assets/data_system_building_blocks.png)

### 1. 🗄️ Databases
**Purpose:** Store data so you (or another application) can find it again later.

*In our e-commerce example:* The product catalog, user accounts, order history — the "source of truth" for all business data.

### 2. ⚡ Caches
**Purpose:** Remember the result of an expensive operation to speed up reads.

*In our e-commerce example:* When 10,000 users hit the homepage simultaneously, you don't want to query the database for the "Top 10 Products" list every single time. A cache (like Redis) stores the result and serves it in microseconds.

### 3. 🔍 Search Indexes
**Purpose:** Allow users to search data by keyword or filter it in various ways.

*In our e-commerce example:* When a user types "blue running shoes size 42", you need an inverted index that can handle full-text search, facets (color, size, brand), and fuzzy matching.

### 4. 📡 Stream Processing
**Purpose:** Handle events and data changes as soon as they occur.

*In our e-commerce example:* When a user adds an item to their cart, you might want to immediately update their recommendations, trigger an abandoned-cart email if they leave, or update the "trending products" feed in real-time.

### 5. ⏰ Batch Processing
**Purpose:** Periodically crunch a large amount of accumulated data.

*In our e-commerce example:* Every morning at 3 AM, process all yesterday's browsing data to generate personalized recommendation emails for each user.

---

## 🤔 YOUR TURN — Deeper Thinking

```
QUESTION_2:
You're building a social media platform (think Twitter/X). Map each of 
these features to the building block(s) you'd need:

a) User posts a tweet → which building block(s)?

b) User searches for tweets about "AI" → which building block(s)?

c) User sees their timeline (tweets from people they follow) → which building block(s)?

d) The "Trending Topics" sidebar → which building block(s)?

e) "You might like to follow..." recommendations → which building block(s)?

Explain your reasoning for each.
```

```
CORRECT_ANSWER_2:
a) User posts a tweet → DATABASE (store the tweet) + STREAM PROCESSING 
   (fan out the tweet to followers' timelines in real-time, update search 
   index, update trending counts)

b) User searches for tweets about "AI" → SEARCH INDEX (full-text search 
   with ranking by recency and engagement)

c) User sees their timeline → CACHE (pre-computed timeline stored in memory 
   for fast reads) + DATABASE (fallback for cache misses)

d) "Trending Topics" sidebar → STREAM PROCESSING (real-time counting of 
   hashtag frequency over sliding time windows) + CACHE (store current 
   trending list)

e) "You might like to follow..." → BATCH PROCESSING (nightly job analyzing 
   social graph and engagement patterns) OR STREAM PROCESSING (update 
   recommendations as user behavior changes)

GRADING_RUBRIC:
- Key insight: Most features require MULTIPLE building blocks working together
- The timeline is the classic example: it uses database + cache + stream processing
- Trending topics require stream processing because they change in real-time
- Recommendations can be batch OR stream depending on latency requirements
- Common misconception: thinking a single database handles everything
- Bonus: mentioning "fan-out" for tweet distribution
```

---

## 🔑 Critical Concept: The Glue Problem

Here's what Kleppmann emphasizes that many engineers miss:

> The real challenge isn't choosing individual building blocks — it's **gluing them together** with application code.

When you have a database AND a cache AND a search index, you need to keep them all in sync. When a product's price changes in the database:
- The cache needs to be invalidated or updated
- The search index needs to be re-indexed
- Any batch-computed reports become stale

**This is the "data integration" problem, and it's the central theme of this entire book.**

---

## 🤔 YOUR TURN — The Integration Challenge

```
QUESTION_3:
A user changes their username on your social media platform. List every 
system that needs to be updated and what could go wrong if any of them 
is missed or delayed.

Think about: What happens if the cache still shows the old username? 
What if the search index hasn't been updated? What if yesterday's batch 
recommendation was generated with the old username?
```

```
CORRECT_ANSWER_3:
Systems that need updating:
1. DATABASE: Update the users table (this is the source of truth)
2. CACHE: Invalidate/update any cached user profiles, timelines showing 
   this user's posts, follower lists
3. SEARCH INDEX: Re-index all posts by this user so searches show the 
   new username
4. STREAM PROCESSING: Emit a "username_changed" event so downstream 
   systems can react
5. Any DERIVED/DENORMALIZED data: If tweets store the author's username 
   (denormalized), those need updating too

What could go wrong:
- Cache shows old username → User sees their old name on some pages but 
  new name on others (inconsistency)
- Search index not updated → Searching for the new username returns no 
  results; old username still shows results
- Batch job used old username → Recommendation emails address the user 
  by their old name (embarrassing but not critical)
- Denormalized data not updated → Other users see the old username on 
  past interactions

The fundamental tension: you want consistency (everything updated at once) 
but in a distributed system, updates propagate at different speeds.

GRADING_RUBRIC:
- Must identify at least 3 systems that need updating
- Must describe at least 2 concrete failure scenarios
- Key insight: this is a DATA CONSISTENCY problem across multiple systems
- Bonus: mentioning eventual consistency as the practical reality
- Bonus: mentioning the event-driven approach (emit an event, let each 
  system consume it)
```

---

## 🧪 Checkpoint Quiz

### Q1: Data-Intensive vs. Compute-Intensive
```
QUESTION:
What is the key difference between a "data-intensive" and a 
"compute-intensive" application? Give one example of each.
```
```
CORRECT_ANSWER:
- DATA-INTENSIVE: The primary challenge is the volume, complexity, and 
  speed of change of data (storage, retrieval, consistency). 
  Example: Netflix (serving millions of users, personalization, catalog 
  management, streaming history).

- COMPUTE-INTENSIVE: The primary challenge is raw CPU processing power 
  (parallel computation). Example: Weather forecasting (solving complex 
  mathematical equations across a grid of atmospheric data points).

The distinction matters because data-intensive apps worry about storage, 
caching, consistency, and availability, while compute-intensive apps 
worry about parallelizing a single large computation.

GRADING_RUBRIC:
- Must define both terms correctly
- Must give a reasonable example for each
- Common misconception: "Big data = compute-intensive" — No! Big data 
  is usually data-intensive
```

### Q2: Frontend vs. Backend
```
QUESTION:
Kleppmann says the "greatest data infrastructure challenges commonly lie 
in the backend." Why? What makes the backend fundamentally harder than 
the frontend from a data perspective?
```
```
CORRECT_ANSWER:
The frontend only needs to handle ONE user's data at a time. The backend 
manages data on behalf of ALL users simultaneously. This means the backend 
must deal with:
- Concurrency (multiple users reading/writing at the same time)
- Consistency (ensuring all users see coherent data)
- Availability (the service must be up for all users)
- Scale (data grows with the number of users)
- Durability (data must not be lost)

A frontend can afford to be stateless (it forgets everything after each 
page load), but the backend must persist state across all requests.

GRADING_RUBRIC:
- Must identify the "one user vs all users" distinction
- Must mention at least 2 of: concurrency, consistency, availability, scale
- Bonus: mentioning that the backend is typically stateless (application 
  code), with state pushed into the data infrastructure
```

### Q3: Matching Exercise
```
QUESTION:
Match each real-world feature to its primary building block:

1. Google's autocomplete suggestions as you type
2. Your bank showing your account balance
3. Spotify's "Wrapped" (yearly listening summary)
4. Amazon showing "Only 3 left in stock!"
5. Gmail's spam filter

Options: Database, Cache, Search Index, Stream Processing, Batch Processing
```
```
CORRECT_ANSWER:
1. Google autocomplete → SEARCH INDEX (prefix matching on a pre-built index)
   + CACHE (frequently typed queries are cached)
2. Bank account balance → DATABASE (point query: look up balance by account ID)
3. Spotify Wrapped → BATCH PROCESSING (annual aggregation of all listening data)
4. "Only 3 left in stock!" → DATABASE (current inventory count) 
   OR STREAM PROCESSING (if updated in real-time as orders come in)
   + CACHE (to avoid hitting the DB on every page view)
5. Gmail spam filter → BATCH PROCESSING (training the ML model on labeled data)
   + STREAM PROCESSING (applying the model in real-time to incoming emails)

GRADING_RUBRIC:
- Accept any reasonable mapping with good justification
- Items 4 and 5 legitimately involve multiple building blocks — award 
  bonus for recognizing this
- Key insight: real features almost always combine multiple building blocks
- Common misconception: thinking caches are only for web pages
```

---

## 💡 Key Takeaway

> **Any data-intensive application, no matter how complex, can be decomposed into five building blocks: databases, caches, search indexes, stream processing, and batch processing. The real engineering challenge is not choosing these blocks — it's integrating them and keeping them consistent.**

---

## 🔗 What's Next

Now that you know the building blocks, let's explore the first major trade-off: why can't we just use one system for everything?

→ [Module 2: Operational vs. Analytical Systems](./02-module-operational-vs-analytical.md)
