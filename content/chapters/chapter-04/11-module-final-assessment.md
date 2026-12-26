# Module 11: Chapter 4 — Final Assessment

## 🎯 Purpose
This is a comprehensive scenario-based exam covering ALL the storage engines and indexes from Chapter 4: logs and hash indexes, LSM-trees, B-trees, secondary and in-memory storage, column-oriented warehouses, query execution, and multidimensional, full-text and vector indexes. There are no hints here, just realistic situations requiring your judgment. Each scenario tests several concepts at once.

---

## 📋 Assessment Structure

- **6 scenarios**, increasing in complexity
- **Estimated time:** 30-45 minutes
- **Grading:** Each scenario has a rubric for LLM evaluation
- **Passing criteria:** Demonstrate understanding of trade-offs (not just "right answers")

---

## Scenario 1: The Session Store
**Difficulty: ⭐⭐**

```
QUESTION:
A startup stores web sessions in a single append-only file, keyed by
session ID, with an in-memory hash map from session ID to byte offset.
Traffic has grown to 30 million active sessions; restarts now take 9
minutes and the disk is filling up even though most sessions expire
within a day.

1. Explain both symptoms using the book's list of hash index problems.
2. Which other limitation will hurt them if they add an admin page
   listing "all sessions created between 10:00 and 10:05" (session IDs
   are time-ordered)?
3. Propose a storage design that fixes all three problems, and explain
   how it handles expired sessions.
```

```
CORRECT_ANSWER:
1. Slow restarts: the hash map isn't persisted, so on restart it must be
   rebuilt by scanning the whole log to find each key's latest offset,
   which is slow with 30 million keys. Disk filling up: disk space used
   by old, overwritten or expired entries is never reclaimed in an
   append-only log without compaction. (Also, the hash map must fit in
   memory.)

2. Range queries: a hash map has no ordering, so listing a range of
   session IDs requires a separate lookup for each possible key.

3. An LSM-style engine (e.g., RocksDB, possibly embedded): writes go to
   a memtable (backed by a log for crash recovery), are flushed as sorted
   SSTables with sparse indexes (fast restart, since there's no need to
   rebuild a full in-memory map, and only part of the keys in memory),
   and range scans work on sorted keys. Background compaction merges
   segments and drops overwritten values, tombstones and expired entries
   (TTL), reclaiming disk space. Bloom filters speed up lookups of
   missing sessions. A B-tree would also fix the restart and range
   problems, with deletes freeing pages for reuse.

GRADING_RUBRIC:
- Must link slow restarts to rebuilding the in-memory map and disk
  growth to unreclaimed space
- Must identify range queries as unsupported by hash indexes
- Must propose a sorted structure (LSM or B-tree) and explain how
  compaction or deletion reclaims space for expired sessions
- Bonus: mentioning Bloom filters for lookups of missing sessions, or
  TTL-aware compaction
```

---

## Scenario 2: The Metrics Platform
**Difficulty: ⭐⭐⭐**

```
QUESTION:
You're choosing a storage engine for an observability platform:
500,000 writes per second of (metric_id, timestamp, value), retention
30 days, with queries like "values for metric X over the last 6 hours".
Disks are NVMe SSDs and the finance team is worried about SSD
replacement costs.

1. LSM-tree or B-tree? Justify using write patterns, write amplification
   and SSD wear.
2. Which compaction strategy would you start with, and what disk
   headroom must you plan for?
3. Range queries over time are frequent. What's the cost for your
   chosen engine, and how would you choose the key to help?
4. During a traffic spike, p99 read latency suddenly jumps. What
   LSM-specific mechanism might be responsible?
5. A vendor shows a 10-minute benchmark on an empty cluster. What do you
   ask for instead?
```

```
CORRECT_ANSWER:
1. LSM-tree. It writes whole segment files sequentially rather than
   scattered pages, so the disks sustain higher write throughput.
   Sequential writes also reduce SSD garbage collection, and LSM-trees
   typically have lower write amplification (no whole-page writes,
   compressed blocks), which means less SSD wear and lower replacement
   cost.

2. Size-tiered compaction, which suits mostly-write workloads and handles
   very high write throughput. Plan for lots of temporary disk space,
   because merging large old SSTables needs room for both inputs and
   output. (Leveled would be better if reads dominated.)

3. LSM range queries must scan all relevant segments in parallel and
   merge the results, and Bloom filters don't help. Choose a key like
   (metric_id, timestamp) so one metric's values over time are
   contiguous in each SSTable, making the 6-hour scan a range read in
   each segment.

4. Compaction falling behind: if the memtable fills faster than it can
   be flushed, engines such as RocksDB apply backpressure, suspending
   reads and writes until the memtable is written out. This causes
   latency spikes.

5. A benchmark on our workload (key distribution, read/write mix, range
   queries), running long enough that the database has grown and
   compaction competes with new writes, so write amplification shows.

GRADING_RUBRIC:
- Must choose LSM with sequential writes, write amplification and SSD
  wear as reasons
- Must choose size-tiered and mention temporary disk space
- Must explain LSM range-query cost (merge segments, Bloom filters
  useless) and propose a metric-then-time key
- Must identify memtable backpressure or compaction lag
- Must demand a long benchmark on the real workload
- Penalty: claiming Bloom filters speed up range queries
```

