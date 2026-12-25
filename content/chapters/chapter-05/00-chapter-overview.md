# Chapter 5: Encoding and Evolution

## 🗺️ Learning Journey Map

> *"Everything changes and nothing stands still."* — Heraclitus of Ephesus, as quoted by Plato

Applications change all the time, and when features change, the data they store usually changes too. But in a real system you can't change everything at once: servers are upgraded a few at a time, and users install app updates whenever they feel like it. Old and new code, and old and new data formats, end up running side by side.

This chapter is about surviving that. It looks at how data is turned into bytes (JSON, XML, Protocol Buffers, Avro and others), how each format copes with schema changes, and how encoded data flows between processes: through databases, web services and RPC, workflow engines, and message brokers.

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
| 1 | [Backward & Forward Compatibility](./01-module-compatibility.md) | *"What happens when old and new code read each other's data?"* | 15 min |
| 2 | [Language-Specific Formats, JSON, XML & CSV](./02-module-textual-formats.md) | *"Why can't JavaScript read a post ID correctly?"* | 20 min |
| 3 | [Binary JSON & Protocol Buffers](./03-module-protocol-buffers.md) | *"How do 81 bytes of JSON become 33, and why do field tags matter forever?"* | 25 min |
| 4 | [Avro: Writer's and Reader's Schemas](./04-module-avro.md) | *"How do you decode data that carries no field names and no tags?"* | 25 min |
| 5 | [The Merits of Schemas & Dataflow Through Databases](./05-module-schemas-and-databases.md) | *"Why does data outlive code?"* | 20 min |
| 6 | [Web Services, REST & the Problems with RPC](./06-module-rest-and-rpc.md) | *"Why isn't a network call just a function call?"* | 20 min |
| 7 | [Load Balancing, Service Discovery & Evolving APIs](./07-module-discovery-and-api-evolution.md) | *"How does a client find a service, and how do you change its API without breaking anyone?"* | 20 min |
| 8 | [Durable Execution & Workflows](./08-module-durable-execution.md) | *"How do you charge a card exactly once across five services?"* | 20 min |
| 9 | [Event-Driven Architectures: Brokers & Actors](./09-module-event-driven.md) | *"When should services talk through a message broker instead of calling each other?"* | 20 min |
| 10 | [Chapter 5 Final Assessment](./10-module-final-assessment.md) | *Full scenario-based exam covering encodings and dataflow* | 30 min |

---

## What You'll Be Able To Do After This Chapter

✅ Define backward and forward compatibility and say which one each situation needs  
✅ Explain the risks of language-specific serialization  
✅ Spot the pitfalls of JSON, XML and CSV: numbers, binary data, schemas  
✅ Explain how Protocol Buffers encodes data and which schema changes are safe  
✅ Explain Avro's writer's and reader's schemas and its evolution rules  
✅ Argue for schema-based binary formats, and know when JSON is fine  
✅ Explain why data outlives code and what that means for databases  
✅ List why a remote call is fundamentally different from a local one  
✅ Compare load balancers, DNS, service discovery and service meshes  
✅ Explain how durable execution gives workflows exactly-once semantics, and its pitfalls  
✅ Choose between RPC, message brokers and actors for a given dataflow  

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

Let's begin → [Module 1: Backward & Forward Compatibility](./01-module-compatibility.md)
