---
book_pages: "105-108"
pdf_pages: "129-132"
---

# Module 9: DataFrames, Matrices & Arrays

## 🎯 Learning Objective
Understand the DataFrame model and how it differs from a relational table, how relational data is transformed into matrices for machine learning (sparse matrices, one-hot encoding), and where array databases fit.

---

## 🎭 Situation: The Recommendation Prototype

You work at a movie streaming service. The ratings table in PostgreSQL has **50 million rows**:

```
ratings(user_id, movie_id, rating, rated_at)   -- rating is 1 to 5
movies(movie_id, title, genre)                 -- genre: comedy, drama, horror, ...
```

A data scientist wants to train a recommendation model. Their plan:

> *"I'll pull the data into a Pandas DataFrame on my laptop, clean it up step by step, then turn it into a big matrix: one row per user, one column per movie. The ML library needs numbers only."*

A backend engineer objects:

> *"Why not just create that as a table in PostgreSQL? One column per movie?"*

---

## 🤔 YOUR TURN — Table or Matrix?

```
QUESTION_1:
1. Describe the user × movie matrix. Most users have rated only a tiny
   fraction of the 30,000 movies. What do we call such a matrix?
2. Why is "one column per movie" a poor fit for a relational table, but
   fine for DataFrames and array libraries?
3. A matrix can contain only numbers. How would you turn the genre
   column (a small fixed set of values) and the rated_at dates into
   numbers?
4. Why does the data scientist prefer step-by-step commands on a
   DataFrame over writing one big SQL query?
```

```
CORRECT_ANSWER_1:
1. Each row is a user, each column a movie, each cell the rating (like a
   pivot table in a spreadsheet). Most cells have no data: the matrix is
   sparse, which is fine.

2. With many thousands of columns, the matrix wouldn't fit well in a
   relational database (tables with tens of thousands of columns, mostly
   empty, and a schema change for every new movie). DataFrames and
   libraries offering sparse arrays (such as NumPy) handle such data
   easily.

3. Genre: one-hot encoding: one column per possible value ("comedy",
   "drama", "horror"…), with 1 in the column of the movie's genre and 0
   elsewhere (it also generalizes to movies with several genres). Dates:
   scale them to floating-point numbers within a suitable range.

4. Data scientists typically "wrangle" data incrementally into a form
   that answers their questions; DataFrames are manipulated through a
   series of commands that modify structure and content, usually on a
   private copy of the data (often on their own machine). DataFrames
   also offer many operations beyond what relational databases provide,
   and let data evolve gradually from relational form into a matrix.

GRADING_RUBRIC:
- Must describe the user × movie matrix and call it sparse
- Must explain why thousands of columns don't fit relational tables well
- Must describe one-hot encoding and scaling dates to floats
- Must explain the incremental wrangling workflow
- Bonus: once data is a numeric matrix, linear algebra (the basis of
  many ML algorithms) applies
```

---

## 📖 The Reveal: The DataFrame Model

The models so far serve both transaction processing and analytics. A few models appear mostly in **analytical or scientific** contexts and rarely in OLTP: **DataFrames** and **multidimensional arrays** such as matrices.

DataFrames are supported by **R**, **Pandas**, **Apache Spark**, **ArcticDB**, **Dask** and others. They're popular for preparing ML training data, exploration, statistics and visualization.

| | Relational table | DataFrame |
|---|---|---|
| Looks like | A table | A table or spreadsheet |
| Bulk operations | Yes (SQL) | Yes: apply a function to all rows, filter, group and aggregate, join (called **merge**) |
| How you work | A declarative query | A **series of commands** that modify structure and content |
| Where | Shared database | Often the data scientist's **private copy**, on their machine |
| Scope | Relational operators | Many more operations, often used very differently from relational modeling |

---

## 🔑 Critical Concept: From Relations to Matrices

A common use of DataFrames is turning relational-like data into a **matrix or multidimensional array**, the form many ML algorithms expect:

