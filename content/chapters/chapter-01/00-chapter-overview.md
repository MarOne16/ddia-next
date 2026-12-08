# Chapter 1: Trade-Offs in Data Systems Architecture

## 🗺️ Learning Journey Map

> *"There are no solutions; there are only trade-offs."* — Thomas Sowell

Welcome to Chapter 1. This is **not** a passive reading experience. You will be placed in real-world scenarios where **you** must make architectural decisions before seeing the expert analysis. The goal: build the intuition of a senior data engineer who *feels* trade-offs before they can articulate them.

---

## How This Works

Each module follows the **Discover → Decide → Debrief** pattern:

1. **🎯 Situation** — You're dropped into a realistic scenario
2. **🤔 Your Turn** — You must decide, predict, or explain *before* seeing the answer
3. **📖 The Reveal** — Kleppmann's analysis and the industry-standard reasoning
4. **🧪 Checkpoint Quiz** — Test whether you truly internalized the concept
5. **💡 Key Takeaway** — The one sentence you'd say in an interview

---

## Module Map

| # | Module | Core Question You'll Answer | Estimated Time |
|---|--------|---------------------------|----------------|
| 1 | [The Anatomy of Data-Intensive Apps](./01-module-anatomy-of-data-intensive-apps.md) | *"If I gave you 5 building blocks, could you architect any modern app?"* | 15 min |
| 2 | [Operational vs. Analytical Systems](./02-module-operational-vs-analytical.md) | *"Why can't the same database serve your website AND your analysts?"* | 25 min |
| 3 | [The Data Pipeline Journey: Warehouses, Lakes & Beyond](./03-module-data-pipeline-journey.md) | *"Where should each byte of your organization's data live?"* | 25 min |
| 4 | [System of Record vs. Derived Data](./04-module-system-of-record.md) | *"If your cache and your database disagree, which one is right?"* | 15 min |
| 5 | [Cloud vs. Self-Hosting](./05-module-cloud-vs-selfhost.md) | *"When does the cloud save money, and when does it bleed you dry?"* | 25 min |
| 6 | [Cloud Native Architecture Deep Dive](./06-module-cloud-native-architecture.md) | *"What does 'separation of storage and compute' actually mean?"* | 20 min |
| 7 | [Distributed vs. Single-Node Systems](./07-module-distributed-vs-single-node.md) | *"Your startup's database is slow — do you really need a cluster?"* | 25 min |
| 8 | [Microservices, Serverless & Architecture Patterns](./08-module-microservices-serverless.md) | *"At what team size do microservices stop being overhead?"* | 20 min |
| 9 | [Data Systems, Law & Society](./09-module-law-and-society.md) | *"How does GDPR break your append-only log?"* | 20 min |
| 10 | [Chapter 1 Final Assessment](./10-module-final-assessment.md) | *Full scenario-based exam covering all trade-offs* | 30 min |

---

## What You'll Be Able To Do After This Chapter

✅ Explain to a non-technical stakeholder why OLTP and OLAP need different systems  
✅ Make a justified cloud vs. self-hosting recommendation for a given workload  
✅ Argue for or against distributing a system across multiple nodes  
✅ Design the high-level data flow of an organization (operational → ETL → warehouse/lake)  
✅ Identify when a system is a "system of record" vs. "derived data"  
✅ Anticipate GDPR implications in data architecture decisions  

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

**Total estimated time: ~3.5 hours**  
**Recommended pace: 2-3 modules per session**

Let's begin → [Module 1: The Anatomy of Data-Intensive Apps](./01-module-anatomy-of-data-intensive-apps.md)
