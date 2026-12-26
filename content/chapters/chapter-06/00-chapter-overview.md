# Chapter 6: Replication

## 🗺️ Learning Journey Map

> *"The major difference between a thing that might go wrong and a thing that cannot possibly go wrong is that when a thing that cannot possibly go wrong goes wrong, it usually turns out to be impossible to get at or repair."* — Douglas Adams, *Mostly Harmless* (1992)

Replication means keeping a copy of the same data on several machines connected by a network. You replicate to keep data close to your users, to keep working when some machines fail, and to serve more reads than one machine can handle. If the data never changed, replication would be trivial: copy it once and you're done. All the difficulty lies in handling **changes** to replicated data.

This chapter covers the three families of algorithms that almost every distributed database uses: **single-leader**, **multi-leader** and **leaderless** replication. Along the way you'll meet synchronous versus asynchronous replication, failover and split brain, replication logs, the anomalies caused by replication lag, sync engines and local-first apps, conflict resolution with CRDTs, quorums and version vectors.

As in earlier chapters, you'll decide, predict or explain *before* you see how the book reasons about it.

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
| 1 | [Leaders, Followers & Synchronous vs Asynchronous Replication](./01-module-leaders-and-followers.md) | *"Should the leader wait for its followers before saying OK?"* | 20 min |
| 2 | [New Followers, Node Outages & Failover](./02-module-failover.md) | *"What can go wrong when the leader dies?"* | 25 min |
| 3 | [Implementation of Replication Logs](./03-module-replication-logs.md) | *"What exactly does the leader send to its followers?"* | 20 min |
| 4 | [Problems with Replication Lag](./04-module-replication-lag.md) | *"Why did my comment just disappear?"* | 25 min |
| 5 | [Multi-Leader Replication Across Regions](./05-module-multi-leader.md) | *"When is it worth having more than one leader?"* | 20 min |
| 6 | [Sync Engines & Local-First Software](./06-module-sync-engines.md) | *"How does an app keep working on a plane?"* | 15 min |
| 7 | [Dealing with Conflicting Writes](./07-module-conflict-resolution.md) | *"Two users changed the same title. Who wins?"* | 25 min |
| 8 | [Leaderless Replication & Quorums](./08-module-leaderless-quorums.md) | *"Why is w + r > n not quite a guarantee?"* | 25 min |
| 9 | [Leaderless Performance & Detecting Concurrent Writes](./09-module-concurrent-writes.md) | *"How does a database tell an overwrite from a conflict?"* | 25 min |
| 10 | [Chapter 6 Final Assessment](./10-module-final-assessment.md) | *Full scenario-based exam covering all of replication* | 30 min |

---

## What You'll Be Able To Do After This Chapter

✅ Explain why replication doesn't replace backups  
✅ Describe how leader-based replication works and where it's used  
✅ Weigh synchronous, semisynchronous and asynchronous replication  
✅ Set up a new follower without downtime, and explain catch-up recovery  
✅ List what can go wrong during failover, including split brain  
✅ Compare statement-based, WAL shipping and logical replication logs  
✅ Recognize read-after-write, monotonic reads and consistent prefix anomalies, and fix them  
✅ Decide when multi-leader replication is worth its complexity  
✅ Explain sync engines, offline-first and local-first software  
✅ Choose a conflict resolution strategy: avoidance, LWW, siblings, CRDTs or OT  
✅ Configure quorums (n, w, r) and explain their limits  
✅ Explain the happens-before relation and how version vectors detect concurrent writes  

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

Let's begin → [Module 1: Leaders, Followers & Synchronous vs Asynchronous Replication](./01-module-leaders-and-followers.md)
