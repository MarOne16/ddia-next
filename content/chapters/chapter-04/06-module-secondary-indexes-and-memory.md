---
book_pages: "132-134"
pdf_pages: "156-158"
---

# Module 6: Secondary, Clustered & Covering Indexes, and In-Memory Databases

## 🎯 Learning Objective
Understand how secondary indexes handle non-unique values, where the actual row is stored (clustered index, heap file or covering index), and why in-memory databases are fast for a reason most people get wrong.

---

## 🎭 Situation: The Order History Page

Your e-commerce site has an `orders` table with **900 million rows** and 40 columns. The "My orders" page runs:

```sql
SELECT order_id, status, total
FROM orders
WHERE customer_id = 8812
ORDER BY created_at DESC
LIMIT 20;
```

There's an index on `customer_id`, but the query still takes 300 ms because each matching entry leads to a separate fetch of the full 40-column row. The team is moving from PostgreSQL to MySQL (InnoDB) for unrelated reasons, and a senior engineer says:

> *"In InnoDB the table **is** the primary key index. Our secondary indexes will behave differently."*

Meanwhile the product team asks whether putting everything in Redis would make the page fast.

---

## 🤔 YOUR TURN — Where Does the Row Live?

```
QUESTION_1:
1. A primary key is unique, but many orders share the same
   customer_id. Name the two ways the book describes for building a
   secondary index over non-unique values.
2. Explain the difference between a clustered index and a heap file.
   Which does InnoDB use for the primary key, and what do its secondary
   indexes point to? Which approach does PostgreSQL use?
3. How could a covering index make the "My orders" query faster? What
   does it cost?
4. With a heap file, a row is updated and its new value is larger than
   the old one. What problem does this create?
```

```
CORRECT_ANSWER_1:
1. Either make each value in the index a list of matching row
   identifiers (like a postings list in a full-text index), or make each
   index entry unique by appending a row identifier to the key. Both
   B-trees and log-structured storage can implement either.

2. Clustered index: the actual row data is stored directly within the
   index structure. Heap file: the index stores a reference to a
   location on disk, and the rows live in a heap file in no particular
   order. InnoDB always uses a clustered index for the primary key, and
   its secondary indexes store the primary key of the row (so a lookup
   goes secondary index → primary key → clustered index). PostgreSQL
   uses the heap file approach.

3. A covering index (index with included columns) stores some of the
   table's columns in the index itself, e.g., an index on (customer_id,
   created_at) that also includes order_id, status and total. Then the
   query can be answered from the index alone, without resolving the
   primary key or visiting the heap: the index "covers" the query. The
   cost is duplicated data: more disk space and slower writes.

4. If the new value is larger, it probably has to move to a new location
   in the heap. Then either all indexes must be updated to point to the
   new location, or a forwarding pointer is left at the old location.
   (If it isn't larger, it can be overwritten in place.)

GRADING_RUBRIC:
- Must name both techniques: a list of row IDs per value, or appending
  a row ID to make keys unique
- Must define clustered vs heap file and correctly place InnoDB
  (clustered primary key; secondary → primary key) and PostgreSQL
  (heap)
- Must explain covering indexes and their cost in disk space and write
  speed
- Must explain index updates or forwarding pointers when a row moves
- Bonus: noting that SQL Server allows one clustered index per table
```

---

## 📖 The Reveal: Secondary Indexes and Stored Values

A **primary key** uniquely identifies a row, document or vertex, and other records refer to it by that key. **Secondary indexes** (`CREATE INDEX`) let you search by other columns, for example `user_id` to find all of a user's rows. The difference is that **indexed values aren't unique**. Two fixes:

- Each index value is a **list of matching row IDs** (like a postings list)
- Make each entry unique by **appending a row ID** to the key

The key is what queries search by. What the index stores *next to* the key varies:

| Approach | What's in the index | Example |
|---|---|---|
| **Clustered index** | The full row | InnoDB primary key (always); SQL Server (one per table) |
| **Reference to the primary key** | The row's primary key | InnoDB secondary indexes |
| **Reference to a heap location** | A disk location in an unordered **heap file** | PostgreSQL |
| **Covering index** (included columns) | Some columns, plus the full row elsewhere | Answers some queries from the index alone |

Covering indexes are a middle ground: some queries get faster, but the duplicated data uses more disk space and slows writes, the same trade-off as Module 1.

When a heap row grows and has to move, **all indexes must be updated**, or a **forwarding pointer** is left behind.

Indexes over several columns at once come in Module 9.

---

## 🤔 YOUR TURN — Is RAM the Secret?

```
QUESTION_2:
The product team says: "Redis is fast because it never touches the
disk. Let's move orders there."

1. According to the book, where does the performance advantage of
   in-memory databases really come from? Why isn't "no disk reads" the
   reason?
2. Memcached and Redis are both in memory. How do they differ on
   durability? Name the ways in-memory databases can achieve durability.
3. Besides speed, what other advantage do in-memory databases offer?
   Give the book's Redis example.
4. Why do disk-based structures exist at all? What two advantages
   do disks have over RAM, and which one is eroding?
```

