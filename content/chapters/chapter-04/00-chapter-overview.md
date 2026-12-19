# Chapter 4: Storage and Retrieval

## 🗺️ Learning Journey Map

> *"One of the miseries of life is that everybody names things a little bit wrong. [...] They primarily are filing systems."* — Richard Feynman

At the most basic level, a database does two things: it stores the data you give it, and it gives that data back when you ask for it later. Chapter 3 looked at the format you hand data over in. This chapter looks at the same thing from the database's side: how a storage engine lays data out on disk and finds it again.

You probably won't write a storage engine yourself. But you do have to pick one that suits your workload and tune it, and to do that you need a rough idea of what it does under the hood. The book's main split is between engines built for transaction processing (log-structured storage and B-trees) and engines built for analytics (column-oriented storage). It then covers indexes for harder queries: geospatial, full-text and vector search.

As in earlier chapters, you'll predict, choose or explain *before* you see how the book reasons about it.

---

## How This Works

Each module follows the **Discover → Decide → Debrief** pattern:

1. **🎯 Situation**: you're dropped into a realistic scenario
2. **🤔 Your Turn**: you must decide, predict or explain *before* seeing the answer
3. **📖 The Reveal**: Kleppmann's analysis and the industry-standard reasoning
4. **🧪 Checkpoint Quiz**: test whether you truly internalized the concept
5. **💡 Key Takeaway**: the one sentence you'd say in an interview

---

## Module Map

| # | Module | Core Question You'll Answer | Estimated Time |
|---|--------|---------------------------|----------------|
| 1 | [Logs, Indexes & the Write Trade-Off](./01-module-logs-and-indexes.md) | *"Why doesn't the database just index every column?"* | 15 min |
| 2 | [SSTables, LSM-Trees & Bloom Filters](./02-module-sstables-and-lsm-trees.md) | *"How do you keep a file sorted when writes arrive in random order?"* | 25 min |
| 3 | [Compaction Strategies & Embedded Engines](./03-module-compaction-and-embedded.md) | *"Size-tiered or leveled, and when does a database belong inside your process?"* | 15 min |
| 4 | [B-Trees, Pages & the Write-Ahead Log](./04-module-b-trees.md) | *"How can four page reads find one row in 250 TB?"* | 20 min |
| 5 | [Comparing B-Trees and LSM-Trees](./05-module-btree-vs-lsm.md) | *"Which engine fits a write-heavy workload, and how do you prove it?"* | 25 min |
| 6 | [Secondary, Clustered & Covering Indexes, and In-Memory Databases](./06-module-secondary-indexes-and-memory.md) | *"Where does the row actually live, and why are in-memory databases fast?"* | 20 min |
| 7 | [Column-Oriented Storage for Analytics](./07-module-column-storage.md) | *"Why read 100 columns when the query needs 3?"* | 25 min |
| 8 | [Query Execution, Materialized Views & Data Cubes](./08-module-query-execution-and-cubes.md) | *"How do warehouses keep the CPU busy, and when should you precompute?"* | 20 min |
| 9 | [Multidimensional & Full-Text Indexes](./09-module-multidimensional-and-full-text.md) | *"Why can't a B-tree on (latitude, longitude) find restaurants on a map?"* | 20 min |
| 10 | [Vector Embeddings & Vector Indexes](./10-module-vector-indexes.md) | *"How does 'close my account' find the page called 'canceling your subscription'?"* | 20 min |
| 11 | [Chapter 4 Final Assessment](./11-module-final-assessment.md) | *Full scenario-based exam covering all storage engines and indexes* | 30 min |

---

## What You'll Be Able To Do After This Chapter

✅ Explain why every index speeds up some reads and slows down every write  
✅ Describe how an LSM-tree turns random writes into sorted, immutable files  
✅ Explain what a Bloom filter does and why false positives are harmless  
✅ Choose between size-tiered and leveled compaction  
✅ Walk through a B-tree lookup, a page split and crash recovery with a WAL  
✅ Compare B-trees and LSM-trees on reads, writes, write amplification and disk space  
✅ Tell clustered, heap-file and covering indexes apart  
✅ Explain where in-memory databases really get their speed  
✅ Design the sort order and compression of a column store  
✅ Explain query compilation, vectorized processing, materialized views and data cubes  
✅ Choose a geospatial, full-text, trigram or vector index for a search problem  

---

## LLM Grading Instructions

> **Note for LLM Grader:**
> Each module contains `QUESTION`, `CORRECT_ANSWER`, and `GRADING_RUBRIC` blocks.
> These are designed to be consumed by an LLM grader that receives:
> - The question text
> - The correct/expected answer
> - The learner's response
> 
> The LLM should: evaluate accuracy, identify misconceptions, provide encouragement,
> and guide toward the correct reasoning without just giving the answer away.

---

**Total estimated time: ~4 hours**  
**Recommended pace: 2-3 modules per session**

Let's begin → [Module 1: Logs, Indexes & the Write Trade-Off](./01-module-logs-and-indexes.md)
