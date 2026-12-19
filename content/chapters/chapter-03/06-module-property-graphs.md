---
book_pages: "84-92"
pdf_pages: "108-116"
---

# Module 6: Property Graphs, Cypher & Graph Queries in SQL

## 🎯 Learning Objective
Recognize when data is best modeled as a graph, understand the property graph model and how it maps onto relational tables, write a variable-length traversal in Cypher, and see why the same query is clumsy in SQL.

---

## 🎭 Situation: The Food Allergy App

You're building a meal-planning app. The data keeps growing new kinds of connections:

- People, where they were born and where they live (a city, a region, or just a state, depending on what users enter)
- Locations nested inside each other: a city within a département within a région within France within Europe; a city within a county within a state within the USA
- Allergens each person has, ingredients that contain each allergen, and recipes that use each ingredient

Your relational schema already has 14 tables and the team adds a new join table every sprint. The product manager wants a new feature:

> *"Show each user the recipes that are safe for everyone in their household to eat. And for our marketing team: find all users who were born in the US and now live in Europe."*

---

## 🤔 YOUR TURN — Model It

```
QUESTION_1:
1. Why is this data awkward to model in fixed relational tables or in
   self-contained documents?
2. Sketch it as a graph: what are the vertices, what are the edges, and
   what labels would you use?
3. "Born in the US and living in Europe": why is this hard to express
   with a fixed number of joins?
```

```
CORRECT_ANSWER_1:
1. Many-to-many relationships are everywhere (people–allergens,
   allergens–ingredients, ingredients–recipes, people–locations), the
   location hierarchy varies by country (départements and régions vs
   counties and states), and the granularity varies (a city for one
   person, only a state for another). Documents can't represent this web
   of connections; a relational schema would need ever more join tables
   and rigid structures.

2. Vertices: Person, Location, Allergen, Ingredient, Recipe. Edges:
   BORN_IN (Person → Location), LIVES_IN (Person → Location), WITHIN
   (Location → Location), ALLERGIC_TO (Person → Allergen), CONTAINS
   (Ingredient → Allergen), USES (Recipe → Ingredient), and maybe
   MARRIED_TO / HOUSEHOLD (Person ↔ Person). Properties like name and
   type live on vertices.

3. A person's BORN_IN or LIVES_IN edge may point to a city, a region, a
   state or a country, so you need to follow a chain of WITHIN edges of
   unknown length before reaching "United States" or "Europe". The
   number of joins isn't known in advance.

GRADING_RUBRIC:
- Must identify pervasive many-to-many relationships and the varying
  hierarchy/granularity
- Must propose sensible vertex labels and edge labels with directions
- Must explain the variable-length traversal problem
- Bonus: noting that graphs are good for evolvability (new kinds of
  vertices and edges can be added easily, like allergens)
```

---

## 📖 The Reveal: When Graphs Fit

The book's rule: if your data is mostly **one-to-many** (trees), use documents. If **many-to-many** relationships are very common, the relational model handles simple cases, but as connections get more complex, **a graph becomes more natural**.

A graph has **vertices** (nodes, entities) and **edges** (relationships, arcs). Examples: social graphs, the web graph (pages and links), road or rail networks. Algorithms like shortest path (navigation) and PageRank run on them.

