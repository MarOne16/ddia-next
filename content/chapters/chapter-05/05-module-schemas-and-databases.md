---
book_pages: "177-180"
pdf_pages: "201-204"
---

# Module 5: The Merits of Schemas & Dataflow Through Databases

## 🎯 Learning Objective
Weigh the benefits of schema-based binary encodings against textual formats, and understand how data flows through databases: why both kinds of compatibility are needed, why data outlives code, how databases evolve schemas lazily, and how archival dumps are encoded.

---

## 🎭 Situation: The Five-Year-Old Rows

Your company's `orders` table in PostgreSQL holds **2.4 billion rows**, the oldest written in 2020 by code that no longer exists. Product wants to add a `gift_message` column, and later to replace the single `shipping_address` column with a separate `addresses` table (customers can have several).

A junior engineer asks:

> *"Adding the column on a 2.4-billion-row table will rewrite everything and lock us up for hours, right? And why do we even need forward compatibility in a database, if only our own service writes to it?"*

Meanwhile, the platform team is debating whether to move the internal event bus from JSON to Protocol Buffers with a schema registry.

---

## 🤔 YOUR TURN — Why Schemas?

```
QUESTION_1:
1. List the benefits the book gives for schema-based binary encodings
   like Protocol Buffers and Avro.
2. How do their schema languages compare to JSON Schema and XML Schema,
   and why has that helped their adoption?
3. These ideas aren't new. Which 1984 standard does the book mention,
   where is it still used, and why isn't it recommended for new
   applications?
4. The book compares schema evolution to schemaless databases. What's
   its overall conclusion, and what caveat does it add?
```

```
CORRECT_ANSWER_1:
1. They can be much more compact than binary JSON variants, since they
   omit field names. The schema is valuable documentation, and since
   it's required for decoding, it's guaranteed to be up to date. Keeping
   a database of schemas lets you check forward and backward
   compatibility of changes before deploying. For statically typed
   languages, code generation from the schema enables compile-time type
   checking.

2. They're much simpler: they define fields and types but don't support
   detailed validation rules (regular expressions, value ranges). Being
   simpler to implement and use, they've gained support in a fairly wide
   range of programming languages.

3. ASN.1, standardized in 1984, used to define network protocols; its
   binary encoding (DER) still encodes SSL certificates (X.509). It
   supports schema evolution with tag numbers like Protocol Buffers, but
   it's very complex and badly documented, so it's probably not a good
   choice for new applications.

4. Schema evolution gives the same kind of flexibility as schemaless /
   schema-on-read JSON databases, while providing better guarantees
   about the data and better tooling. The caveat: keep the number of
   concurrent schema formats to a minimum to keep operations simple.

GRADING_RUBRIC:
- Must list compactness, documentation that stays current, compatibility
  checking, and code generation/type checking
- Must explain that simpler schema languages spread to more languages
- Must name ASN.1 and DER/X.509, and why it's not recommended
- Must give the conclusion and the "few concurrent formats" caveat
```

---

## 📖 The Reveal: The Merits of Schemas

Textual formats are everywhere, but schema-based binary encodings are a viable option with nice properties:

| Benefit | Why |
|---|---|
| **Compact** | Field names are omitted from the data |
| **Documentation that can't go stale** | The schema is required for decoding, so it must be current |
| **Compatibility checks before deploy** | Keep a database of schemas and test each change |
| **Code generation** | Compile-time type checking in statically typed languages |

Their schema languages are much simpler than XML Schema or JSON Schema (no "must match this regex" or "must be between 0 and 100" rules), which is partly why they're supported in so many languages. The ideas go back to **ASN.1** (1984), whose **DER** encoding still carries **X.509 certificates**. It's too complex and badly documented for new work. Databases also use proprietary binary protocols, decoded by drivers (**ODBC**, **JDBC**).

> Schema evolution allows the same kind of flexibility as schemaless JSON databases, while providing better guarantees and better tooling. Still, keep the number of concurrent schema formats to a minimum.

---

## 🤔 YOUR TURN — Data Outlives Code

```
QUESTION_2:
1. In dataflow through a database, who encodes and who decodes? If only
   one process ever uses the database, which compatibility do you need,
   and what's the book's metaphor for it?
2. Answer the junior engineer: why is forward compatibility also often
   needed for a database?
3. Explain "data outlives code". Why don't databases simply rewrite all
   old rows into the new schema?
4. How does PostgreSQL add the gift_message column (nullable, no
   default) without rewriting 2.4 billion rows? How do LSM storage
   engines upgrade old data lazily?
5. Why does moving shipping_address into a separate addresses table
   still require rewriting data?
6. For a nightly backup or a warehouse load, how should the dump be
   encoded, and which formats suit it?
```