```
CORRECT_ANSWER_2:
1. Even a disk-based engine may never need to read from disk if there is
   enough memory, because the operating system caches recently used disk
   blocks. In-memory databases are faster because they avoid the
   overhead of encoding in-memory data structures into a form that can be
   written to disk.

2. Memcached is intended for caching only; losing data on restart is
   acceptable. Redis (and Couchbase) provide weak durability by writing
   to disk asynchronously. Durability options: special hardware such as
   battery-powered RAM, writing a log of changes to disk, writing
   periodic snapshots to disk, or replicating the in-memory state to
   other machines. These are still in-memory databases, since the disk
   is just an append-only log for durability and reads are served
   entirely from memory.

3. They can offer data models that are hard to implement with disk-based
   indexes. Redis offers a database-like interface to data structures
   such as priority queues and sets, and because everything is in
   memory, the implementation is comparatively simple.

4. Disks are durable (contents survive a power loss) and cheaper per
   gigabyte than RAM. As RAM gets cheaper, the cost argument is eroding:
   many datasets aren't that big and can fit in memory, possibly spread
   across several machines.

GRADING_RUBRIC:
- Must state that the OS page cache can avoid disk reads anyway, and
  that the real gain is avoiding encoding for disk
- Must distinguish cache-only (Memcached) from weakly durable (Redis)
  and list durability mechanisms
- Must give the data-structures advantage with the Redis example
- Must name durability and cost per GB, with cost eroding
- Common misconception: "in-memory is faster because it doesn't read
  from disk"
```

---

## 📖 The Reveal: Keeping Everything in Memory

All the structures so far are *answers to the limitations of disks*. We put up with disks because they're **durable** and **cheaper per gigabyte**. As RAM gets cheaper, many datasets can stay entirely in memory, which led to **in-memory databases**.

| System | Durability |
|---|---|
| Memcached | None: cache only |
| Redis, Couchbase | Weak: asynchronous writes to disk |
| VoltDB, SingleStore, Oracle TimesTen | In-memory *relational* databases |
| RAMCloud | Durable key-value store, log-structured in memory and on disk |

Durability options: battery-backed RAM, a **log of changes** on disk, **periodic snapshots**, or **replication** to other machines. On restart, state is reloaded from disk or from a replica. Files on disk also make backups and inspection easy.

> **Counterintuitively, the performance advantage of in-memory databases is not due to the fact that they don't need to read from disk.**

With enough RAM, the OS caches the disk blocks of a disk-based engine anyway. The real gain is **avoiding the overhead of encoding in-memory data structures in a form that can be written to disk**. A second benefit is **richer data models**: Redis's priority queues and sets are simple to build when everything lives in memory.

---

## 🧪 Checkpoint Quiz

### Q1: Count the Lookups
```
QUESTION:
In InnoDB, a query finds a row via a secondary index on email. Describe
the lookups. How would the path differ in PostgreSQL?
```
```
CORRECT_ANSWER:
InnoDB: search the secondary index on email, which gives the row's
primary key; then search the clustered primary-key index, where the full
row is stored. Two index traversals.
PostgreSQL: search the index on email, which gives a direct reference to
the row's location in the heap file; then read the row from the heap.

GRADING_RUBRIC:
- Must describe secondary → primary key → clustered index for InnoDB
- Must describe index → heap location for PostgreSQL
- Bonus: noting that a covering index could avoid the second step
```

### Q2: Covering or Not?
```
QUESTION:
A table receives 20,000 writes/sec. One read query, run 50 times per
second, would become 10× faster with a covering index that includes 6
extra columns. Should you add it? What factors decide?
```
```
CORRECT_ANSWER:
It depends. The covering index duplicates 6 columns, so it uses more
disk space and makes each of the 20,000 writes per second more
expensive. A 10× speedup on 50 queries per second may be worth it if
that query is user-facing and latency-sensitive and write capacity has
headroom; it's not worth it if writes are the bottleneck. Measure write
latency and throughput before and after, and consider including fewer
columns.

GRADING_RUBRIC:
- Must weigh the read gain against write cost and disk space
- Must say "it depends" and name the deciding factors
- Bonus: suggesting a narrower covering index or measuring
```

### Q3: Myth Busting
```
QUESTION:
True or false, with justification:
a) A PostgreSQL database with 512 GB of RAM and a 200 GB dataset will
   read from disk on most queries.
b) Writing a log to disk means a database can't be called
   "in-memory".
c) Memcached is a good system of record for user accounts.
```
```
CORRECT_ANSWER:
a) False: the OS caches recently used disk blocks, so with enough RAM a
   disk-based engine may rarely read from disk.
b) False: in-memory databases use the disk only as an append-only log
   (or snapshots) for durability; reads are served entirely from
   memory.
c) False: Memcached is for caching only, and data can be lost on
   restart.

GRADING_RUBRIC:
- All three false, with correct justifications
```

---

## 💡 Key Takeaway

> **A secondary index maps non-unique values to rows, and the row itself may live in the index (clustered), in a heap file, or partly in a covering index, each trading read speed for write cost; in-memory databases win not by skipping disk reads but by skipping the encoding of data for disk.**

---

## 🔗 What's Next

Everything so far targeted OLTP: many small reads and writes. Analytics flips the workload: few queries, each scanning billions of rows. That calls for a completely different layout.

→ [Module 7: Column-Oriented Storage for Analytics](./07-module-column-storage.md)
