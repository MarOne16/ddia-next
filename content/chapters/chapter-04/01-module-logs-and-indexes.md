---
book_pages: "115-119"
pdf_pages: "139-143"
---

# Module 1: Logs, Indexes & the Write Trade-Off

## 🎯 Learning Objective
Understand why appending to a log is the fastest possible write, why reads then need an index, and why every index you add makes writes slower. Then see what a simple in-memory hash index can and can't do.

---

## 🎭 Situation: The Index-Everything Proposal

You run the backend of a ride-hailing app. The `trips` table in PostgreSQL takes **4,000 inserts per second** at peak and has 22 columns. Last week a support dashboard query ran for 40 seconds because it filtered on a column with no index.

A colleague opens a pull request:

> *"Let's just put an index on all 22 columns. Disk is cheap, and we'll never have a slow query again."*

Your tech lead tags you as reviewer and asks for a short, reasoned reply.

---

## 🤔 YOUR TURN — Review the Pull Request

```
QUESTION_1:
1. What exactly is an index, in relation to the table's primary data?
   Does adding or dropping one change what the table contains?
2. Why will 22 indexes hurt this particular table? Be specific about
   what happens on each insert.
3. Why don't databases index every column by default? Who is expected
   to choose the indexes, and based on what?
4. What would you suggest instead?
```

```
CORRECT_ANSWER_1:
1. An index is an additional structure derived from the primary data,
   organized (for example sorted by a key) so that the data you want
   can be found quickly. Adding or removing an index doesn't change the
   contents of the database; it only changes query performance.

2. Every index has to be updated every time data is written. With 22
   indexes, each of the 4,000 inserts per second also performs 22 index
   updates, which costs extra disk writes, disk space and latency. Writes
   are the table's main workload, so slowing them down is the costliest
   trade-off here. Appending the row alone is the cheapest possible write
   and is hard to beat.

3. Because of that trade-off: well-chosen indexes speed up reads, but
   each one consumes disk space and slows writes, sometimes
   substantially. So databases leave the choice to the application
   developer or administrator, who knows the application's typical query
   patterns and can pick the indexes with the biggest benefit for the
   least write overhead.

4. Look at the actual slow queries (e.g., the support dashboard), add an
   index only on the columns those queries filter or sort on (possibly a
   multicolumn index), and measure write latency before and after.
   Dashboards that scan a lot of data might belong in an analytics
   system rather than the OLTP database.

GRADING_RUBRIC:
- Must define an index as a derived structure that affects only
  performance, not content
- Must explain that every index must be updated on every write, so
  writes slow down and disk use grows
- Must state that indexes are chosen manually from knowledge of the
  query patterns
- Must propose indexing based on real queries
- Common misconception: "indexes only cost disk space" (they also cost
  write throughput)
- Bonus: suggesting that analytical dashboards may belong in a separate
  analytics system
```

---

## 📖 The Reveal: The World's Simplest Database

The book opens with a key-value store made of two bash functions:

```bash
#!/bin/bash
db_set () {
    echo "$1,$2" >> database
}
db_get () {
    grep "^$1," database | sed -e "s/^$1,//" | tail -n 1
}
```

`db_set` **appends** a line to a file. Updating a key doesn't overwrite anything; it appends a new line, which is why `db_get` takes the *last* match (`tail -n 1`):

```
$ cat database
12,{"name":"London","attractions":["Big Ben","London Eye"]}
42,{"name":"San Francisco","attractions":["Golden Gate Bridge"]}
42,{"name":"San Francisco","attractions":["Exploratorium"]}
```