---

## Scenario 3: Post-Mortem of a Crash
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A team built its own B-tree storage engine for an internal tool. To make
it faster, they disabled their write-ahead log and fsync. After a power
failure, some lookups return garbage and some rows can't be found even
though they were acknowledged as written.

1. Explain both symptoms in terms of what happens during page
   overwrites and page splits.
2. Explain how a WAL with fsync would have prevented each symptom.
3. A colleague suggests copy-on-write instead of a WAL. How does that
   work, and what extra benefit does it bring?
4. The team asks whether an LSM design would have avoided the problem
   entirely. What does an LSM engine still need for durability, and why
   is its recovery simpler?
```

```
CORRECT_ANSWER:
1. Garbage: a torn page, a partially written page because the hardware
   couldn't write a whole page atomically. Missing rows: a page split
   overwrites several pages; if only some were written, the tree is
   corrupted (e.g., an orphan page that no parent references), so lookups
   can't reach those rows. Also, modified pages buffered in memory and
   never written are lost, even though the write was acknowledged.

2. With a WAL, every modification is appended to the log before it's
   applied to the pages. Once flushed with fsync, the change is durable;
   after a crash, replaying the log restores the tree to a consistent
   state, repairing torn or half-done splits and reapplying acknowledged
   writes that hadn't reached the pages.

3. Copy-on-write (as in LMDB): write modified pages to a new location
   and create new versions of the parent pages pointing to them, up to
   the root, without overwriting old pages. A crash leaves the old tree
   intact. Extra benefit: useful for concurrency control (snapshot
   isolation).

4. An LSM engine still needs a log on disk where every write is
   appended immediately, to rebuild the memtable after a crash (with
   checksums to discard incomplete records). Recovery is simpler because
   segment files are immutable: an unfinished SSTable from a crashed
   flush or merge can simply be deleted and redone.

GRADING_RUBRIC:
- Must identify torn pages and corrupted trees/orphan pages from
  partial splits
- Must explain log-before-apply, fsync and replay
- Must describe copy-on-write and its concurrency benefit
- Must state that LSM still needs a log, and that immutability
  simplifies recovery
- Penalty: claiming LSM engines need no log at all
```

---

## Scenario 4: The Slow Customer Page
**Difficulty: ⭐⭐⭐**

```
QUESTION:
A MySQL (InnoDB) table `tickets` (300 million rows, 50 columns) serves a
support app. The query
  SELECT ticket_id, subject, status FROM tickets
  WHERE customer_id = ? ORDER BY updated_at DESC LIMIT 25;
takes 400 ms. There's a secondary index on customer_id. The table
receives 3,000 updates per second.

1. Trace how InnoDB executes this query with the current index. Where
   is the time going?
2. Propose a better index and explain why it helps (consider both the
   sort and the columns returned).
3. What does your index cost, given the update rate?
4. Someone suggests caching everything in Redis "because RAM is
   faster". Using the book, explain where in-memory performance really
   comes from and what durability trade-off Redis makes.
```

```
CORRECT_ANSWER:
1. InnoDB searches the secondary index on customer_id, which yields the
   primary keys of matching rows; for each one it then searches the
   clustered primary-key index to fetch the full 50-column row. It must
   also sort by updated_at, because the index isn't ordered by it. Many
   second lookups plus the sort take the time.

2. A concatenated index on (customer_id, updated_at) gives the rows
   already in the required order for each customer, so the engine reads
   only the first 25 entries. Making it covering (including subject and
   status, and ticket_id, which as the primary key is already stored
   with InnoDB secondary entries) lets the query be answered from the
   index alone, without visiting the clustered index.

3. Every update that touches customer_id, updated_at, subject or status
   must also update the index. With 3,000 updates per second, mostly
   changing updated_at and status, that means more write work and more
   disk space from duplicated columns. Measure write latency; if it's
   too high, include fewer columns.

4. A disk-based engine with enough RAM rarely reads from disk anyway,
   because the OS caches recently used blocks. In-memory databases are
   faster mainly because they avoid encoding in-memory data structures
   into an on-disk format. Redis provides only weak durability (it writes
   to disk asynchronously), so recent writes can be lost; it isn't a
   drop-in system of record.

