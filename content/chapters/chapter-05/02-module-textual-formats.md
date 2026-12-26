---
book_pages: "163-167"
pdf_pages: "187-191"
---

# Module 2: Language-Specific Formats, JSON, XML & CSV

## 🎯 Learning Objective
Understand what encoding and decoding are, why language-specific serialization (pickle, java.io.Serializable) is dangerous, and the concrete pitfalls of JSON, XML and CSV, including what JSON Schema does and doesn't solve.

---

## 🎭 Situation: The Off-by-One Post ID

You maintain an internal analytics tool. It has two problems this week:

1. A Python worker queue stores jobs as `pickle` blobs in Redis. A new team wants to consume the jobs from a Go service, and the security team has flagged that anyone who can write to that Redis instance can make your worker run arbitrary code.
2. Your JavaScript dashboard shows the wrong post for some links. The API returns `{"post_id": 1801234567890123457}`, but the dashboard requests post `1801234567890123500`.

Your tech lead asks:

> *"Both of these are encoding problems. What's going on, and what should we use instead?"*

---

## 🤔 YOUR TURN — Language-Specific Serialization

```
QUESTION_1:
1. Define encoding and decoding. What other names do they go by, and
   why does the book avoid the word "serialization"?
2. Why do in-memory data structures need to be encoded at all before
   writing to a file or the network?
3. List the four problems the book gives with language-specific formats
   such as pickle, java.io.Serializable or Ruby's Marshal. Which two
   bite in the worker queue?
4. When, if ever, is using them acceptable?
```

```
CORRECT_ANSWER_1:
1. Encoding is translating an in-memory representation into a
   self-contained sequence of bytes; decoding is the reverse. Encoding
   is also called serialization or marshaling; decoding is also called
   parsing, deserialization or unmarshaling. The book avoids
   "serialization" because the word also has a completely different
   meaning in the context of transactions (Chapter 8).

2. In memory, data lives in objects, structs, lists, hash tables and
   trees optimized for CPU access, typically using pointers. A pointer
   means nothing to another process, so data written to a file or sent
   over the network must be a self-contained byte sequence, which often
   looks quite different from the in-memory structures.

3. (1) The encoding is tied to one programming language, so reading it
   from another language is hard, which locks you in. (2) Decoding must
   instantiate arbitrary classes, a frequent source of security
   problems: an attacker who can make you decode arbitrary bytes may be
   able to execute arbitrary code remotely. (3) Versioning (forward and
   backward compatibility) is often an afterthought. (4) Efficiency (CPU
   time and encoded size) is often an afterthought; Java's built-in
   serialization is notorious for bad performance and bloated output.
   In the worker queue: the language lock-in (Go can't read pickle) and
   the security problem (arbitrary code execution).

4. Only for very transient purposes; for anything else it's generally a
   bad idea.

GRADING_RUBRIC:
- Must define encoding/decoding and give the synonyms, plus the reason
  for avoiding "serialization"
- Must explain pointers and self-contained byte sequences
- Must list all four problems
- Must link the queue to language lock-in and security
- Must state "only for very transient purposes"
```

---

## 📖 The Reveal: Two Representations

Programs work with data in (at least) two representations:

| In memory | On disk / on the network |
|---|---|
| Objects, structs, lists, hash tables, trees | A self-contained sequence of bytes (e.g., a JSON document) |
| Optimized for CPU access, using **pointers** | Pointers would be meaningless to another process |

**Encoding** (serialization, marshaling) goes from memory to bytes; **decoding** (parsing, deserialization, unmarshaling) goes back. The book sticks with *encoding* because *serialization* means something else for transactions.

Sometimes no conversion is needed: databases that operate directly on compressed data, or **zero-copy** formats such as **Cap'n Proto** and **FlatBuffers**, used both at runtime and on disk. But most systems need to convert.

### Language-specific formats
Java's `java.io.Serializable`, Python's `pickle`, Ruby's `Marshal`, and libraries like Kryo are convenient: save and restore objects with little code. But:
- **Language lock-in**: hard to read from other languages, which blocks integration with other organizations.
- **Security**: decoding instantiates arbitrary classes, which can let an attacker **execute arbitrary code**.
- **Versioning** is an afterthought.
- **Efficiency** is an afterthought.

> *It's generally a bad idea to use your language's built-in encoding for anything other than very transient purposes.*

---

## 🤔 YOUR TURN — The Trouble with Text

```
QUESTION_2:
1. Explain the post ID bug. Why does JavaScript get the number wrong, and
   how does X's API work around it?
2. Give the book's criticisms of number encoding in XML and CSV.
3. JSON and XML handle Unicode text well. What can't they represent
   directly, what's the usual workaround, and what does it cost?
4. What problems does CSV have beyond numbers?
5. With all these flaws, why does the book expect JSON, XML and CSV to
   stay popular?
```

