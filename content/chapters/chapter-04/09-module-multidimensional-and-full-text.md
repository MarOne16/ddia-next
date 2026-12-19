---
book_pages: "145-147"
pdf_pages: "169-171"
---

# Module 9: Multidimensional & Full-Text Indexes

## 🎯 Learning Objective
Understand what a concatenated index can and can't do, why map searches need multidimensional indexes (R-trees, space-filling curves, grids), and how full-text search works under the hood: inverted indexes, postings lists, n-grams and fuzzy matching.

---

## 🎭 Situation: The Restaurant Finder

You work on a restaurant discovery app with **1.8 million restaurants**. Two features are slow:

**The map view.** When a user pans the map, the app runs:

```sql
SELECT * FROM restaurants WHERE latitude  > 51.4946 AND latitude  < 51.5079
                            AND longitude > -0.1162 AND longitude < -0.1004;
```

There's a B-tree index on `(latitude, longitude)`, yet the query is slow.

**The search box.** Users type things like "spicy ramen near the station" or misspell "piza", and the current `LIKE '%ramen%'` query scans every review.

The product lead asks:

> *"We indexed latitude and longitude together. Why isn't that enough? And can PostgreSQL do proper search, or do we need Elasticsearch?"*

---

## 🤔 YOUR TURN — The Map Query

```
QUESTION_1:
1. What is a concatenated index? Explain it with the book's phone book
   analogy: which queries can it answer, and which can't it?
2. Why can't the index on (latitude, longitude) answer the map query
   efficiently?
3. Name the approaches the book gives for two-dimensional range queries,
   with a concrete PostgreSQL example.
4. Give one non-geographic example of a multidimensional query from the
   book, and explain what a one-dimensional index would have to do
   instead.
```

```
CORRECT_ANSWER_1:
1. A concatenated index combines several fields into one key by
   appending one column to another, in an order the index definition
   specifies. Like a paper phone book indexed by (lastname, firstname),
   it can find everyone with a given last name, or a given lastname–
   firstname combination, but it's useless for finding everyone with a
   given first name.

2. Because of the sort order, the index can give all restaurants in a
   range of latitudes (at any longitude) or, at best, a range of
   longitudes for one exact latitude, but not both ranges at once. The
   query has to read a whole band of latitude across the globe and
   filter by longitude.

3. Translate the 2D location into a single number with a space-filling
   curve, then use a regular B-tree. More commonly, use a specialized
   spatial index such as an R-tree or Bkd-tree, which divides space so
   that nearby points are grouped in the same subtree; PostGIS
   implements R-trees using PostgreSQL's Generalized Search Tree (GiST).
   Regularly spaced grids of triangles, squares or hexagons are another
   option.

4. (Either) An e-commerce site searching products by a color range with
   a 3D index on (red, green, blue); or weather observations with a 2D
   index on (date, temperature) to find all observations in a year with
   temperatures between 25°C and 30°C. A one-dimensional index would
   have to scan all records in the year and filter by temperature, or
   vice versa.

GRADING_RUBRIC:
- Must define a concatenated index and use the phone book example
  correctly (last name works, first name alone doesn't)
- Must explain that only one range can be used efficiently
- Must name space-filling curves and R-trees/Bkd-trees, with PostGIS/GiST
- Must give a non-geographic example and the scan-then-filter
  alternative
- Bonus: mentioning hexagonal or square grids
```

---

## 📖 The Reveal: Multidimensional Indexes

B-trees and LSM-trees support range queries over **one attribute**. The most common multicolumn index, the **concatenated index**, just appends columns into one key:

```
Phone book index: (lastname, firstname) → phone number
  ✅ WHERE lastname = 'Martin'
  ✅ WHERE lastname = 'Martin' AND firstname = 'Lea'
  ❌ WHERE firstname = 'Lea'          (names are sorted by last name first)
```

A map query needs a range on **both** latitude and longitude at once, and a concatenated index can't do that. Options:

