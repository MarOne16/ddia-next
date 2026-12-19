---
book_pages: "92-101"
pdf_pages: "116-125"
---

# Module 7: Triple Stores, SPARQL, Datalog & GraphQL

## 🎯 Learning Objective
Understand the triple store and RDF model, compare SPARQL and Datalog with Cypher for recursive graph queries, and explain why GraphQL is deliberately limited and what trade-offs its responses make.

---

## 🎭 Situation: Three Teams, Three "Graph" Projects

At a media company, three teams each say they're "doing graphs":

- **Knowledge team**: builds a knowledge graph of people, places and organizations mentioned in articles, and wants to merge it with public data from **Wikidata** without name clashes.
- **Compliance team**: needs rules like "a user can view a document if they belong to a group that is, directly or through nested groups, granted access to a folder containing it" and wants to build such rules step by step.
- **Mobile team**: wants the app to fetch exactly the fields each screen needs (channels, latest 50 messages, sender name and picture) in one request, without asking the backend team for a new endpoint each time.

The CTO wants one "graph technology" for all three:

> *"They all have 'graph' in the name. Can't we just pick one?"*

---

## 🤔 YOUR TURN — Match the Tool

```
QUESTION_1:
For each team, which model or language from this chapter fits best:
triple store/RDF with SPARQL, Datalog, or GraphQL? Justify each choice,
and explain why GraphQL would be a poor choice for the compliance team's
rule.
```

```
CORRECT_ANSWER_1:
- Knowledge team → triple store / RDF + SPARQL. RDF was designed for
  internet-wide data exchange: subjects, predicates and objects are
  often URIs, so your "within" and someone else's "within" don't clash
  when data is combined. Wikidata publishes graph data in structured
  form, and SPARQL supports recursive path queries.

- Compliance team → Datalog. Complex queries are built up rule by rule,
  each rule deriving a virtual table from facts or other rules, and
  rules can be recursive (perfect for nested groups and folders).
  (Cypher or SPARQL could also express it, but Datalog's rule-by-rule
  style matches "build rules step by step".)

- Mobile team → GraphQL. It lets client software request a JSON document
  with exactly the structure and fields needed to render its UI, and
  developers can change queries in client code without changing
  server-side APIs.

GraphQL is a poor fit for the compliance rule because it intentionally
doesn't allow recursive queries or arbitrary search conditions (unless
the service owners explicitly offer them), since queries come from
untrusted clients and must not be expensive to run.

GRADING_RUBRIC:
- Must map knowledge graph → RDF/SPARQL with the URI/namespace argument
- Must map recursive rules → Datalog (accept Cypher/SPARQL with
  justification)
- Must map client-shaped fetching → GraphQL
- Must explain that GraphQL forbids recursion and arbitrary searches
  because queries are untrusted
- Key insight: "graph" in the name doesn't mean the same kind of tool;
  GraphQL can run on any database
```

---

## 📖 The Reveal: Triple Stores and RDF

The **triple store** model is mostly equivalent to property graphs, with different words. Everything is a three-part statement: **(subject, predicate, object)**, as in (Jim, likes, bananas).

- The **subject** is a vertex.
- The **object** is either a **primitive value** (then predicate + object are a property: `(lucy, birthYear, 1989)`) or **another vertex** (then the predicate is an edge: `(lucy, marriedTo, alain)`).

In the **Turtle** format:

```
@prefix : <urn:example:>.
_:lucy     a :Person;   :name "Lucy";          :bornIn _:idaho.
_:idaho    a :Location; :name "Idaho";         :type "state";   :within _:usa.
_:usa      a :Location; :name "United States"; :type "country"; :within _:namerica.
_:namerica a :Location; :name "North America"; :type "continent".
```

(Real systems add metadata: Amazon Neptune uses quads with a graph ID; Datomic uses 5-tuples with a transaction ID and a deletion flag.)

Turtle encodes the **Resource Description Framework (RDF)**, designed for the **Semantic Web**. The Semantic Web as originally envisioned didn't succeed, but its legacy lives on: JSON-LD, biomedical ontologies, Facebook's Open Graph protocol (link unfurling), Wikidata, Schema.org. RDF's quirk: predicates are often **URIs** (`<http://my-company.com/namespace#within>`), so data from different sources can be combined without conflicts. The URI needn't resolve to anything; it's just a namespace.

**SPARQL** queries RDF. It predates Cypher, and Cypher borrowed its pattern matching:

```
PREFIX : <urn:example:>
SELECT ?personName WHERE {
  ?person :name ?personName.
  ?person :bornIn  / :within* / :name "United States".
  ?person :livesIn / :within* / :name "Europe".
}
```

Since RDF uses predicates for both properties and edges, the same syntax matches both.

---

## 📖 The Reveal: Datalog

**Datalog** comes from 1980s academic research, a subset of Prolog. Less known, but "very expressive" and especially powerful for complex queries; used by Datomic, LogicBlox, CozoDB and LinkedIn's LIquid. It's relational, not graph-based, but recursive graph queries are its strength.

Data are **facts** (rows): `location(2, "United States", "country").`, `within(3, 2).`, `born_in(100, 3).` Queries are **rules** that derive virtual tables:

