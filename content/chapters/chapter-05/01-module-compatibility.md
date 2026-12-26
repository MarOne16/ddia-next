---
book_pages: "161-163"
pdf_pages: "185-187"
---

# Module 1: Backward & Forward Compatibility

## 🎯 Learning Objective
Understand why old and new versions of code and data must coexist, define backward and forward compatibility precisely, and see how an old version of the code can silently destroy data written by a new one.

---

## 🎭 Situation: The Disappearing Nickname

Your team runs a user-profile service on **40 servers** and a mobile app with **3 million installs**. You ship a new feature: users can set a `nickname`. The deploy is a rolling upgrade, five servers at a time over about an hour.

Halfway through, support tickets arrive: *"I set my nickname, changed my avatar, and my nickname vanished."* The nickname was saved correctly by a new server. Then the avatar update happened to hit an old server, which read the profile, changed the avatar, and wrote the whole profile back.

Meanwhile, 30% of mobile users are still on last month's app version and will be for weeks.

Your engineering manager asks:

> *"Why don't we just upgrade everything at the same moment? And how do we make sure this never happens again?"*

---

## 🤔 YOUR TURN — Why Versions Coexist

```
QUESTION_1:
1. Give the two reasons from the book why old and new versions of code
   can't simply be replaced at the same instant. Why might you not even
   want to?
2. Define backward compatibility and forward compatibility. Which one
   failed in the nickname incident?
3. Which of the two is usually harder to achieve, and why?
4. Explain exactly how the nickname was lost, and what the old code
   should have done instead.
```

```
CORRECT_ANSWER_1:
1. Server-side applications are often deployed with a rolling upgrade
   (staged rollout): the new version goes to a few nodes at a time,
   is monitored, and gradually reaches all nodes. This avoids downtime,
   which encourages more frequent releases and better evolvability, so
   you actually want it. Client-side applications depend on the user,
   who may not install the update for some time.

2. Backward compatibility: newer code can read data written by older
   code. Forward compatibility: older code can read data written by
   newer code. The incident is a forward compatibility failure: old code
   read a record written by new code (with the new nickname field).

3. Forward compatibility is usually harder. As the author of the newer
   code you know the old format and can handle it explicitly (even keep
   the old code to read old data). Forward compatibility requires older
   code to cope with additions made by a newer version it knows nothing
   about.

4. The old code decoded the record into a model object that didn't know
   the nickname field and didn't preserve unknown fields. When it
   re-encoded the object and wrote it back, the nickname was dropped.
   The desirable behavior is to keep the new field intact even though
   the old code can't interpret it.

GRADING_RUBRIC:
- Must name rolling upgrades and slow client updates, and that rolling
  upgrades are desirable (no downtime, frequent releases)
- Must define both kinds of compatibility correctly
- Must identify the incident as a forward compatibility problem
- Must explain why forward compatibility is harder
- Must explain loss of unknown fields on read-modify-write
- Common misconception: swapping the two definitions
```

---

## 📖 The Reveal: Old and New, Side by Side

Changing an application's features usually means changing its data: a new field, a new record type, or a new way of presenting existing data. Data models cope differently:

- **Relational databases** assume all data conforms to one schema at any moment. It can change through migrations (`ALTER`), but exactly one schema is in force.
- **Schema-on-read ("schemaless") databases** don't enforce a schema, so they can hold a mix of older and newer formats written at different times.

The code that reads and writes the data can't change instantly either:

- **Rolling upgrades** deploy a new server version to a few nodes at a time. No downtime means more frequent releases and better evolvability.
- **Client-side apps** wait for the user to update.

So old and new code, and old and new data formats, coexist. You need compatibility in **both directions**:

| | Definition | Difficulty |
|---|---|---|
| **Backward compatibility** | **Newer code** reads data written by **older code** | Usually easy: you know the old format |
| **Forward compatibility** | **Older code** reads data written by **newer code** | Trickier: old code must ignore additions it doesn't understand |

---

## 🔑 Critical Concept: Preserve What You Don't Understand

```
new code  ──writes──►  { name: "Ana", avatar: "a.png", nickname: "Nana" }
                                    │
old code  ──reads──►   Profile(name, avatar)          ← nickname not in the model
          ──updates─►  Profile(name, avatar="b.png")
          ──writes──►  { name: "Ana", avatar: "b.png" }   ← nickname lost!
```

The book's Figure 5-1 shows exactly this: when older code updates data written by newer code, **data may be lost** if the record is decoded into a model object that doesn't explicitly preserve unknown fields. The fix is for the old code to carry unknown fields through unchanged, even though it can't interpret them.

