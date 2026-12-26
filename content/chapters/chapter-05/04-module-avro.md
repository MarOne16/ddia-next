---
book_pages: "172-177"
pdf_pages: "196-201"
---

# Module 4: Avro: Writer's and Reader's Schemas

## 🎯 Learning Objective
Understand how Avro encodes data with no field names or tags, how it resolves differences between the writer's and reader's schemas, its rules for compatible schema changes, how readers find the writer's schema, and why Avro suits dynamically generated schemas.

---

## 🎭 Situation: The Nightly Database Export

Your data platform exports **180 PostgreSQL tables** every night to object storage for the analytics team. Today it uses CSV, and every time a developer adds or drops a column, the export breaks or the analysts' jobs misread the columns.

A data engineer proposes Avro:

> *"We'd generate an Avro schema from each table automatically every night. Column changes would just work."*

A backend engineer is skeptical:

> *"Avro bytes don't even contain field tags. If the schema changes, how could anyone decode last month's files?"*

---

## 🤔 YOUR TURN — Decoding Without Tags

```
QUESTION_1:
Here's the book's Avro schema for the example record, in Avro IDL:

record Person {
    string               userName;
    union { null, long } favoriteNumber = null;
    array<string>        interests;
}

1. Avro encodes the record in 32 bytes, the smallest so far. What's
   missing from the bytes compared to Protocol Buffers?
2. How does a decoder know where each field starts and what type it is?
   What does that imply about the schema used to decode?
3. Explain the writer's schema and the reader's schema. How does Avro
   decode data when they differ?
4. In schema resolution, what happens when (a) the fields are in a
   different order, (b) the writer has a field the reader doesn't,
   (c) the reader expects a field the writer didn't have?
```

```
CORRECT_ANSWER_1:
1. There are no field tags and no type annotations. The encoding is just
   the values concatenated: a string is a length prefix followed by
   UTF-8 bytes, an integer is a variable-length number, and nothing says
   which is which.

2. The decoder goes through the fields in the order they appear in the
   schema and uses the schema to know each field's datatype. So the data
   can only be decoded correctly if the reader knows the exact schema
   the writer used; a mismatch means incorrectly decoded data.

3. The writer's schema is whatever version the application used to
   encode the data (e.g., compiled into it). To decode, the reader uses
   two schemas: the writer's schema (identical to the one used for
   encoding) and the reader's schema (the fields and types the reading
   code expects, which may be older or newer). Avro compares the two and
   translates the data from the writer's schema into the reader's
   schema.

4. (a) No problem: fields are matched by name. (b) The field is ignored.
   (c) It's filled in with the default value declared in the reader's
   schema.

GRADING_RUBRIC:
- Must state that Avro bytes contain no tags or type information
- Must explain decoding in schema order and the need for the exact
  writer's schema
- Must define writer's and reader's schemas and the translation step
- Must answer: match by name, ignore extra writer fields, fill reader
  defaults
- Common misconception: thinking the reader's schema alone is enough to
  decode
```

---

## 📖 The Reveal: Avro's Two Schemas

**Apache Avro** started in 2009 as a Hadoop subproject because Protocol Buffers wasn't a good fit for Hadoop's use cases. It has two schema languages: **Avro IDL** for humans and a **JSON** form for machines:

```json
{
    "type": "record",
    "name": "Person",
    "fields": [
        {"name": "userName",       "type": "string"},
        {"name": "favoriteNumber", "type": ["null", "long"], "default": null},
        {"name": "interests",      "type": {"type": "array", "items": "string"}}
    ]
}
```

The encoding is **32 bytes**, the most compact of all: **nothing identifies fields or their datatypes**, just values one after another.

```
writer's schema (v1)                    reader's schema (v2)
─────────────────────                   ─────────────────────
userName        string    ───────────►  userName        string
favoriteNumber  long      ───────────►  favoriteNumber  long
interests       array     ──► ignored   (not in reader)
(not in writer)                    ┌──► photoUrl  string, default null
                                   └─── filled with default
```

- Fields are **matched by name**, so order doesn't matter.
- Fields only in the writer's schema are **ignored**.
- Fields only in the reader's schema get the **reader's default**.

In Protocol Buffers, encoding and decoding can use different schema versions directly. In Avro, decoding always needs **both** schemas.

---

## 🔑 Critical Concept: Avro's Evolution Rules

> To maintain compatibility, you may **add or remove only a field that has a default value**.

- **Forward compatibility** = the writer has a *newer* schema than the reader. **Backward compatibility** = the writer has an *older* schema than the reader.
- Add a field **without** a default → new readers can't read old data → **breaks backward compatibility**.
- Remove a field **without** a default → old readers can't read new data → **breaks forward compatibility**.
- **Null isn't a default for everything**: to allow null you must use a **union**, e.g. `union { null, long, string } field;`, and `null` can be the default only if it's the **first branch**. More verbose, but explicit about what can be null.
- **Changing a datatype**: possible if Avro can convert the type.
- **Renaming a field**: the reader's schema can hold **aliases**, so renaming is **backward compatible but not forward compatible**. The same goes for **adding a branch to a union**.

---

## 🤔 YOUR TURN — Where Is the Writer's Schema?

```
QUESTION_2:
Including the full schema in every record would make records bigger
than the data. So how does a reader find the writer's schema?

1. Give the book's answer for each context:
   a) A large file with millions of records
   b) A database where records are written individually over time
   c) Two processes talking over a network connection
2. Back to the nightly export: explain how Avro makes dynamically
   generated schemas easy, and why doing the same with Protocol Buffers
   would be painful.
3. Why is a database of schema versions worth having in any case?
```