GRADING_RUBRIC:
- Must describe secondary index → primary key → clustered index, plus
  the sort
- Must propose (customer_id, updated_at), ideally covering, with
  reasons
- Must name write and disk costs relative to the update rate
- Must correct the "RAM is faster because no disk reads" misconception
  and mention Redis's weak durability
- Bonus: noting that InnoDB secondary entries already contain the
  primary key
```

---

## Scenario 5: The Analytics Migration
**Difficulty: ⭐⭐⭐⭐**

```
QUESTION:
A streaming service runs analytics directly on its row-oriented
PostgreSQL replica. The `fact_plays` table has 60 billion rows and 90
columns (user, title, device, country, timestamp, duration, bitrate…).
Typical queries: "total watch hours per country per day last month",
"plays of title X by device type this week". A daily ETL loads about
400 million new rows. The team plans a move to a cloud warehouse with
Parquet files on object storage, Iceberg tables and Trino.

1. Explain why the queries are slow on the replica and why a columnar
   layout fixes it.
2. Explain the role of each component of the new stack (Parquet,
   Iceberg, Trino, and a catalog).
3. Choose the sort order for fact_plays and justify it, including its
   effect on compression.
4. Which columns benefit most from bitmap encoding, and how would
   "plays on device = 'TV' AND country = 'BR'" be evaluated?
5. How does the warehouse absorb the 400 million daily rows without
   rewriting sorted, compressed files row by row?
6. The CEO's dashboard shows the same 15 aggregates every minute.
   What would you add, and what limitation must the analysts accept?
```

```
CORRECT_ANSWER:
1. A query uses a handful of the 90 columns, but row storage keeps each
   row's values together, so the engine loads and parses whole rows from
   disk for billions of matching rows, even with indexes. Columnar
   storage stores each column separately (in row blocks), so a query
   reads only the columns it needs, compressed, from blocks matching its
   time range.

2. Parquet: the storage format, encoding rows as columnar bytes in
   immutable files on object storage. Iceberg: the table format,
   defining which files make up a table and its schema, supporting
   inserts and deletes on immutable files, time travel and transactions.
   Trino: the query engine, parsing, optimizing and executing SQL in
   parallel across machines. Catalog (e.g., Iceberg's catalog, Polaris
   or Unity Catalog): defines which tables exist; used to create, rename
   and drop tables. Storage and compute are decoupled.

3. First sort key: the date or timestamp, since most queries target
   recent time ranges; second: country or title, depending on which
   grouping dominates. The data is sorted by whole rows. The first key
   gets long runs of repeated values that run-length encoding
   compresses very well; later keys compress less.

4. Low-cardinality columns: device type, country, and possibly bitrate
   tiers. One bitmap per distinct value (one bit per row), run-length
   encoded when sparse. The query loads the bitmap for device = 'TV' and
   the one for country = 'BR' and computes their bitwise AND, which works
   because all columns store rows in the same order. A vectorized engine
   does this in tight loops, possibly on compressed data.

5. Bulk, log-structured writes: new rows are buffered (e.g., in an
   in-memory row store, or in the ETL batch), sorted, and written in bulk
   as new immutable column files; Iceberg records the new files as part
   of the table. Bulk writing amortizes the cost of rewriting compressed
   columns, and queries see both old and new files.

6. Materialized views or a data cube over the dashboard's dimensions
   (country, day, device, title…), maintained as data arrives, so the
   dashboard reads precomputed results. Limitation: aggregates only
   answer questions along their dimensions (e.g., not "plays where
   bitrate dropped mid-stream"), so the raw data must be kept for ad hoc
   queries, and maintaining the aggregates adds work on writes.

GRADING_RUBRIC:
- Must explain row vs column I/O
- Must correctly describe storage format, table format, query engine and
  catalog
- Must choose time as the first sort key, sort by whole rows, and explain
  compression on the first key
- Must describe bitmap AND and why the shared row order makes it work
- Must describe bulk writes into immutable files
- Must propose materialized aggregates and state their inflexibility
- Penalty: proposing to sort each column independently
```

---

## Scenario 6: Designing Search for a Marketplace
**Difficulty: ⭐⭐⭐⭐⭐**

```
QUESTION:
You're the architect of a second-hand marketplace with 25 million
listings. Product wants four search features:

a) A map showing listings within the visible area
b) A keyword search box that tolerates typos ("iphnoe")
c) Search by SKU fragment ("A2849" inside longer codes)
d) "Find similar items" from a listing's description and photo, and
   natural-language queries like "warm jacket for skiing"

The CTO also asks: "Can we do all of this in PostgreSQL, or do we need
several systems?"

