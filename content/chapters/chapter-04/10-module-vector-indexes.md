---
book_pages: "147-149"
pdf_pages: "171-173"
---

# Module 10: Vector Embeddings & Vector Indexes

## 🎯 Learning Objective
Understand how semantic search uses vector embeddings and distance functions to find documents by meaning, and choose between flat, IVF and HNSW vector indexes based on the accuracy–speed trade-off.

---

## 🎭 Situation: The Help Center That Can't Find Anything

Your SaaS help center has **45,000 articles**, and you're building an AI assistant that uses retrieval-augmented generation (RAG): it searches the help center and passes the best articles to an LLM. Keyword search fails constantly. Users who type "how do I close my account" never see the article titled **"Canceling your subscription"**, because the two share no words.

An engineer has already turned every article into a 1,536-number vector with an embedding model and stored them in PostgreSQL with **pgvector**. The first prototype compares the query against all 45,000 vectors on every search and takes 900 ms. With plans to index **20 million** community posts next year, the team lead asks:

> *"Why don't our normal indexes work for this? And which vector index should we use without making answers worse?"*

---

## 🤔 YOUR TURN — Search by Meaning

```
QUESTION_1:
1. What is semantic search, and why does keyword search (even with typo
   handling and synonyms) miss "close my account" →
   "Canceling your subscription"?
2. What is a vector embedding? Using the book's three-dimensional
   example (agriculture, vegetables, star schemas), explain what
   "close" means.
3. Name the two distance functions the book mentions and what each
   measures.
4. The word "vector" also appeared in "vectorized processing" (Module
   8). Is it the same idea?
5. Describe the steps of a semantic search query from the moment the
   user types it.
```

```
CORRECT_ANSWER_1:
1. Semantic search tries to understand document concepts and user
   intent, going beyond synonyms and typos. Keyword search matches terms,
   and "close my account" and "canceling your subscription" use
   completely different words even though they're close in meaning.

2. An embedding model (often an LLM) turns a document into a vector of
   floating-point values, a point in a multidimensional space.
   Semantically similar documents get vectors that are near each other.
   In the book's example, agriculture [0.38, 0.83, 0.41] and vegetables
   [0.36, 0.64, 0.67] are close, while star schemas [0.85, 0.10, -0.52]
   is far away. Real models use much larger vectors (often over 1,000
   numbers), and the individual numbers have no meaning we try to
   interpret.

3. Cosine similarity, which measures the cosine of the angle between two
   vectors, and Euclidean distance, which measures the straight-line
   distance between two points.

4. No. In vectorized processing, a vector is a batch of values processed
   with optimized code. In embeddings, a vector is an array of
   floating-point numbers representing a location in a multidimensional
   space.

5. The query (plus context such as the user's location) is fed to the
   embedding model, which produces the query's vector embedding. The
   search engine then uses a vector index to find the documents whose
   vectors are closest to the query vector.

GRADING_RUBRIC:
- Must define semantic search as matching meaning or intent, not words
- Must define embeddings as points in a multidimensional space where
  similar documents are near each other, using or paraphrasing the
  book's example
- Must name cosine similarity (angle) and Euclidean distance (straight
  line)
- Must distinguish the two meanings of "vector"
- Must describe query → embedding model → vector index → nearest
  documents
- Bonus: mentioning RAG or multimodal models (text and images in one
  model)
```

---

## 📖 The Reveal: Vector Embeddings

**Semantic search** goes beyond synonyms and typos to understand **concepts and intent**. It's central to AI applications such as **retrieval-augmented generation (RAG)**, where search results are fed into an LLM's output.

An **embedding model** turns a document into a **vector embedding**: an array of floating-point numbers that places it in a multidimensional space, with **semantically similar documents near each other**.

```
                         ▲ dim 2
   vegetables  •         │
   [0.36, 0.64, 0.67]  • agriculture [0.38, 0.83, 0.41]
                         │
                         │
                         │                    • star schemas
                         └──────────────────────────────────► dim 1
                                                [0.85, 0.10, -0.52]
```

Real embeddings have **over 1,000 dimensions**. We don't interpret the individual numbers; they're just the model's way of pointing to a location. Distance is measured with **cosine similarity** (the angle) or **Euclidean distance** (the straight line).

Early models such as **Word2Vec, BERT and GPT** worked on text. Later ones handle video, audio and images, and **multimodal** models embed several modalities with a single model.

⚠️ "Vector" here ≠ "vectorized processing". There, a vector is a batch of values. Here, it's a location in space.

---

## 🤔 YOUR TURN — Choose a Vector Index

```
QUESTION_2:
1. Why can't you just use an R-tree (Module 9) for 1,536-dimensional
   vectors?
2. Describe the three vector index types from the book: flat, IVF and
   HNSW. For each, say whether results are exact or approximate.
3. For IVF, what are "probes", and what happens when you increase
   them?
4. Explain how an HNSW query moves through the layers.
5. Recommend an index for (a) today's 45,000 articles and (b) next
   year's 20 million posts. Name libraries or tools from the book that
   support them.
```

