---
book_pages: "101-105"
pdf_pages: "125-129"
---

# Module 8: Event Sourcing & CQRS

## 🎯 Learning Objective
Understand event sourcing (an append-only log of immutable events as the source of truth) and CQRS (separate read-optimized views derived from it), and weigh their advantages against their pitfalls: external data, personal data deletion and side effects.

---

## 🎭 Situation: "How Many Seats Are Left?"

You're building a conference management system for an event with **2,000 seats**. The business rules keep piling up:

- Individuals register and pay by card.
- Companies order seats in bulk, pay by invoice, and assign them to named people later.
- 150 seats are reserved for speakers, 80 for sponsors, 40 for volunteers.
- Registrations can be canceled; cancelled seats go to the waiting list.
- The organizer moved the event to a smaller room last week, reducing capacity to 1,800.

Today everything lives in mutable tables (`bookings`, `seat_assignments`, `payments`, `rooms`), and the "seats available" query is 120 lines of SQL. Last week a bug double-counted bulk orders, and nobody can reconstruct what the numbers were on any given day. The organizer asks:

> *"I need a live dashboard, a badge printing export, and an audit trail of every change. And I need to trust the seat count."*

---

## 🤔 YOUR TURN — Rethink the Writes

```
QUESTION_1:
1. Suppose you only optimize for WRITING, with no concern for queries.
   What's the simplest, most expressive way to record what happens in
   this system? Give three example records.
2. How would you then serve the dashboard, the badge export and the
   booking status page?
3. If the code that computes the seat count has a bug, how do you fix
   the numbers in this design? How does that compare with today's
   mutable tables?
```

```
CORRECT_ANSWER_1:
1. An append-only event log: every change is encoded as a
   self-contained, timestamped record (e.g., JSON) appended to a
   sequence. Events are immutable: never changed or deleted, only
   superseded by later events. Named in the past tense, e.g.:
   - {"type": "RegistrationsOpened", "capacity": 2000, "at": ...}
   - {"type": "SeatsBooked", "company": "Acme", "count": 25,
      "payment": "invoice", "at": ...}
   - {"type": "BookingCanceled", "booking_id": 4001, "at": ...}
   - {"type": "VenueCapacityChanged", "capacity": 1800, "at": ...}

2. Derive materialized views (projections / read models) from the log:
   one for booking status, one for the organizer's dashboard charts,
   one generating badge files for the printer. Each is updated whenever
   an event is appended and can use whatever data model suits its
   queries.

3. Fix the view code, delete the view, and recompute it by replaying the
   same events in the same order. You can rerun it as often as you like
   to find the bug. With mutable tables, the old values were overwritten,
   so you can't reconstruct the history or easily recompute.

GRADING_RUBRIC:
- Must propose an append-only log of immutable, timestamped events
- Must give past-tense event examples
- Must describe deriving multiple materialized views from the log
- Must explain fixing bugs by deleting and recomputing views
- Bonus: the event log doubles as an audit trail
- Bonus: naming the terms "event sourcing" and "CQRS"
```

---

## 📖 The Reveal: Write One Way, Read Many Ways

In every model so far, data is **queried in the same form it is written**. But in complex domains, no single representation serves every query. The book takes Chapter 1's derived-data idea further: if you'll derive one representation from another anyway, **optimize one for writing and others for reading**.

```
 commands ──validate──► EVENT LOG (append-only, immutable, ordered)
                              │
             ┌────────────────┼────────────────┐
             ▼                ▼                ▼
      booking status    organizer dashboard   badge printing
      (materialized views = projections = read models)
```

- **Event sourcing**: events are the source of truth; every state change is expressed as an event.
- **CQRS** (command query responsibility segregation): maintain separate read-optimized representations derived from the write-optimized one.

Both terms come from the DDD community, though similar ideas are old (e.g., state machine replication).

A user request is a **command**. It's validated first (e.g., enough seats available?). Only once valid does it become a **fact**, and the event is appended. So the log contains only valid events, and a view builder **may not reject an event**. Name events in the **past tense** ("the seats were booked"): if the booking is later canceled, it remains true that it existed; the cancellation is a separate event.

