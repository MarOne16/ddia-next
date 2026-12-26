---
book_pages: "119-123"
pdf_pages: "143-147"
---

# Module 2: SSTables, LSM-Trees & Bloom Filters

## 🎯 Learning Objective
Understand how an LSM storage engine keeps data sorted even though writes arrive in random order (memtable, SSTable segments, merging, tombstones), how it survives crashes, and how Bloom filters keep reads from checking every segment.

---

## 🎭 Situation: The IoT Firehose

Your company collects readings from **2 million smart thermostats**. Each one sends a reading every 30 seconds, about **67,000 writes per second**, keyed by `device_id:timestamp`. Device IDs arrive in no particular order. The team is evaluating Cassandra and RocksDB, and both describe their storage as an "LSM-tree".

During the design review, the CTO asks:

> *"Our engineers say these engines write 'sorted files'. If the data arrives in random order, how can they keep files sorted without rewriting gigabytes on every write?"*

---

## 🤔 YOUR TURN — Keep It Sorted, Keep It Fast

```
QUESTION_1:
You want your data files sorted by key (so you can use a sparse index
and do range scans), but you can't rewrite a whole sorted file every
time a key arrives in the middle.

1. Design a write path that keeps on-disk files sorted while accepting
   writes in any order. Where do new writes go first? When and how do
   they reach disk?
2. How does a read find the latest value for a key?
3. Old values pile up across files. How are they cleaned up?
4. The server loses power. What could be lost, and how do you prevent
   it?
```

```
CORRECT_ANSWER_1:
1. Write into an in-memory ordered map (a red–black tree, skip list or
   trie), called the memtable, which accepts keys in any order and can
   be read back in sorted order. When it grows past a threshold
   (typically a few megabytes), write it out to disk in sorted order as
   a new SSTable file (the most recent segment). Meanwhile new writes go
   to a fresh memtable.

2. Look in the memtable first, then the most recent on-disk segment,
   then the next-older one, and so on until the key is found or the
   oldest segment has been checked. If it isn't anywhere, it doesn't
   exist.

3. A background merging and compaction process combines segments like
   mergesort: read the input files side by side, copy the lowest key to
   the output, and when a key appears in several files keep only the most
   recent value. Deletions are recorded as tombstones, which tell the
   merge to discard older values. Reads keep using the old segments
   until the merged one is ready, then switch over and delete the old
   files.

4. The memtable is in memory and would be lost. To prevent this, every
   write is also appended immediately to a separate log on disk (not
   sorted), used only to rebuild the memtable after a crash. Once the
   memtable has been written out as an SSTable, that part of the log can
   be discarded.

GRADING_RUBRIC:
- Must describe an in-memory sorted memtable flushed to a sorted
  SSTable when it exceeds a threshold
- Must describe reads checking memtable, then segments newest to oldest
- Must describe background merging that keeps only the latest value,
  plus tombstones for deletes
- Must describe the separate append-only log for memtable recovery
- Key insight: random writes are buffered in memory and turned into
  sequential writes of immutable sorted files
- Bonus: noting that segment files are immutable after being written
```

---

## 📖 The Reveal: From SSTables to LSM-Trees

### The SSTable format

A **Sorted String Table (SSTable)** stores key-value pairs **sorted by key**, with **each key appearing only once** in the file. Sorting has a big payoff: you no longer need every key in memory.

```
 Sparse index (first key of each block)        Data file (blocks of a few KB)
 ┌──────────────┬────────┐                     ┌────────────────────────────┐
 │ handbag      │ 0      │ ──────────────────► │ handbag, handbook, handful │
 │ handsome     │ 4096   │ ──────────────────► │ handsome, handstand, ...   │
 │ hangar       │ 8192   │ ──────────────────► │ hangar, hangover, ...      │
 └──────────────┴────────┘                     └────────────────────────────┘
```

Looking for `handiwork`? It's not in the index, but sorting tells you it must sit between `handbag` and `handsome`, so you seek to `handbag`'s block and scan a few kilobytes. An index that stores only some of the keys is called **sparse**. Each block can also be **compressed**, which saves disk space and I/O bandwidth for a little extra CPU.

### The log-structured write path

SSTables are great for reads, but you can't append to them, because the file would stop being sorted. The fix is a hybrid between an append-only log and a sorted file:

1. **Write** → insert into an in-memory ordered map, the **memtable**
2. **Memtable exceeds a few MB** → write it out in sorted order as a new **SSTable segment**; continue with a fresh memtable
3. **Read** → memtable, then newest segment, then older segments
4. **Background** → **merge and compact** segments, discarding overwritten or deleted values

Merging works like **mergesort**, one key at a time, so it uses little memory. To **delete** a key you append a **tombstone**, and merges then drop the older values. Once the tombstone has reached the oldest segment, it can be dropped too.

This is essentially what **RocksDB, Cassandra, ScyllaDB and HBase** do, all inspired by Google's **Bigtable** paper (which introduced the terms *SSTable* and *memtable*). The algorithm was published in 1996 as the **Log-Structured Merge-tree (LSM-tree)**. Engines built on merging and compacting sorted files are called **LSM storage engines**.

---

## 🔑 Critical Concept: Immutable Segments

> In LSM storage engines, a segment file is written in one pass and **thereafter it is immutable**.

This one property explains a lot:
- **Background merging** doesn't block reads: old segments keep serving until the new one replaces them.
- **Crash recovery is simple**: if a crash happens mid-flush or mid-merge, delete the unfinished SSTable and start again. The log that protects the memtable uses **checksums** to detect and drop incomplete records.
- **Object storage works**: write-once files suit S3-like stores. **SlateDB** and **Delta Lake** take this approach.