Graphs can be stored as an **adjacency list** (each vertex stores its neighbors' IDs; good for traversals) or an **adjacency matrix** (good for machine learning). And they're not limited to one kind of vertex: **Facebook** maintains a single graph of people, locations, events, check-ins and comments; **search engines** use knowledge graphs of organizations, people and places.

---

## 📖 The Reveal: The Property Graph Model

In a **property graph** (Neo4j, Memgraph, KùzuDB…):

| Vertex | Edge |
|---|---|
| Unique identifier | Unique identifier |
| A **label** (the type of object) | The **tail** vertex (where it starts) |
| Outgoing edges, incoming edges | The **head** vertex (where it ends) |
| Properties (key-value pairs) | A **label** (kind of relationship) + properties |

You can think of it as two relational tables:

```sql
CREATE TABLE vertices (
    vertex_id   integer PRIMARY KEY,
    label       text,
    properties  jsonb
);
CREATE TABLE edges (
    edge_id     integer PRIMARY KEY,
    tail_vertex integer REFERENCES vertices (vertex_id),
    head_vertex integer REFERENCES vertices (vertex_id),
    label       text,
    properties  jsonb
);
CREATE INDEX edges_tails ON edges (tail_vertex);
CREATE INDEX edges_heads ON edges (head_vertex);
```

Important aspects: **any vertex can connect to any other** (no schema restricts it); you can traverse **forward and backward** (hence the two indexes); and **labels** let you store many kinds of information in one clean graph. The edges table is a generalized many-to-many join table.

One limitation: an edge links only **two** vertices, while a join table row can link three or more. You'd model that with an extra vertex per row, or a hypergraph.

---

## 🔑 Critical Concept: Cypher vs Recursive SQL

**Cypher** (from Neo4j, now the open standard openCypher; supported by Memgraph, KùzuDB, Amazon Neptune, Apache AGE and others) uses arrow notation:

```
MATCH
  (person) -[:BORN_IN]->  () -[:WITHIN*0..]-> (:Location {name:'United States'}),
  (person) -[:LIVES_IN]-> () -[:WITHIN*0..]-> (:Location {name:'Europe'})
RETURN person.name
```

`:WITHIN*0..` means "follow a WITHIN edge zero or more times", like `*` in a regular expression. Being declarative, the database can execute it in different ways: scan all people, or start from the two Location vertices (via an index on `name`) and work backward along incoming edges.

In SQL, every edge traversed is a **join with the edges table**, and the number of joins isn't fixed. You need **recursive common table expressions** (`WITH RECURSIVE`):

```sql
WITH RECURSIVE
  in_usa(vertex_id) AS (
      SELECT vertex_id FROM vertices
        WHERE label = 'Location' AND properties->>'name' = 'United States'
    UNION
      SELECT edges.tail_vertex FROM edges
        JOIN in_usa ON edges.head_vertex = in_usa.vertex_id
        WHERE edges.label = 'within'
  ),
  -- ... in_europe, born_in_usa, lives_in_europe built the same way ...
SELECT vertices.properties->>'name'
FROM vertices
JOIN born_in_usa     ON vertices.vertex_id = born_in_usa.vertex_id
JOIN lives_in_europe ON vertices.vertex_id = lives_in_europe.vertex_id;
```

The book's verdict: **a 4-line Cypher query requires 31 lines in SQL**, which "shows how much of a difference the right choice of data model and query language can make". And there's more to handle (cycles, breadth-first vs depth-first). The **GQL** ISO standard, based on Cypher, was published in **2024** and may bring more uniformity.

---

## 🤔 YOUR TURN — Extend the Graph

```
QUESTION_2:
1. Write a Cypher query that finds recipes a given person (name 'Lucy')
   can safely eat: recipes that use no ingredient containing an allergen
   Lucy is allergic to. Assume labels Person, Recipe, Ingredient,
   Allergen and edges ALLERGIC_TO, USES, CONTAINS. (Approximate syntax
   is fine; explain your logic.)
2. Next month you add a new kind of data: "dietary preference" (vegan,
   halal…). What changes in the graph? What would change in a relational
   schema?
```

```
CORRECT_ANSWER_2:
1. One possible answer:
   MATCH (lucy:Person {name:'Lucy'}), (r:Recipe)
   WHERE NOT EXISTS {
     MATCH (r) -[:USES]-> (:Ingredient) -[:CONTAINS]-> (a:Allergen)
           <-[:ALLERGIC_TO]- (lucy)
   }
   RETURN r.name
   Logic: for each recipe, check that there is no path recipe → uses →
   ingredient → contains → allergen ← allergic_to ← Lucy.

2. Graph: add Preference vertices and edges (Person -[:FOLLOWS]->
   Preference, Ingredient -[:VIOLATES]-> Preference or Recipe
   -[:SUITABLE_FOR]-> Preference). Existing data and queries are
   unaffected. Relational: new tables (preferences, person_preferences,
   ingredient_preferences) and migrations, plus new joins in queries.
   The book notes graphs are good for evolvability: they can easily be
   extended as the application's data structures change.

GRADING_RUBRIC:
- Must express "no path from recipe to an allergen Lucy has" (exact
  syntax not required; logic must be right)
- Must show the graph extension as new vertex/edge labels without
  disturbing existing data
- Must contrast with relational schema changes
- Bonus: using the word "evolvability"
```

---

## 🧪 Checkpoint Quiz

### Q1: Why Two Indexes?
```
QUESTION:
In the relational representation of a property graph, why are there
indexes on both tail_vertex and head_vertex?
```
```
CORRECT_ANSWER:
So that, given any vertex, you can efficiently find both its outgoing
edges (edges where it's the tail) and its incoming edges (edges where
it's the head), allowing you to traverse the graph both forward and
backward. For example, the Cypher query may be executed by starting from
"Europe" and following incoming WITHIN edges.

GRADING_RUBRIC:
- Must explain outgoing vs incoming edge lookup
- Must connect it to traversing in both directions
```

### Q2: Reading *0..
```
QUESTION:
Explain what -[:WITHIN*0..]-> means in Cypher, and why "0" matters in
the "born in the US" query.
```
```
CORRECT_ANSWER:
It means follow a WITHIN edge zero or more times, like * in a regular
expression. Zero matters because the BORN_IN edge might point directly
to the "United States" vertex itself (e.g., someone whose birthplace is
recorded only as a country). With *1.., that person wouldn't match;
with *0.., the target can be the location itself or anything that
eventually lies within it.

GRADING_RUBRIC:
- Must say "zero or more WITHIN edges"
- Must explain the case where the edge points directly to the target
```

### Q3: The Cost of the Wrong Model
```
QUESTION:
The book shows the same query as 4 lines of Cypher and 31 lines of SQL.
Besides length, name two difficulties of graph traversals in SQL.
```
```
CORRECT_ANSWER:
- The number of joins isn't known in advance, so you need recursive
  CTEs (WITH RECURSIVE), which are clumsy.
- You must handle cycles in the graph and choose between breadth-first
  and depth-first traversal.
- Vendors differ: Oracle has its own "hierarchical" extension, so
  portability suffers.
(Also acceptable: harder to read and maintain; easier to make mistakes.)

GRADING_RUBRIC:
- Two valid difficulties
- Variable number of joins / recursive CTEs, cycles, traversal order and
  vendor differences are from the book
```

---

## 💡 Key Takeaway

> **When many-to-many relationships are everywhere, model the data as a graph: a property graph is essentially a vertices table plus an edges table, and Cypher's variable-length patterns (like WITHIN*0..) express in 4 lines traversals that take 31 lines of recursive SQL.**

---

## 🔗 What's Next

Property graphs and Cypher are one way to do graphs. Triples, SPARQL and Datalog are another, and GraphQL, despite its name, is something else entirely.

→ [Module 7: Triple Stores, SPARQL, Datalog & GraphQL](./07-module-triples-datalog-graphql.md)