```
within_recursive(LocID, PlaceName) :- location(LocID, PlaceName, _).    /* Rule 1 */
within_recursive(LocID, PlaceName) :- within(LocID, ViaID),             /* Rule 2 */
                                      within_recursive(ViaID, PlaceName).
migrated(PName, BornIn, LivingIn)  :- person(PersonID, PName),          /* Rule 3 */
                                      born_in(PersonID, BornID),
                                      within_recursive(BornID, BornIn),
                                      lives_in(PersonID, LivingID),
                                      within_recursive(LivingID, LivingIn).
us_to_europe(Person) :- migrated(Person, "United States", "Europe").   /* Rule 4 */
```

A rule applies when all patterns on the right of `:-` match; then it's as if the left side were added to the database. Rule 2 **calls itself**, which is how Datalog traverses graphs: Idaho is within the US, the US within North America, so Idaho is within North America. Cypher and SPARQL "jump in right away with SELECT"; Datalog builds up "a small step at a time", like breaking code into functions.

---

## 🔑 Critical Concept: GraphQL Is Restrictive on Purpose

**GraphQL** is for **OLTP**: it lets client software (a mobile app, a web frontend) request a JSON document with exactly the fields its UI needs:

```graphql
query ChatApp {
  channels {
    name
    recentMessages(latest: 50) {
      timestamp
      content
      sender { fullName imageUrl }
      replyTo { content sender { fullName } }
    }
  }
}
```

| GraphQL choice | Why |
|---|---|
| **No recursive queries, no arbitrary search conditions** (unless offered explicitly) | Queries come from **untrusted** clients; expensive queries could cause denial of service |
| Responses **mirror the query**: exactly the requested fields | Clients change UI needs without server changes |
| Data is **duplicated** in responses (sender name repeated per message; replied-to content copied) | Simpler to render the UI, at the cost of larger responses |
| Only joins **declared in the GraphQL schema** can be requested | The server controls what's allowed |

Costs: organizations often need tooling to translate queries into calls to internal REST/gRPC services, plus authorization, rate limiting and performance challenges. And despite the name, **GraphQL can run on any database**: relational, document or graph. The server can store data normalized and do the joins itself.

---

## 🧪 Checkpoint Quiz

### Q1: Triples to Graph
```
QUESTION:
Translate these triples into property-graph terms (vertices, edges,
properties):
(alain, name, "Alain")
(alain, bornIn, saintlo)
(saintlo, within, france)
(alain, birthYear, 1988)
```
```
CORRECT_ANSWER:
- Vertices: alain, saintlo, france.
- Properties: alain has name = "Alain" and birthYear = 1988 (the
  objects are primitive values, so predicate + object form a key-value
  property).
- Edges: alain -[bornIn]-> saintlo and saintlo -[within]-> france (the
  objects are other vertices, so the predicate is an edge label, the
  subject the tail, the object the head).

GRADING_RUBRIC:
- Must distinguish primitive objects (properties) from vertex objects
  (edges)
- Must get tail/head direction right
```

### Q2: Trace the Datalog
```
QUESTION:
Given the facts location(1, "North America", "continent"),
location(2, "United States", "country"), location(3, "Idaho", "state"),
within(2, 1), within(3, 2), and rules 1 and 2 from the module, list the
within_recursive facts that can be derived involving "North America",
in the order they'd be derived.
```
```
CORRECT_ANSWER:
1. Rule 1 on location(1, "North America", ...) →
   within_recursive(1, "North America")
2. Rule 2 with within(2, 1) and the previous fact →
   within_recursive(2, "North America")
3. Rule 2 with within(3, 2) and the previous fact →
   within_recursive(3, "North America")
So Idaho (3) is derived to be within North America.

GRADING_RUBRIC:
- Must list the three facts in order
- Must explain rule 1 as the base case and rule 2 as the recursive step
```

### Q3: GraphQL Duplication
```
QUESTION:
In a GraphQL response, a sender's name and picture URL are repeated in
every message they sent, and replied-to content is copied into each
reply. Why does GraphQL accept this duplication, and does it mean the
server stores data denormalized?
```
```
CORRECT_ANSWER:
GraphQL makes the design choice to accept larger responses to make it
simpler to render the UI from the requested data: the client gets
exactly the nested structure it needs, without extra requests (e.g., if
the replied-to message isn't among the 50 returned, returning only its
ID would force another request).

No: the server's database can store the data normalized (messages
with sender IDs and reply-to IDs) and perform the joins when answering
the query. The duplication is only in the response.

GRADING_RUBRIC:
- Must cite UI simplicity / avoiding extra requests as the reason
- Must say the server can store data normalized and join at query time
```

---

## 💡 Key Takeaway

> **Triple stores (RDF + SPARQL) express the same graphs as property graphs with namespaced predicates built for combining data, Datalog builds recursive queries rule by rule, and GraphQL, despite its name, is a deliberately restricted client-facing query language that forbids recursion and runs on any database.**

---

## 🔗 What's Next

So far, data has been queried in the same form it's written. What if you wrote data as a log of events and derived every query-friendly form from it?

→ [Module 8: Event Sourcing & CQRS](./08-module-event-sourcing-cqrs.md)