```
CORRECT_ANSWER_2:
1. R-trees don't work well for vectors with many dimensions, so
   specialized vector indexes are used.

2. Flat: vectors are stored as they are, and a query measures its
   distance to every vector. Accurate (exact) but slow. IVF (inverted
   file): the vector space is clustered into partitions (centroids), so
   a query compares against fewer vectors. Faster but approximate: a
   query and a document can fall into different partitions even though
   they're close. HNSW (Hierarchical Navigable Small World): several
   layers, each a graph whose nodes are vectors and whose edges connect
   nearby vectors. Also approximate.

3. Probes are the number of partitions a query checks. More probes make
   results more accurate but slower, because more vectors are compared.

4. Start by finding the nearest vector in the top layer, which has few
   nodes. Move to the same node in the layer below, which is more densely
   connected, and follow its edges toward vectors closer to the query.
   Repeat until the last layer is reached.

5. a) 45,000 vectors: a flat index may be acceptable if latency allows,
      since it's exact; the 900 ms suggests moving to an approximate
      index (IVF or HNSW) if the latency target is tighter.
   b) 20 million: a flat scan is too slow, so use IVF (tune probes for
      accuracy vs speed) or HNSW. Tools: PostgreSQL's pgvector supports
      both IVF and HNSW; Facebook's Faiss library has several variations
      of each. Measure recall against a flat index on a sample.

GRADING_RUBRIC:
- Must state that R-trees don't work well with many dimensions
- Must describe flat (exact, slow), IVF (partitions, approximate) and
  HNSW (layered proximity graphs, approximate)
- Must explain the probes trade-off
- Must describe top-down layer navigation
- Must recommend approximate indexes at large scale, naming pgvector
  and/or Faiss
- Bonus: proposing to measure the approximate index's accuracy against
  an exact flat search
```

---

## 📖 The Reveal: Vector Indexes

A **vector index** stores the embeddings of a collection of documents. You pass in the query's embedding and get back the documents whose vectors are **closest**. The R-trees from Module 9 **don't work well with many dimensions**, so specialized indexes are used:

| Index | How it works | Accuracy | Speed |
|---|---|---|---|
| **Flat** | Store vectors as they are; compare the query with **every** vector | Exact | Slow |
| **IVF** (inverted file) | Cluster the space into **partitions (centroids)**; check only some of them (**probes**) | Approximate: near neighbors may sit in another partition | Faster; more probes = more accurate but slower |
| **HNSW** (Hierarchical Navigable Small World) | Layers of **proximity graphs**; start in the sparse top layer, descend into denser layers toward the query | Approximate | Fast |

```
HNSW search (simplified)

Layer 2 (few nodes):     A ─────────────── B            ← find nearest entry point
                                           │
Layer 1:                 A ──── C ──── D ── B            ← follow edges closer to query
                                      │
Layer 0 (all vectors):   ... E ─ F ─ G ─ H ...           ← final nearest neighbors
                                  ▲
                                query
```

Many vector databases implement IVF and HNSW. **Faiss** offers several variations of each, and **PostgreSQL's pgvector** supports both. The full details of the IVF and HNSW algorithms are beyond the book's scope, but their original papers are good references.

---

## 🧪 Checkpoint Quiz

### Q1: Keyword, Fuzzy or Semantic?
```
QUESTION:
Which search technique (exact full-text, edit-distance/fuzzy,
trigram, or semantic vector search) best handles each query?
a) "refund" should match "refunds" and "refund"
b) "recieve" should match "receive"
c) "my card got charged twice" should match an article titled
   "Duplicate payments"
d) Find log lines containing "ERR-40"
```
```
CORRECT_ANSWER:
a) Full-text search with handling of grammatical forms (stemming); a
   standard inverted index.
b) Fuzzy search by edit distance (e.g., Lucene's Levenshtein automata):
   "recieve" is a small edit away from "receive".
c) Semantic vector search: the meanings are close but the words differ.
d) A trigram index (substring search of three or more characters).

GRADING_RUBRIC:
- a full-text, b edit distance, c semantic, d trigram
- Bonus: noting that real systems often combine several techniques
```

### Q2: Tune IVF
```
QUESTION:
Your IVF index answers in 15 ms, but evaluation shows that 12% of the
time the truly closest article is missing from the results. What knob
does the book describe, what does turning it do, and why does the
problem happen in the first place?
```
```
CORRECT_ANSWER:
Increase the number of probes, i.e., the number of partitions each query
checks. More probes compare more vectors, so results are more accurate,
but queries get slower. The problem happens because IVF clusters the
space into partitions and only searches some of them: a query and a
closely related document can fall into different partitions even though
they're near each other.

GRADING_RUBRIC:
- Must name probes and the accuracy vs speed trade-off
- Must explain the partition boundary cause
```

### Q3: Distance Intuition
```
QUESTION:
Using the book's example vectors, which page is closer to agriculture
[0.38, 0.83, 0.41]: vegetables [0.36, 0.64, 0.67] or star schemas
[0.85, 0.10, -0.52]? Explain without exact computation, and say what
this means for a search engine.
```
```
CORRECT_ANSWER:
Vegetables. Its values are similar to agriculture's on every dimension
(0.36 vs 0.38, 0.64 vs 0.83, 0.67 vs 0.41), while star schemas differs a
lot (0.85 vs 0.38, 0.10 vs 0.83, and even a negative third value), so by
Euclidean distance or by angle, vegetables is much nearer. A search
engine would return the vegetables page for a query embedded near
agriculture, because embedding models put semantically similar
documents near each other.

GRADING_RUBRIC:
- Must choose vegetables
- Must justify by comparing the components (or angle or distance)
- Must link nearness to semantic similarity
```

---

## 💡 Key Takeaway

> **Semantic search turns documents and queries into vector embeddings where nearness means similar meaning, and because R-trees fail in high dimensions it uses vector indexes: flat (exact but slow) or IVF and HNSW (approximate, much faster, tunable for accuracy).**

---

## 🔗 What's Next

You've seen every storage engine and index in the chapter. Time to combine them in realistic architecture decisions.

→ [Module 11: Chapter 4 Final Assessment](./11-module-final-assessment.md)