```
CORRECT_ANSWER_2:
1. The writing process encodes and the reading process decodes. With a
   single process, the reader is a later version of the same process:
   storing data is like sending a message to your future self. You need
   backward compatibility, or your future self can't decode what you
   wrote earlier.

2. Usually several processes access the database at once: different
   services, or several instances of the same service. During a rolling
   upgrade some run new code and some old code, so a value written by
   new code may be read (and possibly rewritten) by old code. That
   requires forward compatibility (and preserving unknown fields).

3. A database may contain values written five milliseconds ago and five
   years ago. You can replace all application code within minutes, but
   the five-year-old data stays in its original encoding unless you
   rewrite it. Rewriting (migrating) data is possible but expensive on a
   large dataset, so most databases defer it, doing it asynchronously and
   on a best-effort basis.

4. Most relational databases allow simple changes like adding a column
   with a null default without rewriting existing data: when an old row
   is read, the database fills in nulls for columns missing from the
   encoded data on disk. LSM storage engines rewrite data in the latest
   format during compaction. Either way, the whole database appears to
   be encoded with one schema even though storage holds records from
   many historical versions.

5. More complex changes (making a single-valued attribute multivalued,
   moving data into a separate table) can't be handled by filling in
   defaults; the data must be rewritten, often at the application level.
   Keeping forward and backward compatibility across such migrations
   remains a research problem.

6. Encode the copy consistently with the latest schema, even if the
   source contains a mix of versions, since you're copying everything
   anyway. The dump is written in one go and then immutable, so Avro
   object container files fit well, and it's a good opportunity to use
   an analytics-friendly column-oriented format such as Parquet.

GRADING_RUBRIC:
- Must describe writer encodes / reader decodes and the "future self"
  metaphor with backward compatibility
- Must justify forward compatibility with concurrent old and new
  instances
- Must explain data outlives code and why migrations are deferred
- Must describe filling nulls on read and LSM rewriting during
  compaction
- Must explain why structural changes need rewrites
- Must recommend the latest schema for dumps, with Avro container files
  or Parquet
```

---

## 📖 The Reveal: Dataflow Through Databases

**Compatibility is a relationship between an encoding process and a decoding process.** The rest of the chapter follows the main ways data flows: databases, service calls, workflow engines and asynchronous messages.

In a **database**, the writer encodes and the reader decodes:
- One process only → storing data is **a message to your future self** → you need **backward compatibility**.
- Several processes, or a rolling upgrade → old code reads new data → you also need **forward compatibility** (and must preserve unknown fields).

### Data outlives code

```
application code:   v1 ──► v2 ──► v3 ──► v4        (replaced in minutes)
rows on disk:       2020 rows (v1 encoding) ... still there in 2026
```

Rewriting everything into the new schema is expensive, so databases evolve lazily:

| Mechanism | How it works |
|---|---|
| **Add a nullable column** (most relational DBs) | No rewrite; when an old row is read, missing columns are filled with nulls |
| **LSM compaction** | Old data is rewritten in the latest format as compaction touches it |
| **Structural changes** (single → multivalued, split tables) | Must rewrite data, often in application code |

The database *appears* to have one schema even though storage holds many historical encodings.

### Archival storage
Snapshots for **backups** or **warehouse loads** are typically encoded with the **latest schema**. Since they're written once and then immutable, **Avro object container files** fit well, and it's a chance to use a column-oriented format such as **Parquet**.

---

## 🧪 Checkpoint Quiz

### Q1: Cheap or Expensive Migration?
```
QUESTION:
For each schema change on a very large PostgreSQL table, say whether it
can be done without rewriting existing rows, and why:
a) Add a nullable column `referral_code`
b) Split `full_name` into `first_name` and `last_name`
c) Turn the single `phone` column into a list of phone numbers in a
   separate table
```
```
CORRECT_ANSWER:
a) No rewrite needed: the database fills in null for old rows when they
   are read.
b) Requires rewriting: the new values must be computed from existing
   data, which defaults can't provide; typically done by an application
   level migration.
c) Requires rewriting: moving data into a separate table and changing a
   single value into multiple values is a complex change that needs
   data to be rewritten.

GRADING_RUBRIC:
- a no rewrite, b and c rewrite
- Must explain filling nulls on read vs structural changes
```

### Q2: Message to Your Future Self
```
QUESTION:
Explain the phrase "storing something in the database is like sending a
message to your future self". Which compatibility does it imply, and in
what realistic situation do you need the other kind too?
```
```
CORRECT_ANSWER:
When one process writes data and a later version of the same process
reads it back, the database is carrying a message from your past code
to your future code. The future code must be able to decode it, so you
need backward compatibility. You also need forward compatibility when
several processes or instances share the database, for example during a
rolling upgrade, when old instances read rows written by new instances.

GRADING_RUBRIC:
- Must explain the metaphor
- Must say backward compatibility
- Must give the rolling upgrade / shared database case for forward
```

### Q3: JSON or Protobuf on the Event Bus?
```
QUESTION:
The platform team is choosing between JSON and Protocol Buffers with a
schema registry for internal events. Give two arguments for Protocol
Buffers and one for JSON, using the book.
```
```
CORRECT_ANSWER:
For Protocol Buffers: messages are more compact (no field names); the
schema is always-current documentation; a schema registry lets you check
backward and forward compatibility before deploying; generated code
gives compile-time type checking. For JSON: it's human-readable and
needs no schema tooling, and textual formats are good enough for many
purposes (especially interchange). Either way, keep the number of
concurrent schema formats small.

GRADING_RUBRIC:
- Must give two valid arguments for Protocol Buffers from the book
- Must give one fair argument for JSON
- Bonus: the "few concurrent formats" advice
```

---

## 💡 Key Takeaway

> **Schema-based encodings give compactness, documentation that can't go stale, pre-deploy compatibility checks and generated types; and because data outlives code, a database needs both backward and forward compatibility, with schemas evolved lazily (nulls filled on read, rewrites during compaction) except for structural changes.**

---

## 🔗 What's Next

Databases are one way data flows between processes. Services that call each other over the network are another, and they come with traps of their own.

→ [Module 6: Web Services, REST & the Problems with RPC](./06-module-rest-and-rpc.md)