| Approach | How it works |
|---|---|
| **Space-filling curve** | Map (lat, lon) to a single number, then use a regular B-tree |
| **R-tree / Bkd-tree** | Divide space so nearby points share a subtree; PostGIS builds R-trees on PostgreSQL's **GiST** |
| **Grids** | Regularly spaced triangles, squares or hexagons |

Multidimensional indexes aren't only for maps: **(red, green, blue)** for products in a color range, **(date, temperature)** for "observations in 2024 between 25°C and 30°C". A 2D index narrows by both at once, where a 1D index must scan by one and filter by the other.

---

## 🤔 YOUR TURN — The Search Box

```
QUESTION_2:
1. The book says you can think of full-text search as a kind of
   multidimensional query. Explain this view. How many dimensions are
   there?
2. What is an inverted index? What is a postings list, and how can it be
   represented when document IDs are sequential?
3. How do you find all documents containing both "spicy" and "ramen"?
   Which earlier technique from this chapter does this resemble?
4. Users search for substrings like "amen" and misspellings like "piza".
   Explain trigram indexes (with their downside) and how Lucene handles
   typos.
5. Which tools does the book mention that work this way, and does
   PostgreSQL have anything similar?
```

```
CORRECT_ANSWER_2:
1. Each word that might appear in a text (a term) is a dimension. A
   document containing term x has a 1 in dimension x, otherwise 0.
   Searching for "red apples" looks for a 1 in the red dimension and,
   at the same time, a 1 in the apples dimension. The number of
   dimensions can be very large (one per term).

2. An inverted index is a key-value structure where the key is a term
   and the value is the list of IDs of all documents containing that
   term: the postings list. If document IDs are sequential numbers, the
   postings list can be a sparse bitmap where the nth bit is 1 if
   document n contains the term.

3. Load the bitmaps for "spicy" and "ramen" and compute their bitwise
   AND, which is efficient even when the bitmaps are run-length
   encoded. It's similar to a vectorized warehouse query that combines
   two conditions with AND (bitmap indexes in column stores).

4. Trigram (n-gram, n = 3) index: index all substrings of length 3, e.g.
   "hello" → hel, ell, llo. This allows searching for arbitrary
   substrings of at least three characters, even regular expressions;
   the downside is that trigram indexes are quite large. For typos,
   Lucene searches for words within a given edit distance (distance 1 =
   one letter added, removed or replaced) by storing the set of terms as
   a finite state automaton similar to a trie and turning it into a
   Levenshtein automaton.

5. Lucene, used by Elasticsearch and Solr: it stores the term →
   postings list mapping in SSTable-like sorted files merged in the
   background, the log-structured approach from earlier in the chapter.
   PostgreSQL's GIN index type also uses postings lists, for full-text
   search and for indexing inside JSON documents.

GRADING_RUBRIC:
- Must explain terms as dimensions with 0/1 values
- Must define the inverted index and postings list, and the bitmap
  representation
- Must describe AND of postings bitmaps and link it to vectorized or
  bitmap queries
- Must explain trigrams with their size downside, and edit distance
  with Levenshtein automata
- Must mention Lucene (Elasticsearch/Solr) with its SSTable-like files,
  and PostgreSQL GIN
- Bonus: noting that real search also needs language-specific
  processing, synonyms and grammatical forms (beyond the book's scope)
```

---

## 📖 The Reveal: Full-Text Search

Full-text search finds documents by **keywords that may appear anywhere** in the text. Real information retrieval is a specialist field: some Asian languages need a model to split text into words, and good search handles typos, grammatical forms and synonyms. The book leaves those details aside and shows the core data structure.

### The inverted index
```
term       postings list (document IDs)      as a bitmap (doc 0 … 7)
"ramen"  → [1, 2, 5, 7]                      0 1 1 0 0 1 0 1
"spicy"  → [0, 1, 4, 5]                      1 1 0 0 1 1 0 0
                                             ─────────────── AND
"spicy ramen"                                0 1 0 0 0 1 0 0  → docs 1 and 5
```