Writes perform well, because appending to a file is very efficient. Many real databases use the same idea internally: a **log**, meaning an append-only sequence of records on disk. (In this book "log" doesn't mean human-readable application logs. It can be binary and meant only for the database itself.) Real systems also have to handle concurrent writes, reclaim space so the log doesn't grow forever, and deal with partly written records after a crash.

Reads are the problem. `db_get` scans the whole file, so a lookup costs **O(n)**: double the records and every lookup takes twice as long.

---

## 🔑 Critical Concept: The Index Trade-Off

To find data quickly you need an **index**: an *additional structure derived from the primary data*, laid out (for example, sorted by key) so the data you want is quick to locate. If you search the same data in several ways, you may need several indexes.

> **Well-chosen indexes speed up read queries, but every index consumes additional disk space and slows down writes, sometimes substantially.**

For writes, nothing beats a plain append, and every index adds work to every write. That's why databases don't index everything by default. *You* choose the indexes, based on your application's typical query patterns.

---

## 🤔 YOUR TURN — A Hash Index for the Log

```
QUESTION_2:
You keep the append-only file but want fast reads. You decide to keep a
hash map in memory that maps every key to the byte offset of its most
recent value in the file.

1. Describe what happens on a write and on a read.
2. Your service stores 2 billion keys and restarts after a deploy.
   What problem do you hit?
3. Name two more problems with this design.
4. A product manager asks for "all trips with IDs between 10000 and
   19999". How does the hash index handle that?
```

```
CORRECT_ANSWER_2:
1. Write: append the key-value pair to the file and update the hash map
   with the offset you just wrote. Read: look up the key's offset in the
   hash map, seek to that position in the file and read the value. If
   that part of the file is in the filesystem cache, no disk I/O is
   needed.

2. The hash map isn't persisted, so on restart it must be rebuilt, for
   example by scanning the entire log to find the latest offset of each
   key. With 2 billion keys that makes restarts slow. Also, the whole
   hash table must fit in memory, which 2 billion keys may not.

3. (Any two) Disk space occupied by old, overwritten entries is never
   freed, so you can run out of disk. The hash table must fit in RAM;
   an on-disk hash map is hard to make fast (lots of random I/O,
   expensive to grow when full, fiddly collision handling). Range
   queries are inefficient.

4. Badly: a hash map has no ordering, so you have to look up each of the
   10,000 keys individually. You can't scan a key range.

GRADING_RUBRIC:
- Must describe append + update the map on write, and lookup + seek on
  read
- Must identify slow restarts because the map isn't persisted
- Must name two more problems among: unreclaimed disk space, memory
  limit, on-disk hash maps being hard, range queries
- Must explain why range queries require one lookup per key
- Bonus: noting that reads may need no disk I/O when the page is cached
```

---

## 📖 The Reveal: Why Hash Indexes Aren't the Default

The in-memory hash index is a big improvement on scanning, but the book lists four problems:

| Problem | Why it hurts |
|---|---|
| **Disk space is never reclaimed** | Overwritten values stay in the log forever |
| **Slow restarts** | The hash map lives only in memory and must be rebuilt by scanning the log |
| **Must fit in memory** | An on-disk hash map performs badly: random I/O, costly resizing, fiddly collisions |
| **No range queries** | Keys 10000–19999 means 10,000 separate lookups |

In practice, hash tables aren't used very often for database indexes. It's much more common to keep the data **sorted by key**, which is where the next module starts.

---

## 🧪 Checkpoint Quiz

### Q1: Read or Write Cost?
```
QUESTION:
For each change, say whether it mainly makes reads faster, writes
faster, or trades one for the other:
a) Adding a secondary index on trips.driver_id
b) Switching from "overwrite the record in place" to "append every
   change to a log" (with no index)
c) Dropping three indexes that no query uses
d) Keeping an in-memory hash map of key → file offset
```
```
CORRECT_ANSWER:
a) Trade-off: lookups by driver get faster, but every insert or update
   must also update the index (slower writes, more disk).
b) Faster writes: appending is the simplest possible write. Without an
   index, reads become full scans (O(n)).
c) Faster writes and less disk, with no read cost since no query used
   them.
d) Trade-off: reads become a single seek, writes pay a small extra
   cost to update the map, and memory use grows with the number of
   keys.

GRADING_RUBRIC:
- a and d as trade-offs, b as write-optimized, c as a pure write gain
- Must connect each to "indexes help reads and cost writes"
- Bonus: mentioning the O(n) scan in (b)
```

### Q2: What Is a "Log"?
```
QUESTION:
A new hire thinks "the database log" means the text file where
PostgreSQL prints warnings. Explain what the book means by a log, and
give two reasons databases use one.
```
```
CORRECT_ANSWER:
In this book a log is an append-only sequence of records on disk. It
doesn't need to be human-readable; it can be binary and meant only for
the database's internal use. Application logs (text messages about what
is happening) are a different thing.

Reasons: appending is the most efficient kind of write, so logs give
high write performance; and because records are only ever added, a log
is useful for recovering state after a crash (as you'll see with
memtables and write-ahead logs).

GRADING_RUBRIC:
- Must define a log as an append-only sequence of records, not
  necessarily human-readable
- Must distinguish it from application logs
- Must give write efficiency as a reason
- Bonus: mentioning crash recovery
```

### Q3: Choosing Indexes
```
QUESTION:
Your `orders` table is queried in three ways: by order_id (on every
page view), by customer_id (on the "my orders" page), and by
coupon_code (once a month, by finance). Which indexes do you create,
and why might you skip one?
```
```
CORRECT_ANSWER:
Index order_id (the primary key, used constantly) and customer_id
(frequent user-facing queries). coupon_code is queried once a month:
an index would slow down every insert all month to speed up one report,
so it's reasonable to skip it and let the monthly query scan, or run it
on an analytics copy of the data. The choice depends on the query
patterns and how write-heavy the table is.

GRADING_RUBRIC:
- Must index order_id and customer_id
- Must justify skipping or questioning coupon_code by weighing a
  monthly read against the cost to every write
- Bonus: suggesting the analytics system for the monthly report
```

---

## 💡 Key Takeaway

> **Appending to a log is the fastest possible write, and an index is extra derived data that makes reads fast at the cost of slowing every write and using more disk, which is why you choose indexes from your real query patterns instead of indexing everything.**

---

## 🔗 What's Next

Hash indexes struggle with memory limits and range queries. Keeping data sorted by key fixes both, if you can find a way to keep it sorted while writes arrive in random order.

→ [Module 2: SSTables, LSM-Trees & Bloom Filters](./02-module-sstables-and-lsm-trees.md)
