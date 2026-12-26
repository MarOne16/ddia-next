---
book_pages: "125-128"
pdf_pages: "149-152"
---

# Module 4: B-Trees, Pages & the Write-Ahead Log

## 🎯 Learning Objective
Understand how a B-tree organizes data into fixed-size pages, how lookups and page splits work, why it stays only a few levels deep, and how a write-ahead log (or copy-on-write) keeps it consistent when the database crashes.

---

## 🎭 Situation: The 3 AM Power Cut

Your accounting SaaS runs on PostgreSQL. The `invoices` table holds **1.2 billion rows** with a B-tree index on `invoice_id`. A junior engineer is surprised:

> *"How can a lookup be just a few milliseconds with 1.2 billion rows? It must scan something huge."*

The same week, the data center loses power at 3 AM in the middle of a heavy batch import. When the server restarts, PostgreSQL spends a few seconds "replaying the WAL" and then comes up with no corruption. The CTO wants to understand both facts before the next board meeting.

---

## 🤔 YOUR TURN — Find Key 251

```
QUESTION_1:
A B-tree breaks the database into fixed-size pages (PostgreSQL uses
8 KiB) that refer to each other by page number.

1. Describe how a lookup for key 251 proceeds from the root to the
   value.
2. What is the "branching factor", and roughly how large is it in
   practice?
3. Explain why a lookup among 1.2 billion rows needs only a handful of
   page reads. Use the book's example of a four-level tree.
4. What happens when you insert a new key into a leaf page that is
   already full?
```

```
CORRECT_ANSWER_1:
1. Start at the root page. It contains several keys and references to
   child pages; each child covers a continuous range of keys, and the
   keys between references mark the boundaries. Follow the reference
   whose range contains 251 (e.g., 200–300), then in that page the one
   for 250–270, and so on down to a leaf page, which contains the value
   inline or a reference to where the value is stored.

2. The branching factor is the number of references to child pages in
   one page. It depends on how much space page references and range
   boundaries take, but is typically several hundred.

3. The tree stays balanced, so its depth is O(log n). With a high
   branching factor, each level multiplies capacity by hundreds: a
   four-level tree of 4 KiB pages with a branching factor of 500 can
   store up to 250 TB. Most databases fit in a tree three or four levels
   deep, so a lookup reads only three or four pages (and upper levels
   are usually cached).

4. The page is split into two half-full pages, and the parent page is
   updated with a reference to both children and a new boundary key. If
   the parent is full too, it splits as well, possibly all the way up;
   when the root splits, a new root is created above it.

GRADING_RUBRIC:
- Must describe descending from the root through key-range boundaries
  to a leaf page
- Must define branching factor and say it is typically several hundred
- Must explain O(log n) depth and cite 3–4 levels / 250 TB
- Must describe splitting into two half-full pages and updating the
  parent, possibly cascading to the root
- Bonus: noting that the tree stays balanced because of how splits work
```

---

## 📖 The Reveal: How B-Trees Work

Introduced in **1970** and called "ubiquitous" less than ten years later, B-trees remain **the standard index implementation in almost all relational databases**, and many nonrelational ones use them too.

Like SSTables, B-trees keep keys **sorted**, which allows lookups and range queries. The design philosophy is very different, though:

| | LSM-tree | B-tree |
|---|---|---|
| Unit | Variable-size segments, several MB or more | **Fixed-size pages**: traditionally 4 KiB; PostgreSQL 8 KiB, MySQL 16 KiB |
| Writes | Written once, then immutable | **Overwrite a page in place** |
| References | Files | Page number × page size = byte offset in the file |

```
                       ┌───────────────────────────────────┐
         root page     │ ref │100│ ref │200│ ref │300│ ref │
                       └───────────────────┬───────────────┘
                                           │ 251 is between 200 and 300
                       ┌───────────────────▼───────────────┐
                       │ ref │250│ ref │270│ ref │ ...      │
                       └───────┬───────────────────────────┘
                               │ 251 is between 250 and 270
                       ┌───────▼───────────────────────────┐
         leaf page     │ 250:val │ 251:val │ 252:val │ ... │
                       └───────────────────────────────────┘
```

**Updating** a key: find its leaf page and overwrite it with the new version. **Inserting**: find the page whose range covers the key and add it there. If the page is full, **split** it. In the book's example, inserting 334 into a full 333–345 page produces pages 333–337 and 337–345, and the parent gets a new boundary at 337. Splits can cascade up to the root, which then gets a new root above it. (Deletions, which may merge pages, are more complex.)

Because of this algorithm the tree is always **balanced**, with depth **O(log n)**. *A four-level tree of 4 KiB pages with a branching factor of 500 can store up to 250 TB.*

---

## 🤔 YOUR TURN — Surviving the Crash

```
QUESTION_2:
1. A page split overwrites several pages (the two halves and the
   parent). What can go wrong if the power fails halfway? Name the two
   kinds of corruption the book mentions.
2. How does a write-ahead log (WAL) prevent this? What's the
   filesystem equivalent called?
3. B-trees usually buffer modified pages in memory instead of writing
   them to disk immediately. Why is that safe?
4. LMDB doesn't use a WAL. What does it do instead, and what else is
   that approach useful for?
```