This is the same bitmap trick as column stores and vectorized execution (Modules 7–8). **Lucene** (behind **Elasticsearch** and **Solr**) stores term → postings in **SSTable-like sorted files merged in the background**, so LSM ideas show up here too. **PostgreSQL's GIN** index also uses postings lists, for full-text search and for indexing inside JSON documents.

### Beyond whole words

| Technique | What it enables | Cost |
|---|---|---|
| **n-grams / trigrams** ("hello" → hel, ell, llo) | Arbitrary substrings of ≥3 characters, even regular expressions | Indexes are **quite large** |
| **Edit distance** (Lucene) | Matching "piza" to "pizza" (one edit) | Terms stored as a **finite state automaton** (trie-like), turned into a **Levenshtein automaton** |

---

## 🧪 Checkpoint Quiz

### Q1: Which Index?
```
QUESTION:
Choose an index type for each query and explain briefly:
a) WHERE country = 'FR' AND city = 'Lyon' (always both, or just country)
b) Find delivery drivers within the rectangle currently visible on a map
c) Find support tickets containing the words "refund" and "duplicate"
d) Find products whose SKU contains the substring "X7Q"
```
```
CORRECT_ANSWER:
a) A concatenated B-tree index on (country, city): it serves queries on
   country alone or country + city.
b) A multidimensional (spatial) index such as an R-tree (e.g., PostGIS
   on GiST), or a space-filling curve or grid.
c) A full-text inverted index (Lucene/Elasticsearch, PostgreSQL GIN):
   intersect the postings lists for both terms.
d) A trigram index: it supports arbitrary substrings of three or more
   characters (at the cost of a large index).

GRADING_RUBRIC:
- a concatenated, b spatial/R-tree, c inverted index, d trigram
- Each with a short correct justification
```

### Q2: Column Order Matters
```
QUESTION:
You have a concatenated index on (lastname, firstname). Which of these
queries can use it efficiently, and why?
a) lastname = 'Diallo'
b) firstname = 'Amina'
c) lastname = 'Diallo' AND firstname LIKE 'A%'
```
```
CORRECT_ANSWER:
a) Yes: all entries with that last name are contiguous in the sort
   order.
b) No: entries are sorted by last name first, so people named Amina are
   scattered throughout the index.
c) Yes: within lastname = 'Diallo', entries are sorted by first name,
   so first names starting with A form a contiguous range.

GRADING_RUBRIC:
- a yes, b no, c yes
- Must explain using the sort order of the concatenated key
```

### Q3: Same Trick, Three Places
```
QUESTION:
The chapter uses bitmaps combined with bitwise AND/OR in three different
contexts. Name them and explain why bitmaps work well in all three.
```
```
CORRECT_ANSWER:
1. Bitmap-encoded columns in column stores (e.g., product_sk = 30 AND
   store_sk = 3).
2. Vectorized query execution, where operators return bitmaps that are
   combined with AND.
3. Full-text search, where postings lists are bitmaps over document IDs
   and multi-word queries are ANDs.
(Bonus: graph queries such as "followed by X and follows Y".)
Bitmaps work well because bitwise operations are extremely fast on
modern CPUs (tight loops, SIMD), they compress well with run-length
encoding when sparse, and they can be combined without decoding.

GRADING_RUBRIC:
- Must name all three contexts
- Must explain speed of bitwise operations and compression
- Bonus: graph queries
```

---

## 💡 Key Takeaway

> **A concatenated index only narrows by its leading column, so ranges on several dimensions at once need spatial indexes like R-trees, and full-text search treats each term as a dimension, using an inverted index of postings lists (often bitmaps) plus n-grams and edit-distance automata for substrings and typos.**

---

## 🔗 What's Next

Keyword search matches words. But a user searching for "close my account" wants the page titled "canceling your subscription", which shares none of them. That's semantic search, built on vector embeddings.

→ [Module 10: Vector Embeddings & Vector Indexes](./10-module-vector-indexes.md)
