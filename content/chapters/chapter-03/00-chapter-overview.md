# Chapter 3: Data Models and Query Languages

## 🗺️ Learning Journey Map

> *"The limits of my language mean the limits of my world."* — Ludwig Wittgenstein

Kleppmann calls data models "perhaps the most important part of developing software", because they shape not only how the software is written but also how we think about the problem we're solving. This chapter compares the relational model, the document model, graph models, event sourcing and DataFrames, plus the query languages that go with them.

There is no winner. Each model makes some data and some queries easy, and others awkward. You'll be asked to pick a model, design a schema or write a query *before* you see how the book reasons about it.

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
| 1 | [Data Models as Layers & Declarative Queries](./01-module-layers-and-declarative-queries.md) | *"Why do you tell SQL what you want, but not how to get it?"* | 15 min |
| 2 | [The Object-Relational Mismatch & the Document Model](./02-module-relational-vs-document.md) | *"Should a résumé be five tables or one JSON document?"* | 20 min |
| 3 | [Normalization, Denormalization & Joins](./03-module-normalization.md) | *"Store the ID or store the text?"* | 20 min |
| 4 | [Many-to-Many Relationships & Schemas for Analytics](./04-module-many-to-many-and-star-schemas.md) | *"Why do data warehouses look like stars?"* | 20 min |
| 5 | [Choosing a Model: Schema Flexibility, Locality & Convergence](./05-module-choosing-a-model.md) | *"Is 'schemaless' really schemaless?"* | 25 min |
| 6 | [Property Graphs, Cypher & Graph Queries in SQL](./06-module-property-graphs.md) | *"Why does a 4-line Cypher query take 31 lines of SQL?"* | 25 min |
| 7 | [Triple Stores, SPARQL, Datalog & GraphQL](./07-module-triples-datalog-graphql.md) | *"Which graph query language fits which job, and why is GraphQL so limited?"* | 25 min |
| 8 | [Event Sourcing & CQRS](./08-module-event-sourcing-cqrs.md) | *"What if you only ever appended facts, and derived everything else?"* | 25 min |
| 9 | [DataFrames, Matrices & Arrays](./09-module-dataframes.md) | *"How does a table of ratings become a matrix for machine learning?"* | 15 min |
| 10 | [Chapter 3 Final Assessment](./10-module-final-assessment.md) | *Full scenario-based exam covering all data models* | 30 min |

---

## What You'll Be Able To Do After This Chapter

✅ Explain what a declarative query language buys you over hand-written algorithms  
✅ Spot the object-relational mismatch and the N+1 query problem  
✅ Decide when a one-to-many tree belongs in a single document  
✅ Choose between normalized and denormalized data, and justify it  
✅ Design a star or snowflake schema for a data warehouse  
✅ Compare schema-on-read with schema-on-write, and plan a schema change  
✅ Model connected data as a property graph or triples and query it with Cypher, SPARQL or Datalog  
✅ Explain what GraphQL deliberately can't do, and why  
✅ Design an event-sourced system with CQRS read models, and name its pitfalls  
✅ Explain when DataFrames and matrices beat relational tables  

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

Let's begin → [Module 1: Data Models as Layers & Declarative Queries](./01-module-layers-and-declarative-queries.md)
