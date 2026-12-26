---
book_pages: "129-132"
pdf_pages: "153-156"
---

# Module 5: Comparing B-Trees and LSM-Trees

## 🎯 Learning Objective
Compare B-trees and LSM-trees on read performance, range queries, latency spikes, sequential vs random writes, write amplification, SSD wear and disk space, and know how to benchmark them properly for your own workload.

---

## 🎭 Situation: The Misleading Benchmark

Your team is building an ad-click tracking service: **120,000 writes per second**, append-mostly, with occasional range scans for billing ("all clicks for campaign X yesterday"). An engineer ran a 10-minute benchmark on empty databases:

| Engine | Writes/sec (10-minute test) |
|---|---|
| RocksDB (LSM) | 310,000 |
| InnoDB (B-tree) | 140,000 |

They post in the channel:

> *"RocksDB is more than twice as fast. Decision made, let's ship it."*

You're asked to sanity-check the conclusion before the team commits.

---

## 🤔 YOUR TURN — Challenge the Conclusion

```
QUESTION_1:
1. What is the book's rule of thumb about B-trees vs LSM-trees? Does
   the benchmark result surprise you?
2. Why is a 10-minute benchmark on an empty LSM database misleading?
   What effect hasn't kicked in yet?
3. Define write amplification. Where does it come from in an LSM-tree,
   and where in a B-tree?
4. What does the book say you must do to make a valid comparison?
```

```
CORRECT_ANSWER_1:
1. As a rule of thumb, LSM-trees are better suited for write-heavy
   applications, and B-trees are faster for reads. So the direction of
   the result isn't surprising, but benchmarks are sensitive to details
   of the workload.

2. When writing to an empty LSM-tree, no compactions are running yet,
   so all disk bandwidth goes to new writes. As the database grows, new
   writes must share disk bandwidth with compaction. The test must run
   long enough for the effects of write amplification to show.

3. Write amplification = total bytes written to disk ÷ bytes you would
   write with a plain append-only log and no index (sometimes measured
   in I/O operations). LSM: each value is written to the log, again when
   the memtable is flushed, and again in every compaction it takes part
   in. B-tree: every piece of data is written at least twice (WAL and
   tree page), and sometimes an entire page must be written even if only
   a few bytes changed, so it can be recovered correctly after a crash.

4. Test the systems with your particular workload, running long
   enough. It's not a strict either/or choice either: some engines blend
   both approaches (e.g., several B-trees merged LSM-style).

GRADING_RUBRIC:
- Must state the rule of thumb (LSM for writes, B-tree for reads) and
  that benchmarks are workload-sensitive
- Must explain that compaction hasn't started on an empty LSM-tree
- Must define write amplification as a ratio and give sources for both
  engines
- Must recommend long benchmarks with the real workload
- Bonus: mentioning hybrid engines
```

---

## 📖 The Reveal: Reads, Writes and Spikes

> *As a rule of thumb, LSM-trees are better suited for write-heavy applications, whereas B-trees are faster for reads. However, benchmarks are often sensitive to details of the workload.*

### Read performance
- **B-tree**: one page per level, and few levels, so reads are **fast and predictable**.
- **LSM**: reads may check **several SSTables** at different stages of compaction; **Bloom filters** reduce the disk I/O. Both can perform well.

### Range queries
- **B-tree**: simple and fast, thanks to the sorted tree.
- **LSM**: must scan **all segments in parallel** and merge the results. **Bloom filters don't help** (you'd have to hash every possible key in the range), so range queries cost more than point queries.

### Latency spikes
If compaction can't keep up with incoming writes, the memtable fills up. Engines like **RocksDB apply backpressure: they suspend all reads and writes** until the memtable is flushed. High write throughput can therefore cause **latency spikes** in LSM engines.

### Read throughput on modern SSDs
**NVMe SSDs** (on the PCIe bus, not SATA) can serve many independent reads in parallel. Both engine types can achieve high read throughput, but only if they're designed to use that parallelism.

---

## 🔑 Critical Concept: Sequential vs Random Writes

| | B-tree | LSM-tree |
|---|---|---|
| Write pattern | Keys scattered across the key space → pages overwritten **anywhere on disk** | Whole segment files written at once (flush or compaction) |
| Name | **Random writes** (many small, scattered) | **Sequential writes** (fewer, large) |

Disks have higher sequential than random write throughput, so **an LSM engine can generally handle more writes on the same hardware**. The gap is huge on spinning disks (a random write must move the head, costing milliseconds) and smaller but still noticeable on SSDs.

Why do SSDs care? Flash is written in **pages (~4 KiB)** but erased only in **blocks (~512 KiB)**. Before erasing a block, the controller must move its still-valid pages elsewhere: **garbage collection (GC)**. Sequential writes tend to fill a whole block with one file, which can later be erased without GC. Random writes mix valid and invalid pages, so GC does more work, takes bandwidth from the application, and **wears out the drive faster**.

---

## 🤔 YOUR TURN — Disk Space, Deletion and Snapshots

```
QUESTION_2:
1. After a big cleanup job deletes 40% of the rows in a PostgreSQL
   table, the database file doesn't shrink. Why not, and what process
   deals with this?
2. Why is fragmentation less of a problem in LSM-trees? And why do LSM
   files often end up smaller on disk?
3. A GDPR request requires you to be confident that a user's data is
   really gone. What's the concern with most LSM engines?
4. You want a cheap point-in-time snapshot for testing. Which engine
   makes this easier, and how?
```