Compared with a **star schema fact table**: both record past events, but fact rows all have the same columns, while event types vary; and a fact table is unordered, while **event order matters** (booking then cancellation makes sense; the reverse doesn't).

---

## 🔑 Critical Concept: Advantages and Pitfalls

| Advantages (book) | Pitfalls (book) |
|---|---|
| Events **communicate intent** ("booking was canceled" vs "active set to false on row 4001, three rows deleted…") | **External information**: fetching a live exchange rate during processing makes replays give different results. Put the rate in the event, or query the historical rate for the event's timestamp deterministically |
| Views are **reproducible**: delete and recompute with fixed code | **Personal data and GDPR**: immutable events conflict with deletion requests. Per-user logs can be deleted; otherwise store personal data outside events or use **crypto-shredding** (encrypt with a key you later delete), which complicates recomputation |
| **Multiple views**, any data model, denormalized, even in memory only | **Side effects on replay**: you don't want to resend confirmation emails every time you rebuild a view |
| **New views** from old events are easy; new event types and properties evolve the system; chain behaviors (cancellation → offer seat to waiting list) | All views must process events in **exactly the same order** as the log, which is hard in distributed systems (Chapter 10) |
| Mistakes are **reversed by a new event**, reducing irreversible actions (evolvability) | |
| The log is an **audit log**, valuable in regulated industries | |
| Sequential appends give **high write throughput**; bursts are absorbed while views catch up | |

Tools: EventStoreDB, MartenDB (on PostgreSQL), Axon Framework, or Apache Kafka for the log with stream processors maintaining views (Chapter 12).

---

## 🤔 YOUR TURN — The Pitfalls in Practice

```
QUESTION_2:
Your conference system now sells tickets in EUR, and the finance view
reports revenue in USD. Also, an attendee invokes their GDPR right to
erasure, and you discover that rebuilding the "attendee notifications"
view sends emails.

For each of the three problems, explain why it breaks event sourcing
and propose a fix from the book.
```

```
CORRECT_ANSWER_2:
1. Currency conversion: if the finance view fetches today's exchange
   rate from an external API when processing each event, recomputing
   the view on another date gives different results, breaking
   reproducibility. Fix: include the exchange rate in the event itself,
   or query the historical rate at the event's timestamp from a source
   that always returns the same answer for the same timestamp.

2. GDPR erasure: events are immutable, but the attendee's personal data
   is in them, and the log contains events about many users, so you
   can't just delete one user's log. Fix: store personal data outside
   the event (referenced by ID) and delete it there, or encrypt it with a
   per-user key and delete the key (crypto-shredding). Trade-off: harder
   to recompute derived state that needs that data.

3. Emails on rebuild: reprocessing events triggers externally visible
   side effects again. Fix: separate side effects from view building
   (e.g., record that a notification was sent as its own event, or have
   the sender check whether it already handled an event) so that
   rebuilding a view doesn't resend emails.

GRADING_RUBRIC:
- Must explain non-determinism from external data and give the book's
  fix (rate in event or deterministic historical lookup)
- Must explain immutability vs erasure and mention storing personal data
  outside events or crypto-shredding
- Must explain side effects on replay and propose a way to avoid them
- Bonus: noting crypto-shredding makes recomputation harder
```

---

## 🧪 Checkpoint Quiz

### Q1: Command or Event?
```
QUESTION:
Classify each as a command or an event, and rewrite any command as the
event it would produce if valid:
a) "Book 3 seats for Dana"
b) "SeatsBooked: 3 seats for Dana at 10:42"
c) "Cancel booking 4001"
d) "VenueCapacityChanged to 1,800"
```
```
CORRECT_ANSWER:
a) Command (a request, must be validated) → if valid: "SeatsBooked:
   3 seats for Dana" with a timestamp.
b) Event (a past-tense fact).
c) Command → if valid: "BookingCanceled: booking 4001".
d) Event (past tense, a fact that happened).

GRADING_RUBRIC:
- a and c are commands; b and d are events
- Rewritten events must be in the past tense
- Bonus: noting commands can be rejected, events cannot
```

### Q2: Event Log vs Fact Table
```
QUESTION:
Both an event-sourced log and a star schema fact table record events
that happened in the past. Give two differences.
```
```
CORRECT_ANSWER:
1. Structure: all rows of a fact table have the same set of columns,
   whereas an event log has many event types, each with different
   properties.
2. Order: a fact table is an unordered collection, while in event
   sourcing the order of events is important (a booking then its
   cancellation; processing them in the wrong order would make no
   sense).

GRADING_RUBRIC:
- Must name both differences (uniform columns vs varied types; unordered
  vs ordered)
```

### Q3: Why Not Reject?
```
QUESTION:
Why does the book say a consumer that builds a materialized view is not
allowed to reject an event?
```
```
CORRECT_ANSWER:
Because validation happens before the event is written: a command is
validated, and only when it's valid does it become a fact appended to
the log. The log therefore contains only valid events, facts that have
happened. If a view rejected events, different views would disagree
about what happened and views would no longer be reproducible from the
log.

GRADING_RUBRIC:
- Must explain that validation happens at the command stage
- Must explain events are facts; rejecting them would break consistency
  between views
```

---

## 💡 Key Takeaway

> **Event sourcing stores every change as an immutable, past-tense event in an ordered log, and CQRS derives read-optimized views from it: views are reproducible and easy to add, history is auditable and mistakes reversible, but external data, GDPR erasure and replayed side effects need careful design.**

---

## 🔗 What's Next

One more family of models lives mostly in analytics and science: DataFrames, matrices and arrays.

→ [Module 9: DataFrames, Matrices & Arrays](./09-module-dataframes.md)