1. For each feature, name the index structure you'd use and explain why
   a plain B-tree isn't enough.
2. For (d), explain how embeddings are produced and queried. Which index
   type would you choose for 25 million vectors, what accuracy trade-off
   comes with it, and how would you tune it?
3. Answer the CTO, naming the PostgreSQL features or external tools the
   book mentions for each feature, and the trade-offs of consolidating
   versus specializing.
```

```
CORRECT_ANSWER:
1. a) A multidimensional spatial index: an R-tree (e.g., PostGIS on
      PostgreSQL's GiST), a space-filling curve over a B-tree, or a grid.
      A concatenated B-tree on (lat, lon) can only use one range
      efficiently.
   b) A full-text inverted index (term → postings list, often bitmaps
      intersected with AND), plus fuzzy matching within an edit distance
      (Lucene's Levenshtein automata) to tolerate typos. A B-tree only
      finds keys by prefix or range, not words anywhere in the text.
   c) A trigram (n-gram) index, which supports arbitrary substrings of
      three or more characters (even regexes), at the cost of a large
      index. A B-tree can't find a substring in the middle of a key.
   d) A vector index over embeddings, because the matches are about
      meaning, not shared words. R-trees don't work well in high
      dimensions.

2. An embedding model (multimodal for text and photo) turns each
   listing into a vector of floats (often over 1,000 dimensions) such
   that similar items are near each other. At query time, the query text
   (or the listing) is embedded and the vector index returns the nearest
   vectors by cosine similarity or Euclidean distance. For 25 million
   vectors a flat index (exact, compares with every vector) is too slow,
   so use IVF or HNSW, which are approximate: IVF can miss neighbors in
   other partitions (tune probes: more probes, more accurate, slower);
   HNSW navigates layered proximity graphs. Measure accuracy against a
   flat search on a sample.

3. PostgreSQL can cover a lot: PostGIS/GiST R-trees for the map, GIN
   postings lists for full-text search, trigram indexes for substrings,
   and pgvector (IVF and HNSW) for semantic search. Consolidating means
   one system to operate and keep consistent. Specialized tools (Lucene
   via Elasticsearch/Solr for advanced text search and typo tolerance,
   Faiss or a vector database for large-scale similarity search) may
   offer better features or performance at scale but add operational
   cost and require keeping derived indexes in sync with the system of
   record. It depends on scale, search quality requirements and team
   capacity; a pragmatic path is to start in PostgreSQL and move a
   feature out only when measurements show it's needed. Every index
   also slows writes and uses disk, so add only what the features need.

GRADING_RUBRIC:
- Must assign R-tree/spatial, inverted index plus edit distance,
  trigram, and vector index, each with why a B-tree fails
- Must explain embeddings, distance functions, flat vs IVF/HNSW and
  probes
- Must answer the CTO with PostgreSQL options (PostGIS/GiST, GIN,
  trigrams, pgvector) and external options (Lucene/Elasticsearch,
  Faiss), weighing operational cost against capability
- Key insight: each search shape needs its own index structure, and the
  choice between one system and several is a trade-off, not a rule
- Penalty: proposing a single B-tree or LIKE '%...%' for all features
```

---

## 🏆 Chapter 4 Complete!

If you've worked through all 11 modules, you now understand:

- ✅ Why logs make writes fast and every index slows them down
- ✅ How SSTables, memtables, compaction and tombstones form an LSM-tree
- ✅ How Bloom filters let reads skip segments safely
- ✅ Size-tiered vs leveled compaction, and when to embed a database
- ✅ B-tree pages, splits, branching factor and the write-ahead log
- ✅ How B-trees and LSM-trees compare on reads, writes, write amplification and disk space
- ✅ Clustered, heap-file and covering indexes, and the real reason in-memory databases are fast
- ✅ Column-oriented storage, bitmap compression, sort order and bulk writes
- ✅ Query compilation, vectorized processing, materialized views and data cubes
- ✅ Spatial, full-text, trigram and vector indexes

**The meta-lesson of Chapter 4:** Every storage structure is a bet on a workload. Logs and LSM-trees bet on writes, B-trees on reads, column stores on scanning a few columns of many rows, and specialized indexes on particular query shapes. You don't need to build a storage engine, but you need enough of a mental model to pick one, tune it, and predict what a configuration change will do.

---

## 📝 Self-Reflection

Before moving to Chapter 5, ask yourself:

1. Does the main database I use rely on B-trees or LSM-trees, and does that match its workload?
2. Which indexes in my current project are never used by a query, and what do they cost on writes?
3. Do I run analytical queries on a row-oriented OLTP database that would be faster in a column store?
4. Which search features in a product I know could use a spatial, full-text or vector index?

---

→ Return to [Chapter Overview](./00-chapter-overview.md)