```
CORRECT_ANSWER_2:
1. B-trees become fragmented: deleted keys leave unused pages in the
   middle of the file. New inserts can reuse them, but they can't easily
   be returned to the operating system, so the file still takes up the
   space. A background process moves pages around to place them better,
   such as PostgreSQL's vacuum.

2. Compaction periodically rewrites the data files anyway, and SSTables
   don't contain pages with unused space. Blocks of key-value pairs
   also compress better in SSTables. (Overwritten values use space until
   compaction removes them, but this overhead is low with leveled
   compaction; size-tiered uses more, especially during compaction.)

3. A deleted record may still exist in the higher levels until its
   tombstone has propagated through all compaction levels, which may
   take a long time. Specialist designs can propagate deletions faster.

4. LSM: SSTables are immutable, so you write out the memtable and
   record which segment files exist at that moment. As long as those
   files aren't deleted, they don't need to be copied. In a B-tree whose
   pages are overwritten, efficient snapshots are harder.

GRADING_RUBRIC:
- Must explain B-tree fragmentation and vacuum
- Must explain why compaction and full pages reduce fragmentation, plus
  better compression
- Must identify lingering deleted data until tombstones propagate
- Must explain snapshots from immutable segment files
- Bonus: noting that leveled compaction keeps space overhead low
```

---

## 📖 The Reveal: The Full Comparison

| Criterion | B-tree | LSM-tree |
|---|---|---|
| Point reads | Fast, predictable | Several SSTables; Bloom filters help |
| Range queries | Simple and fast | Merge all segments; Bloom filters useless |
| Write pattern | Random | Sequential: higher write throughput |
| Write amplification | WAL + page, sometimes whole pages for a few bytes | Log + flush + every compaction; **often lower** in typical workloads (no whole pages, compressed chunks) |
| Latency risk | – | Spikes/backpressure when compaction falls behind |
| Disk space | Fragmentation; needs vacuum | Rewrites and compresses; temporary space for size-tiered |
| Deletion | Overwrite in place | Data lingers until tombstones propagate |
| Snapshots | Harder | Easy: keep the immutable files |
| SSD wear | Higher with random writes | Lower write amplification → less wear |

In write-heavy applications the bottleneck may be the rate at which the database can write to disk, so **the higher the write amplification, the fewer writes per second fit in the available disk bandwidth**. Which engine has lower write amplification depends on key and value lengths and on how often you overwrite rather than insert. If values are much larger than keys, an LSM engine can store values separately and compact only the keys.

---

## 🧪 Checkpoint Quiz

### Q1: Pick an Engine
```
QUESTION:
For each workload, which family would you start testing first, and
why?
a) A user-account service: 95% point reads, strict p99 latency target
b) A sensor ingestion pipeline: 200k writes/sec, rare reads
c) A billing job that mostly runs range scans over time ranges
```
```
CORRECT_ANSWER:
a) B-tree: reads are fast and predictable (a few page reads), and
   there are no compaction-induced latency spikes.
b) LSM-tree: sequential writes and typically lower write amplification
   give higher write throughput on the same hardware.
c) B-tree tends to be better: range queries are simple on the sorted
   tree, while an LSM engine must merge all segments and can't use Bloom
   filters. But it depends on the details, so benchmark with the real
   workload.

GRADING_RUBRIC:
- a B-tree, b LSM, c B-tree (or "it depends" with good reasoning)
- Each with a reason from the book
- Bonus: insisting on benchmarking the real workload
```

### Q2: Compute It
```
QUESTION:
Your application writes 100 GB of new data per day. The disks record
1.1 TB of writes per day. What is the write amplification, and why does
it matter for (a) throughput and (b) your SSD budget?
```
```
CORRECT_ANSWER:
Write amplification = 1,100 GB ÷ 100 GB = 11.
a) If disk bandwidth is the bottleneck, only about 1/11 of it serves
   new data, so the database can handle fewer writes per second.
b) Flash wears out with writes: 11× the writes means the SSDs wear out
   faster. An engine with lower write amplification extends their life.

GRADING_RUBRIC:
- Must compute 11
- Must link it to disk bandwidth and throughput
- Must link it to SSD wear
```

### Q3: Why SSDs Still Like Sequential Writes
```
QUESTION:
SSDs have no moving parts. Why do they still have higher throughput for
sequential writes than for random ones?
```
```
CORRECT_ANSWER:
Flash can be written one page (~4 KiB) at a time but erased only one
block (~512 KiB) at a time. Before erasing, the controller must move
still-valid pages out of the block (garbage collection). Sequential
writes tend to fill whole blocks with a single file, which can later be
erased without GC. Random writes leave blocks with a mix of valid and
invalid pages, so GC uses write bandwidth that the application can't
use, and the extra writes wear out the flash.

GRADING_RUBRIC:
- Must explain the page-write vs block-erase asymmetry
- Must explain GC and why random writes make more of it
- Bonus: mentioning extra wear
```

---

## 💡 Key Takeaway

> **B-trees give fast, predictable reads and cheap range scans; LSM-trees turn writes into sequential I/O with typically lower write amplification, so they sustain more writes but risk compaction latency spikes; the only valid comparison is a long benchmark on your own workload.**

---

## 🔗 What's Next

So far every index mapped a primary key to a record. Real tables also need secondary indexes, and the question of *where the row itself lives* turns out to matter.

→ [Module 6: Secondary, Clustered & Covering Indexes, and In-Memory Databases](./06-module-secondary-indexes-and-memory.md)
