---
book_pages: "167-171"
pdf_pages: "191-195"
---

# Module 3: Binary JSON & Protocol Buffers

## 🎯 Learning Objective
Understand why binary JSON formats like MessagePack barely shrink data, how Protocol Buffers uses a schema and field tags to halve the size, and which schema changes keep Protocol Buffers data backward and forward compatible.

---

## 🎭 Situation: The Bandwidth Bill

Your mobile backend sends **2 billion small JSON messages a day** between services. A typical message is the book's Example 5-2:

```json
{
    "userName": "Martin",
    "favoriteNumber": 1337,
    "interests": ["daydreaming", "hacking"]
}
```

Network costs are climbing. One engineer proposes switching to **MessagePack** ("it's binary, so it's small"). Another proposes **Protocol Buffers**. A third worries:

> *"If we pick Protocol Buffers and then rename or remove fields next year, will old services choke on the new messages?"*

---

## 🤔 YOUR TURN — How Small Can It Get?

```
QUESTION_1:
1. The record is 81 bytes as compact JSON. MessagePack encodes it in 66
   bytes. Why is the saving so small? What must every binary JSON
   encoding still include?
2. Explain how MessagePack knows where the string "userName" ends
   without any quote or delimiter.
3. Protocol Buffers encodes the same record in 33 bytes. What does it
   require that MessagePack doesn't, and what replaces the field names in
   the encoded bytes?
4. How does Protocol Buffers encode the number 1337 and the list of
   interests?
```

```
CORRECT_ANSWER_1:
1. Binary JSON formats (MessagePack, CBOR, BSON, …) keep the JSON data
   model and prescribe no schema, so they must include all the field
   names (userName, favoriteNumber, interests) in the encoded data. They
   mostly just replace text syntax with compact type and length markers,
   so the saving is small, and it's unclear whether it's worth losing
   human readability.

2. Each value is preceded by a type indicator that also carries the
   length: for example 0xa8 means "a string of 8 bytes" (top four bits
   0xa0 = string, bottom four bits = length). Since the length is known
   in advance, no end marker or escaping is needed.

3. A schema, written in the Protocol Buffers IDL, from which code is
   generated. Field names are replaced by field tags: the numbers 1, 2,
   3 from the schema. The field type and tag are packed into a single
   byte.

4. 1337 uses a variable-length integer: two bytes, with the top bit of
   each byte saying whether more bytes follow (numbers from –64 to 63
   take one byte, –8,192 to 8,191 two bytes, and so on). There's no list
   type: the repeated modifier makes the interests field appear several
   times with the same tag in the same record.

GRADING_RUBRIC:
- Must explain that binary JSON still stores field names because there's
  no schema
- Must explain length-prefixed strings with type markers
- Must name the schema/IDL and field tags replacing names
- Must describe variable-length integers and repeated fields
- Bonus: citing 81 → 66 → 33 bytes
```

---

## 📖 The Reveal: From Binary JSON to Protocol Buffers

### Binary JSON
JSON has inspired a profusion of binary encodings: **MessagePack, CBOR, BSON, BJSON, UBJSON, BISON, Hessian, Smile** (and WBXML, Fast Infoset for XML). Some add datatypes (integers vs floats, binary strings), but they keep the JSON data model, so **field names travel in every record**.

```
MessagePack bytes for Example 5-2 (start)
83                      object with 3 fields   (0x80 | 3)
a8                      string, 8 bytes        (0xa0 | 8)
75 73 65 72 4e 61 6d 65 "userName"
a6                      string, 6 bytes
4d 61 72 74 69 6e       "Martin"
...                     → 66 bytes total (vs 81 for compact JSON)
```

### Protocol Buffers
**Protocol Buffers** (protobuf), developed at Google (similar to **Apache Thrift** from Facebook), **requires a schema**:

```
syntax = "proto3";
message Person {
    string user_name = 1;
    int64 favorite_number = 2;
    repeated string interests = 3;
}
```

A code generator turns the schema into classes in many languages. The schema language is simple: fields and types, without JSON Schema-style value constraints.

The encoding is **33 bytes**:
- **No field names**: each field is identified by its **tag** (1, 2, 3), packed with the type into **one byte**.
- **Variable-length integers**: 1337 takes two bytes.
- **No list type**: `repeated` means the same tag appears several times.

---

## 🔑 Critical Concept: Field Tags Are Forever

> You can change the **name** of a field in the schema, since the encoded data never refers to field names, but you **cannot change a field's tag**, since that would make all existing encoded data invalid.

An encoded record is just the concatenation of its fields, each identified by tag and annotated with a datatype. Unset fields are simply omitted.

---

## 🤔 YOUR TURN — Evolving the Schema

```
QUESTION_2:
You have the Person schema above, with data stored and services running
on several versions. For each change, say whether it keeps backward and
forward compatibility, and explain the mechanism:

1. Add a new field `string email = 4;`
2. Rename `user_name` to `display_name`, keeping tag 1
3. Remove `favorite_number` (tag 2), and later reuse tag 2 for a new
   field `string country = 2;`
4. Change `favorite_number` from a 32-bit to a 64-bit integer
```