---

## 🤔 YOUR TURN — The Missing Key Problem

```
QUESTION_2:
Your thermostat database has 40 SSTable segments. The app frequently
checks "does device X have a reading at time T?", and the answer is
usually "no".

1. Why are lookups for missing keys (or keys last written long ago)
   slow in an LSM engine?
2. Explain how a Bloom filter speeds these up. Walk through what happens
   when a key is added to the filter and when a key is queried.
3. A Bloom filter can say "maybe present" for a key that isn't there.
   Why doesn't this break correctness?
4. You want a false-positive rate of about 1%. Using the book's rule of
   thumb, how many bits per key do you need? What about 0.1%?
```

```
CORRECT_ANSWER_2:
1. The engine must check the memtable and then every segment from
   newest to oldest before it can conclude that a key is missing (or
   find an old value). That can mean many segment lookups and disk I/O.

2. Each SSTable stores a Bloom filter, a bit array. When a key is added,
   it's hashed to a set of bit positions, which are set to 1. To query,
   hash the key the same way and check those bits with fast bitwise
   operations. If any bit is 0, the key is definitely not in that
   SSTable, so skip it. If all are 1, it's probably there.

3. A false positive (all bits set by other keys) only costs extra work:
   the engine consults the sparse index, decodes the block, finds the key
   isn't there and moves on to the next-older segment. A "not present"
   answer is always correct, so the filter never causes a wrong result.

4. About 10 bits per key gives roughly 1% false positives. Each extra 5
   bits per key reduces the probability tenfold, so about 15 bits per
   key gives roughly 0.1%.

GRADING_RUBRIC:
- Must explain that missing keys require checking all segments
- Must describe hashing to bit positions, setting bits on insert,
  checking bits on query
- Must state "any 0 → definitely absent; all 1 → maybe present"
- Must explain why false positives only cost extra work, never wrong
  answers
- Must give ~10 bits for 1% and ~15 bits for 0.1%
- Common misconception: thinking a Bloom filter can produce false
  negatives
```

---

## 📖 The Reveal: Bloom Filters

A **Bloom filter** gives a *fast but approximate* answer to "is this key in this SSTable?". The book's example uses 16 bits: `handbag` hashes to positions (2, 9, 4), so those bits are set. Querying `handheld` hashes to (6, 11, 2): bit 2 is 1, but bits 6 and 11 are 0, so `handheld` is **definitely not** there.

| Filter answer | Meaning | Engine action |
|---|---|---|
| At least one bit is 0 | Key **definitely absent** | Skip this SSTable |
| All bits are 1 | Key **probably present** | Check the sparse index and block; if it's a false positive, move on |

The false-positive rate depends on the number of keys, the bits set per key and the filter size. The book's rule of thumb: **10 bits per key → 1% false positives, and every 5 extra bits per key cuts that tenfold.** The filter is small compared with the rest of the SSTable.

---

## 🧪 Checkpoint Quiz

### Q1: Trace the Write
```
QUESTION:
Trace what happens to the write "set thermostat:42 = 21.5°C" in an LSM
engine, from arrival until it lives in a compacted SSTable. Mention
every place the value is written.
```
```
CORRECT_ANSWER:
1. Appended to the on-disk log (for crash recovery of the memtable).
2. Inserted into the in-memory memtable (sorted).
3. When the memtable exceeds its threshold, written out in sorted order
   as part of a new SSTable segment; the corresponding log section is
   then discarded.
4. Later, rewritten one or more times as background compaction merges
   segments. If a newer value for thermostat:42 exists, the older one is
   discarded during the merge.

GRADING_RUBRIC:
- Must include the log, the memtable, the flush to an SSTable and
  compaction
- Must note that newer values supersede older ones during merges
- Bonus: noting this repeated writing is write amplification (Module 5)
```

### Q2: Deleting Data
```
QUESTION:
A user asks you to delete their thermostat's data. In an LSM engine you
can't edit SSTables in place. How is the deletion recorded, and when
does the old data actually disappear from disk?
```
```
CORRECT_ANSWER:
The engine appends a special deletion record, a tombstone, for the key.
Reads see the tombstone first (it's newer) and report the key as
deleted. The old values physically remain in older segments until
compaction merges them with the tombstone, which tells the merge to
discard the previous values. Once the tombstone has been merged into the
oldest segment, it can be dropped as well. Until then, the deleted data
still exists on disk.

GRADING_RUBRIC:
- Must name the tombstone
- Must explain that old data persists until compaction removes it
- Bonus: linking to data protection (deleted data may linger)
```

### Q3: Why Sparse?
```
QUESTION:
Why can an SSTable get away with a sparse index (only the first key of
each block), while the hash index from Module 1 needed every key in
memory?
```
```
CORRECT_ANSWER:
Because the SSTable is sorted. For any key, the sparse index tells you
which block it must be in (between the first key of that block and the
first key of the next), and scanning a block of a few kilobytes is fast.
A hash index has no ordering, so knowing other keys' positions tells you
nothing about where a given key is; every key needs its own entry.

GRADING_RUBRIC:
- Must link sparseness to sort order
- Must explain block scanning between neighboring index entries
- Must contrast with the unordered hash map
```

---

## 💡 Key Takeaway

> **An LSM engine buffers writes in a sorted in-memory memtable (backed by a log for crash safety), flushes it as immutable sorted SSTables, merges them in the background, and uses Bloom filters so reads can skip segments that definitely don't contain the key.**

---

## 🔗 What's Next

Merging in the background raises a question: which SSTables should be merged, and when? The answer depends on your workload.

→ [Module 3: Compaction Strategies & Embedded Engines](./03-module-compaction-and-embedded.md)