```
CORRECT_ANSWER_2:
1. If only some of the pages are written, the tree is corrupted, for
   example an orphan page that isn't a child of any parent. And if the
   hardware can't write an entire page atomically, you can get a
   partially written page, known as a torn page.

2. Every B-tree modification is first appended to the WAL, an
   append-only file on disk, before it's applied to the tree's pages.
   After a crash, the database replays the log to restore the B-tree to
   a consistent state. In filesystems this is called journaling.

3. Because the WAL already holds the changes: once data is written to
   the WAL and flushed with fsync, it's durable and can be recovered
   after a crash, even if the modified pages were still only in memory.
   Buffering pages improves performance.

4. LMDB uses copy-on-write: a modified page is written to a different
   location, and new versions of the parent pages are created that point
   to it, up to the root. Old pages aren't overwritten. This approach is
   also useful for concurrency control (snapshot isolation, Chapter 8).

GRADING_RUBRIC:
- Must name orphan pages (corrupted tree) and torn pages
- Must explain "log the change before applying it" and replay on
  recovery
- Must mention journaling as the filesystem equivalent
- Must link durability to writing to the WAL and fsync
- Must describe copy-on-write and its use for concurrency control
```

---

## 📖 The Reveal: Making B-Trees Reliable

The basic write operation of a B-tree is to **overwrite a page in place**, keeping its location so that all references to it stay valid. That contrasts sharply with LSM-trees, which never modify files.

Overwriting several pages at once is dangerous:
- A crash midway leaves a **corrupted tree**, for example an **orphan page**.
- Hardware that can't write a whole page atomically leaves a **torn page**.

The usual fix is the **write-ahead log (WAL)**: an append-only file to which *every B-tree modification must be written before it is applied to the pages*. After a crash, the log restores a consistent state (in filesystems: **journaling**). It also allows pages to be **buffered in memory**: once a change is in the WAL and flushed with **`fsync`**, it's **durable**.

### Useful variants

- **Copy-on-write** (LMDB): write modified pages to a new location and create new parent pages pointing to them. No WAL is needed, and it helps with concurrency control.
- **Abbreviated keys**: interior pages only need enough of a key to act as a boundary, so more keys fit per page, which means a higher branching factor and fewer levels.
- **Sequential leaf layout**: try to place leaf pages in key order on disk to speed up range scans, though that's hard to maintain as the tree grows.
- **Sibling pointers**: leaf pages point to their left and right neighbors, so you can scan in order without going back up to the parents.

---

## 🧪 Checkpoint Quiz

### Q1: Do the Math
```
QUESTION:
A B-tree uses 16 KiB pages (like MySQL) and has a branching factor of
1,000. Roughly how many leaf pages can a three-level tree address, and
how many page reads does a lookup take? What happens to the depth if the
data grows 1,000×?
```
```
CORRECT_ANSWER:
Three levels: root → 1,000 children → 1,000,000 leaf pages (about
16 GB of leaf pages). A lookup reads 3 pages, one per level. If the data
grows 1,000×, one more level is needed (1 billion leaf pages, about
16 TB) and lookups read 4 pages. Depth grows logarithmically, O(log n).

GRADING_RUBRIC:
- Must compute about 1,000,000 leaf pages for three levels
- Must state one page read per level
- Must explain that 1,000× more data adds only one level
```

### Q2: WAL Ordering
```
QUESTION:
An engineer proposes an optimization: "Apply the change to the B-tree
page first, then write it to the WAL in the background." Why is this
dangerous?
```
```
CORRECT_ANSWER:
The point of a write-ahead log is that every modification is written to
the log before it's applied to the pages. If pages are modified first
and the database crashes before the log entry is written, a split could
be half-applied (orphan page, torn page) with no log record to repair
it, and a write acknowledged to the client could be lost. Recovery
depends on the log being ahead of the pages.

GRADING_RUBRIC:
- Must state that the log must be written (and flushed) before pages
  are modified
- Must describe the unrecoverable corruption or lost write
```

### Q3: Spot the Variant
```
QUESTION:
Match each technique to the problem it solves:
1. Sibling pointers between leaf pages
2. Abbreviated keys in interior pages
3. Copy-on-write pages
A) Fewer levels in the tree
B) Range scans without going back up to parent pages
C) Crash safety without a WAL, plus help with concurrency control
```
```
CORRECT_ANSWER:
1 → B, 2 → A (more keys per page means a higher branching factor and
fewer levels), 3 → C.

GRADING_RUBRIC:
- All three matches correct
- Bonus: explaining why abbreviated keys raise the branching factor
```

---

## 💡 Key Takeaway

> **A B-tree splits data into fixed-size pages arranged as a balanced tree with a branching factor of several hundred, so any key is three or four page reads away, and because it overwrites pages in place it relies on a write-ahead log (or copy-on-write) to survive crashes.**

---

## 🔗 What's Next

You now know both families. Which one is faster? As usual, it depends, and the book shows exactly what it depends on.

→ [Module 5: Comparing B-Trees and LSM-Trees](./05-module-btree-vs-lsm.md)