```
CORRECT_ANSWER_2:
1. Compatible both ways. Forward: old code sees an unknown tag 4 and
   skips it; the datatype annotation tells the parser how many bytes to
   skip, and it can preserve the unknown field (avoiding the Figure 5-1
   problem). Backward: new code reading old data finds no tag 4 and fills
   in a default value (empty string).

2. Compatible: encoded data contains only tags, never names, so renaming
   a field in the schema doesn't affect the bytes.

3. Removing the field is fine (like adding, with the concerns reversed):
   new code ignores tag 2 in old data, and old code reading new data
   finds it missing and uses a default. But reusing tag 2 is never
   allowed: old data written with favorite_number still exists
   somewhere, and new code would misinterpret it as country. Mark tag 2
   as reserved in the schema so nobody reuses it.

4. Possible but risky. New code reads old 32-bit values fine (missing
   bits filled with zeros). But old code reading new data still holds
   the value in a 32-bit variable, so a 64-bit value that doesn't fit
   is truncated. Check the documentation for which type changes are
   supported.

GRADING_RUBRIC:
- Must explain that unknown tags are skipped using the datatype
  annotation (forward) and missing fields get defaults (backward)
- Must say renaming is safe because only tags are encoded
- Must forbid reusing a removed tag and mention reserved tags
- Must explain truncation when old code reads widened integers
- Common misconception: thinking field names appear in the protobuf
  encoding
```

---

## 📖 The Reveal: Schema Evolution in Protocol Buffers

Schemas inevitably change: **schema evolution**. Protocol Buffers' rules all follow from tags:

| Change | Result |
|---|---|
| **Add a field** with a new tag | ✅ Old code skips unknown tags (the type says how many bytes); new code fills in a default (empty string, 0) |
| **Rename a field** | ✅ Names never appear in the encoded data |
| **Change a tag** | ❌ Makes all existing data invalid |
| **Remove a field** | ✅ Like adding, with concerns reversed, but **never reuse the tag**; mark it **reserved** |
| **Change a datatype** | ⚠️ Sometimes possible; e.g., 32 → 64-bit: old code may **truncate** values |

Skipping unknown fields *while preserving them* is exactly what avoids the lost-nickname problem from Module 1.

---

## 🧪 Checkpoint Quiz

### Q1: Safe or Not?
```
QUESTION:
A teammate's pull request to a .proto file does the following. Mark
each change safe or unsafe and explain:
a) Changes `int64 favorite_number = 2;` to `int64 favorite_number = 5;`
b) Adds `repeated string tags = 6;`
c) Deletes field 3 and adds `reserved 3;`
```
```
CORRECT_ANSWER:
a) Unsafe: changing a tag makes all existing encoded data invalid (old
   data has the value under tag 2, which new code no longer recognizes
   as favorite_number).
b) Safe: a new tag; old code skips it, new code reading old data gets an
   empty list.
c) Safe: removing a field is compatible, and reserving tag 3 ensures it's
   never reused for a different field.

GRADING_RUBRIC:
- a unsafe, b safe, c safe
- Must justify each with the tag mechanism
```

### Q2: Why Not MessagePack?
```
QUESTION:
Your colleague still prefers MessagePack because "it doesn't need a
schema". Give one advantage of that, and explain why it makes the
messages larger than Protocol Buffers.
```
```
CORRECT_ANSWER:
Advantage: no schema to define, share or generate code from; you can
encode any JSON-like data directly, as with JSON. But without a schema
there's no way to know field names at decoding time, so every record
must include all field names (userName, favoriteNumber, interests).
Protocol Buffers replaces them with one-byte tags defined in the schema,
which is why it needs 33 bytes instead of 66.

GRADING_RUBRIC:
- Must name a fair advantage (flexibility, no schema management)
- Must explain field names in every record vs tags
```

### Q3: Varints
```
QUESTION:
Using the book's description, how many bytes does Protocol Buffers use
for the numbers 5, 1337 and 100,000, and why is this a good design for
typical data?
```
```
CORRECT_ANSWER:
5 → one byte (within –64 to 63); 1337 → two bytes (within –8,192 to
8,191); 100,000 → more than two bytes (three), since bigger numbers use
more bytes. Each byte's top bit says whether more bytes follow. Most
numbers in real data are small, so variable-length integers save a lot
of space compared to always using 8 bytes for an int64.

GRADING_RUBRIC:
- Must give 1, 2 and 3 bytes (or "more than two" for 100,000)
- Must explain the continuation bit
- Must justify by small numbers being common
```

---

## 💡 Key Takeaway

> **Binary JSON keeps field names in every record and saves little, while Protocol Buffers uses a schema to replace names with numeric field tags and variable-length integers, halving the size; you can add, rename or remove fields freely, but a tag must never change or be reused.**

---

## 🔗 What's Next

Avro goes one step further: no field names *and* no tags. So how does a reader know which bytes are which?

→ [Module 4: Avro: Writer's and Reader's Schemas](./04-module-avro.md)