```
ratings (relational)                 matrix (users × movies)
user  movie  rating                          m1   m2   m3   ...  m30000
u1    m1     5                        u1  [  5    .    3    ...    .  ]
u1    m3     3              ──►       u2  [  .    4    .    ...    1  ]
u2    m2     4                        u3  [  .    .    .    ...    .  ]
u2    m30000 1                        (sparse: "." = no data)
```

Since a matrix holds only numbers:
- **Dates** are scaled to floating-point numbers in a suitable range.
- **Categorical columns** use **one-hot encoding**: a column per possible value, 1 for the matching value, 0 elsewhere.

Then **linear algebra**, the basis of many ML algorithms (e.g., recommending movies), can be applied.

Beyond ML:
- **Array databases** such as **TileDB** store large multidimensional arrays of numbers for scientific data: geospatial rasters, medical imaging, telescope observations.
- In **finance**, DataFrames represent time series of asset prices and trades.
- DataFrames were added to batch frameworks like **Spark** and **Flink** (Chapter 11).

---

## 🧪 Checkpoint Quiz

### Q1: One-Hot Encoding
```
QUESTION:
Movies have a genre from {comedy, drama, horror}. Show the one-hot
encoding for: Movie A (comedy), Movie B (horror), Movie C (comedy and
drama). Why not just encode comedy=1, drama=2, horror=3?
```
```
CORRECT_ANSWER:
            comedy  drama  horror
Movie A       1       0      0
Movie B       0       0      1
Movie C       1       1      0

Encoding genres as 1, 2, 3 would invent an order and a distance between
genres (as if horror were "more" than comedy, or drama halfway between)
that linear algebra would treat as meaningful. One-hot encoding avoids
that, and generalizes to movies with several genres, as Movie C shows.

GRADING_RUBRIC:
- Correct one-hot table, including two 1s for Movie C
- Must explain the false ordering/distance problem with integer codes
- Must mention multi-genre generalization (from the book)
```

### Q2: Who Uses What?
```
QUESTION:
Match each use case to the most fitting model: relational table,
DataFrame, array database.
a) Storing 20 years of satellite raster images on a regular grid
b) An analyst exploring and cleaning a CSV of 2 million customer orders
   before training a churn model
c) The orders table behind a checkout service
```
```
CORRECT_ANSWER:
a) Array database (e.g., TileDB): large multidimensional arrays of
   numbers, geospatial raster data on a regularly spaced grid.
b) DataFrame (e.g., Pandas): incremental wrangling for ML preparation,
   on a private copy of the data.
c) Relational table: OLTP; DataFrames and arrays rarely feature in
   OLTP systems.

GRADING_RUBRIC:
- a array DB, b DataFrame, c relational
- Must justify each
```

### Q3: Merge vs Join
```
QUESTION:
What does a DataFrame "merge" correspond to in a relational database,
and name two ways working with DataFrames differs from working with SQL.
```
```
CORRECT_ANSWER:
A merge corresponds to a relational join (combining rows from two
DataFrames based on a key).

Differences (any two):
- DataFrames are manipulated with a series of commands rather than a
  declarative query.
- Work usually happens on a private copy of the data, often on the data
  scientist's own machine, rather than in a shared database.
- DataFrame APIs offer many operations beyond relational ones (e.g.,
  pivoting into matrices) and are used very differently from typical
  relational modeling.

GRADING_RUBRIC:
- Merge = join
- Two valid differences consistent with the book
```

---

## 💡 Key Takeaway

> **DataFrames look like tables but are manipulated step by step on private copies, and they bridge relational data and the numeric matrices that ML needs, via sparse matrices, one-hot encoding and scaled values, while array databases like TileDB store large scientific arrays.**

---

## 🔗 What's Next

You've seen relational, document, graph, event-sourced and DataFrame models. Time to choose between them under pressure.

→ [Module 10: Chapter 3 Final Assessment](./10-module-final-assessment.md)