---

## 🤔 YOUR TURN — Compatibility for APIs

```
QUESTION_2:
The same ideas apply to API calls, where the request and the response
are encoded separately.

1. An old mobile app (v1) calls a newly deployed server (v2). Which kind
   of compatibility do you need on the request, and which on the
   response?
2. A brand-new client (v2) calls a server that hasn't been upgraded yet
   (v1). Which kind of compatibility do you need on the request and on
   the response?
3. Your team adds a required field to the request body in v2. Which of
   the two scenarios breaks, and why?
```

```
CORRECT_ANSWER_2:
1. The new server reads a request written by old code: backward
   compatibility on the request. The old client reads a response
   written by new code: forward compatibility on the response.

2. The old server reads a request written by new code: forward
   compatibility on the request. The new client reads a response
   written by old code: backward compatibility on the response.

3. Scenario 1 breaks: the v2 server expects the required field, but
   requests from v1 apps don't contain it, so the server can't read
   them. That breaks backward compatibility on the request. (Making the
   new field optional with a default would keep it compatible.)

GRADING_RUBRIC:
- Must state: old client → new server = backward on request, forward on
  response
- Must state: new client → old server = forward on request, backward on
  response
- Must identify that a required field breaks old clients (backward
  compatibility on the request)
- Bonus: suggesting an optional field with a default
```

---

## 📖 The Reveal: Compatibility Is Directional

> If you want an older client to be able to call a newer service, you need **backward compatibility on the request** and **forward compatibility on the response**. For a newer client to call an older service, you need **forward compatibility on the request** and **backward compatibility on the response**.

Compatibility is always a relationship between one process that **encodes** data and another that **decodes** it. The rest of the chapter looks at encoding formats (how they handle schema changes) and then at the ways data flows between processes: databases, web services and RPC, workflow engines, and event-driven systems.

---

## 🧪 Checkpoint Quiz

### Q1: Name the Direction
```
QUESTION:
For each situation, say whether it requires backward compatibility,
forward compatibility, or both:
a) A new version of a service reads rows written to the database five
   years ago
b) During a rolling upgrade, an old server reads a message written by
   a new server
c) A database shared by old and new instances of the same service
   during a deploy
```
```
CORRECT_ANSWER:
a) Backward: newer code reads data written by older code.
b) Forward: older code reads data written by newer code.
c) Both: new instances read data written by old ones (backward), and
   old instances read data written by new ones (forward).

GRADING_RUBRIC:
- a backward, b forward, c both
- Must justify each by who wrote and who reads
```

### Q2: Why Roll at All?
```
QUESTION:
A colleague proposes: "Let's stop doing rolling upgrades. We'll take the
whole service down for five minutes and switch all servers at once, so
we never have to think about compatibility." Give two reasons this
doesn't remove the problem, and one cost of the proposal.
```
```
CORRECT_ANSWER:
It doesn't remove the problem: client-side apps still run old versions
until users update, so the server must still talk to old clients; and
data written by old code stays in the database (data outlives code), so
new code must still read it. Cost: downtime on every release, which
discourages frequent releases and hurts evolvability (and loses the
chance to catch a bad release on a few nodes first).

GRADING_RUBRIC:
- Must mention old clients that haven't updated
- Must mention old data that remains stored
- Must name downtime / less frequent releases as a cost
```

### Q3: Spot the Bug
```
QUESTION:
A service decodes JSON records into a strongly typed class, updates one
property, and writes the record back. What compatibility bug can this
cause during a rolling upgrade, and how would you fix it?
```
```
CORRECT_ANSWER:
If a newer version added fields, an older instance decoding into its
class drops the fields it doesn't know about; when it writes the record
back, those fields are lost (the Figure 5-1 problem). Fix: preserve
unknown fields when decoding and re-encoding (keep them in a catch-all
map, or use an encoding library that retains unknown fields), or update
only the changed property instead of rewriting the whole record.

GRADING_RUBRIC:
- Must identify loss of unknown fields on read-modify-write
- Must propose preserving unknown fields (or partial updates)
```

---

## 💡 Key Takeaway

> **Because rolling upgrades and slow client updates make old and new code coexist, data must stay backward compatible (new code reads old data) and forward compatible (old code reads new data), and old code must preserve fields it doesn't understand instead of silently dropping them.**

---

## 🔗 What's Next

Compatibility depends heavily on how data is turned into bytes. First up: language-specific serialization and the textual formats everyone uses.

→ [Module 2: Language-Specific Formats, JSON, XML & CSV](./02-module-textual-formats.md)