```
CORRECT_ANSWER_2:
1. JSON distinguishes strings from numbers but not integers from
   floating-point numbers, and specifies no precision. JavaScript parses
   numbers as IEEE 754 double-precision floats, which can't exactly
   represent integers greater than 2^53, so a 64-bit ID becomes
   inaccurate. X uses 64-bit post IDs, and its API returns each ID twice:
   once as a JSON number and once as a decimal string.

2. In XML and CSV you can't distinguish a number from a string that
   happens to consist of digits, except by referring to an external
   schema.

3. Binary strings (sequences of bytes without a character encoding).
   People encode the binary data as text using Base64 and use a schema
   to say the value is Base64. It works but is hacky and increases the
   data size by about a third.

4. CSV has no schema, so the application must define the meaning of
   each row and column and handle added rows or columns manually. It's
   also vague: what if a value contains a comma or newline? Escaping
   rules have been formally specified, but not all parsers implement
   them correctly.

5. They're good enough for many purposes, especially as data interchange
   formats between organizations. There, as long as people agree on the
   format, it often doesn't matter how pretty or efficient it is; getting
   different organizations to agree on anything outweighs most other
   concerns.

GRADING_RUBRIC:
- Must explain the 2^53 limit of doubles and X's dual number/string IDs
- Must explain the number-vs-digit-string ambiguity in XML/CSV
- Must name binary strings, Base64, and the ~33% size increase
- Must name CSV's lack of schema and escaping vagueness
- Must explain the interchange argument
- Bonus: mentioning that JSON/XML Schemas are powerful but complicated
```

---

## 📖 The Reveal: JSON, XML, CSV and JSON Schema

Textual formats are widely known, widely supported and somewhat human-readable. Their problems:

| Problem | Details |
|---|---|
| **Verbosity** | XML is often criticized as too verbose and complicated |
| **Numbers** | XML/CSV: number vs digit string is ambiguous. JSON: no integer vs float distinction and no precision, so integers above **2^53** break in JavaScript |
| **Binary data** | No binary strings, so Base64 is used: hacky, about **+33%** size |
| **Schemas** | XML Schema and JSON Schema are powerful but complicated; without them, apps hardcode encoding logic |
| **CSV** | No schema at all, and vague escaping (commas, newlines) that not all parsers implement correctly |

### JSON Schema
Widely adopted: in **OpenAPI** web service specs, schema registries (**Confluent Schema Registry**, **Apicurio**), and databases (PostgreSQL's **pg_jsonschema**, MongoDB's **$jsonSchema**). It has primitive types plus a separate **validation** spec (e.g., `port` between 1 and 65,535).

Its **content model** can be:
- **Open** (`additionalProperties: true`, the default): any undefined field is allowed. So a JSON Schema usually defines **what isn't permitted** rather than what is.
- **Closed**: only explicitly defined fields are allowed.

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "patternProperties": {
    "^[0-9]+$": {
      "type": "string"
    }
  },
  "additionalProperties": false
}
```

This is the book's Example 5-1: a map from integer-like keys to strings (JSON object keys are always strings). With conditionals, named types and remote references, JSON Schema is very powerful but unwieldy: it's hard to resolve remote schemas, reason about conditional rules, or **evolve schemas compatibly**.

---

## 🧪 Checkpoint Quiz

### Q1: Pick a Format
```
QUESTION:
Which approach (language-specific serialization, JSON, or CSV) fits each
case best, and why?
a) Caching a Python object in memory for 30 seconds within one process
b) Sending order data to an external partner company's API
c) Exporting a flat table of 2 million rows for a spreadsheet user
```
```
CORRECT_ANSWER:
a) Language-specific serialization (e.g., pickle) is acceptable: it's a
   very transient purpose within one language and one trust boundary.
b) JSON: a widely supported interchange format between organizations;
   agreeing on a format matters more than efficiency.
c) CSV: tabular data without nesting, readable by spreadsheet tools,
   though you must handle escaping carefully.

GRADING_RUBRIC:
- a language-specific (transient only), b JSON, c CSV
- Must justify each with the book's arguments
- Bonus: mentioning CSV escaping pitfalls
```

### Q2: Fix the ID
```
QUESTION:
Your API returns 64-bit order IDs as JSON numbers and a JavaScript
frontend corrupts some of them. Propose two fixes and explain why they
work.
```
```
CORRECT_ANSWER:
1. Return the ID as a string (as X does in addition to the number):
   strings aren't parsed as floating-point, so all digits are preserved.
2. Keep IDs below 2^53, or parse numbers with a big-integer aware parser
   on the client. The root cause is that JavaScript parses JSON numbers
   as IEEE 754 doubles, which can't exactly represent integers greater
   than 2^53.

GRADING_RUBRIC:
- Must propose encoding IDs as strings
- Must explain the 2^53 double-precision limit
- Bonus: a second valid fix (smaller IDs, big-integer parsing)
```

### Q3: Open or Closed?
```
QUESTION:
Explain the difference between an open and a closed content model in
JSON Schema. Which is the default, and what does that imply about what a
typical JSON Schema actually specifies?
```
```
CORRECT_ANSWER:
An open content model allows any field not defined in the schema, with
any datatype; a closed one allows only explicitly defined fields. Open
is the default (additionalProperties is true). So a typical JSON Schema
defines what isn't permitted (invalid values for the defined fields)
rather than everything that is permitted.

GRADING_RUBRIC:
- Must define both models
- Must state that open is the default via additionalProperties
- Must draw the "what isn't permitted" conclusion
```

---

## 💡 Key Takeaway

> **Language-specific serialization locks you into one language, invites remote code execution and ignores versioning, so it's only for transient use; JSON, XML and CSV are the lingua franca for interchange but are vague about numbers and binary data, and JSON Schema adds power at the cost of complexity.**

---

## 🔗 What's Next

Binary encodings promise smaller, faster data. Binary JSON barely helps, but schema-based formats like Protocol Buffers cut the size in half.

→ [Module 3: Binary JSON & Protocol Buffers](./03-module-protocol-buffers.md)