```
CORRECT_ANSWER_2:
1. a) All records use the same schema, so the writer includes it once at
      the beginning of the file. Avro defines object container files for
      this.
   b) Include a version number at the start of each encoded record and
      keep a list of schema versions in the database. The reader extracts
      the version, fetches that writer's schema, and decodes the rest.
      Confluent's schema registry for Kafka and LinkedIn's Espresso work
      this way.
   c) Negotiate the schema version when the connection is set up and use
      it for the lifetime of the connection (as the Avro RPC protocol
      does).

2. Generate an Avro schema from the relational schema: one record schema
   per table, one field per column, with the column name as the field
   name, and dump the data into an Avro object container file. When
   columns are added or removed, just generate a new schema at the next
   export; since fields are matched by name, readers can still resolve
   the new writer's schema against their reader's schema. With Protocol
   Buffers, field tags would likely have to be assigned by hand, and an
   administrator would have to maintain the column-to-tag mapping,
   carefully never reusing old tags. Dynamically generated schemas were
   a design goal of Avro but not of Protocol Buffers.

3. It acts as documentation and lets you check the compatibility of
   schema changes. The version number can be an incrementing integer or
   a hash of the schema.

GRADING_RUBRIC:
- Must give the three contexts: schema once per file, version number per
  record plus schema registry, negotiation per connection
- Must explain schema generation per table with name-based matching
- Must explain the manual tag-assignment burden in Protocol Buffers
- Must mention documentation and compatibility checking
- Bonus: naming Confluent Schema Registry or Espresso
```

---

## 📖 The Reveal: Finding the Schema, and Dynamic Schemas

| Context | How the reader gets the writer's schema |
|---|---|
| **Large file** of records | Schema written once at the start (**object container files**) |
| **Database**, records written over time | **Version number** at the start of each record + a stored list of schemas (Confluent Schema Registry, LinkedIn Espresso) |
| **Network connection** | **Negotiated** at connection setup (Avro RPC) |

A **database of schema versions** is useful anyway: documentation plus compatibility checks. The version can be an incrementing integer or a hash of the schema.

### Dynamically generated schemas
Because Avro schemas have **no tag numbers**, they're friendly to generation:

```
PostgreSQL table customers(id, name, email)  ──generate──►  Avro record customers {id, name, email}
next night: column email dropped, phone added ──generate──►  Avro record customers {id, name, phone}
                                                            readers match fields by name ✔
```

With Protocol Buffers, someone would have to assign and track field tags by hand. That simply wasn't a design goal of Protocol Buffers, while it was for Avro.

---

## 🧪 Checkpoint Quiz

### Q1: Compatible Change?
```
QUESTION:
For an Avro schema, classify each change as backward compatible, forward
compatible, both, or neither:
a) Add a field `string country` with default "unknown"
b) Add a field `long age` with no default
c) Remove a field that had a default value
d) Rename `userName` to `displayName`, with an alias in the reader's
   schema
```
```
CORRECT_ANSWER:
a) Both: new readers fill in "unknown" for old data; old readers ignore
   the extra field in new data.
b) Not backward compatible: new readers can't read old data that lacks
   age (no default to fill in). It's forward compatible (old readers
   ignore the field), but breaking backward compatibility is the issue.
c) Both: old readers that still expect the field fill in its default.
d) Backward compatible only: a new reader can map the old name through
   the alias, but an old reader doesn't know the new name.

GRADING_RUBRIC:
- a both, b breaks backward, c both, d backward only
- Must reference the "only add/remove fields with defaults" rule
```

### Q2: Nullable Fields
```
QUESTION:
A developer writes `long favoriteNumber = null;` in an Avro schema and
gets an error. Explain why, and give the correct definition.
```
```
CORRECT_ANSWER:
In Avro, null isn't an acceptable default for any type; to allow null
you must use a union type. The correct definition is
`union { null, long } favoriteNumber = null;`, and null can be the
default only if it's the first branch of the union. This makes it
explicit which fields can be null, which helps prevent bugs.

GRADING_RUBRIC:
- Must explain the union requirement
- Must give a union with null first and default null
- Bonus: the bug-prevention rationale
```

### Q3: Protobuf vs Avro
```
QUESTION:
Compare Protocol Buffers and Avro in one short paragraph: how fields are
identified in the bytes, what the reader needs to decode, and which is
better for schemas generated automatically from database tables.
```
```
CORRECT_ANSWER:
Protocol Buffers identifies each field by a numeric tag packed with its
type, so a reader with any compatible schema version can decode the
data (skipping unknown tags). Avro's bytes contain only values; fields
are identified by position according to the writer's schema, so the
reader needs the exact writer's schema plus its own reader's schema, and
Avro resolves them by field name. Because Avro has no tags to assign and
keep stable, it's much better for automatically generated schemas.

GRADING_RUBRIC:
- Must contrast tags vs plain values in schema order
- Must state that Avro needs the writer's schema
- Must pick Avro for generated schemas, explaining why
```

---

## 💡 Key Takeaway

> **Avro encodes just the values, so a reader needs the exact writer's schema and resolves it against its own reader's schema by field name; you may only add or remove fields with defaults, and because there are no tags to manage, Avro suits schemas generated automatically, such as database exports.**

---

## 🔗 What's Next

Why bother with schemas at all, when JSON is so convenient? And what happens to all those encoded records once they sit in a database for years?

→ [Module 5: The Merits of Schemas & Dataflow Through Databases](./05-module-schemas-and-databases.md)
