# Chapter 2: Defining Non-Functional Requirements

## 🗺️ Learning Journey Map

> *"The Internet was done so well that most people think of it as a natural resource like the Pacific Ocean, rather than something that was man-made."* — Alan Kay

Every application has **functional requirements**: the screens, buttons and operations it must offer. This chapter is about the other list, the one that often isn't written down: the app should be **fast**, **reliable**, **scalable** and **easy to maintain**. As Kleppmann puts it, an app that is unbearably slow or unreliable might as well not exist.

You won't just learn the vocabulary. You will be put in situations where you have to set a latency target, decide which fault to tolerate, or push back on premature scaling, *before* you see how the book reasons about it.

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
| 1 | [Case Study: Social Network Home Timelines](./01-module-home-timelines.md) | *"Should you do the work when a post is written, or when a timeline is read?"* | 20 min |
| 2 | [Throughput, Response Time & Overload](./02-module-throughput-response-time.md) | *"Why does a server at 95% utilization feel ten times slower than one at 50%?"* | 20 min |
| 3 | [Percentiles & Tail Latency](./03-module-percentiles-tail-latency.md) | *"Your average is 120 ms. Why are your best customers still complaining?"* | 20 min |
| 4 | [SLOs, SLAs & Measuring Latency in Practice](./04-module-slos-slas.md) | *"How do you turn 'the app should be fast' into a number you can be held to?"* | 20 min |
| 5 | [Faults, Failures & Fault Tolerance](./05-module-faults-and-fault-tolerance.md) | *"Is a dead disk a fault or a failure? It depends where you stand."* | 15 min |
| 6 | [Hardware & Software Faults](./06-module-hardware-software-faults.md) | *"Why does one bug take down 1,000 servers when 1,000 disks rarely die together?"* | 25 min |
| 7 | [Humans & Reliability](./07-module-humans-and-reliability.md) | *"An engineer's config push caused the outage. Do you fire them?"* | 20 min |
| 8 | [Scalability](./08-module-scalability.md) | *"'Is it scalable?' is the wrong question. What's the right one?"* | 25 min |
| 9 | [Maintainability: Operability, Simplicity, Evolvability](./09-module-maintainability.md) | *"Most of a system's cost comes after launch. How do you design for that?"* | 20 min |
| 10 | [Chapter 2 Final Assessment](./10-module-final-assessment.md) | *Full scenario-based exam covering all four non-functional requirements* | 30 min |

---

## What You'll Be Able To Do After This Chapter

✅ Reason about fan-out and decide when to precompute (materialize) results  
✅ Explain the difference between response time, service time, latency and queueing delay  
✅ Read a latency distribution and explain why p99 matters more than the mean  
✅ Write a concrete SLO and explain how it differs from an SLA  
✅ Distinguish faults from failures and identify single points of failure  
✅ Explain why software faults are more dangerous than hardware faults  
✅ Run (or argue for) a blameless postmortem  
✅ Describe load precisely and compare vertical, shared-disk and shared-nothing scaling  
✅ Evaluate a design for operability, simplicity and evolvability  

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

Let's begin → [Module 1: Case Study: Social Network Home Timelines](./01-module-home-timelines.md)
