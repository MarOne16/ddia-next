---
book_pages: "189-191"
pdf_pages: "213-215"
---

# Module 9: Event-Driven Architectures: Brokers & Actors

## 🎯 Learning Objective
Understand how event-driven systems pass encoded messages asynchronously through a message broker, the advantages over direct RPC, queue vs topic distribution, how brokers handle schemas and durability, and how distributed actor frameworks fit in.

---

## 🎭 Situation: The Signup Cascade

When a user signs up on your SaaS, the signup service currently makes **five synchronous RPC calls**: send a welcome email, create a CRM record, provision a workspace, notify analytics, and start a trial in billing. If the email service is down, signups fail. Black Friday traffic overloaded the CRM service and took signups down with it.

An architect proposes publishing a `UserSignedUp` event to a message broker instead:

> *"The signup service just announces what happened. Whoever cares can listen."*

A skeptical engineer replies:

> *"And when the email team adds a field to the event, or one consumer republishes it, who guarantees nothing breaks?"*

---

## 🤔 YOUR TURN — Why a Broker?

```
QUESTION_1:
1. In event-driven architectures, what is a request called, and how does
   the communication differ from RPC? What sits between sender and
   recipient?
2. List the five advantages of a message broker over direct RPC that the
   book gives. Which ones fix the signup outages?
3. Communication through a broker is asynchronous. Can you still do
   request/response, and how?
4. Describe the two message distribution patterns. Which one fits
   UserSignedUp, and which fits a pool of workers resizing uploaded
   images?
```

```
CORRECT_ANSWER_1:
1. A request is called an event or message. Unlike RPC, the sender
   usually doesn't wait for the recipient to process it, and messages
   aren't sent over a direct network connection but via an intermediary,
   the message broker (event broker, message queue, message-oriented
   middleware), which stores the message temporarily.

2. (1) It acts as a buffer if the recipient is unavailable or overloaded,
   improving reliability. (2) It can redeliver messages to a process
   that crashed, so messages aren't lost. (3) It avoids service
   discovery, since senders don't connect to recipients' addresses.
   (4) It allows the same message to go to several recipients. (5) It
   logically decouples sender from recipient: the sender publishes and
   doesn't care who consumes. The buffer and redelivery fix the email
   and CRM outages (signups no longer wait on them), and fan-out plus
   decoupling replace the five calls with one publish.

3. Yes: the sender can wait for a response on a separate channel,
   implementing a synchronous RPC-like model on top.

4. Queue: a process adds a message to a named queue and one of the
   consumers receives it. Topic: a process publishes to a named topic and
   the broker delivers it to all subscribers. UserSignedUp fits a topic
   (every interested service needs it); image resizing fits a queue
   (each job should be handled by one worker).

GRADING_RUBRIC:
- Must name event/message, no waiting, and the broker as intermediary
- Must list the five advantages and map buffering/redelivery to the
  outages
- Must describe request/response on a separate channel
- Must distinguish queue (one consumer) from topic (all subscribers) and
  map the two cases
```

---

## 📖 The Reveal: Message Brokers

In an **event-driven architecture**, a request is an **event** or **message**. The sender usually doesn't wait, and messages go through a **message broker** that stores them temporarily.

```
RPC (synchronous)                         Broker (asynchronous)

signup ──► email   ✗ down → signup fails   signup ──► [ topic: UserSignedUp ] ──► email (later)
       ──► CRM     ✗ slow → signup slow                                       ──► CRM
       ──► billing                                                            ──► billing
```

Advantages over direct RPC:
- **Buffer** when the recipient is unavailable or overloaded
- **Redelivery** to a crashed consumer, so messages aren't lost
- **No service discovery** needed by the sender
- **Fan-out**: one message, many recipients
- **Decoupling**: the sender doesn't care who consumes

Brokers have moved from commercial products (TIBCO, IBM WebSphere, webMethods) to open source (**RabbitMQ, ActiveMQ, HornetQ, NATS, Redpanda, Apache Kafka**) and cloud services (**Amazon Kinesis, Azure Service Bus, Google Cloud Pub/Sub**). Two common patterns:

| Pattern | Delivery |
|---|---|
| **Queue** | One of the consumers receives each message |
| **Topic** | Every subscriber receives each message |

---

## 🤔 YOUR TURN — Schemas, Durability and Actors

```
QUESTION_2:
1. Do message brokers enforce a data model? How do teams usually handle
   message schemas and their evolution? What's AsyncAPI?
2. How do brokers differ in durability? When would you need a broker to
   keep messages indefinitely?
3. A billing consumer reads UserSignedUp v2 (with a new `referrer`
   field), enriches it, and republishes it to a `BillableUser` topic.
   The consumer was built against v1. What can go wrong?
4. Describe the actor model. How do distributed actor frameworks (Akka,
   Orleans, Erlang/OTP) extend it?
5. Why does location transparency work better for actors than for RPC?
   Do actor systems escape compatibility concerns?
```

```
CORRECT_ANSWER_2:
1. No: a message is just a sequence of bytes with some metadata, so any
   encoding works. A common approach is Protocol Buffers, Avro or JSON,
   with a schema registry deployed alongside the broker to store valid
   schema versions and check compatibility. AsyncAPI is the
   messaging-based equivalent of OpenAPI for specifying message schemas.

2. Many brokers write messages to disk so they survive a broker crash or
   restart. Unlike databases, many delete messages automatically once
   consumed, but some can be configured to keep them indefinitely, which
   you need for event sourcing.

3. If the consumer decodes into a v1 model that drops unknown fields, the
   referrer field is lost when it republishes: the same problem as
   Figure 5-1 with databases. Consumers that republish must be careful to
   preserve unknown fields.

4. The actor model is a concurrency model for a single process: instead
   of threads, locks and race conditions, logic lives in actors, each
   usually representing a client or entity, with private local state,
   communicating only by asynchronous messages (delivery not guaranteed;
   messages can be lost). Each actor processes one message at a time, so
   it doesn't worry about threads, and the framework schedules actors
   independently. Distributed actor frameworks use the same
   message-passing mechanism across nodes: if sender and recipient are on
   different nodes, the message is transparently encoded, sent over the
   network and decoded.

5. The actor model already assumes messages may be lost, even within a
   single process, so there's less of a fundamental mismatch between
   local and remote communication (though network latency is higher).
   They don't escape compatibility: during rolling upgrades, messages go
   between nodes running new and old versions in both directions, so you
   still need forward and backward compatibility, using one of the
   chapter's encodings.

GRADING_RUBRIC:
- Must say brokers carry bytes with metadata, and describe schema
  registries and AsyncAPI
- Must describe disk persistence, deletion after consumption, and
  indefinite retention for event sourcing
- Must identify loss of unknown fields on republish
- Must describe actors (private state, async messages, one at a time)
  and transparent encoding across nodes
- Must explain why location transparency fits actors and that rolling
  upgrades still need both compatibilities
```

---

## 📖 The Reveal: Schemas, Durability and Distributed Actors

**Brokers don't enforce a data model**: a message is bytes plus metadata. Teams typically use Protocol Buffers, Avro or JSON with a **schema registry** next to the broker to store versions and check compatibility; **AsyncAPI** describes message schemas like OpenAPI does for web services.

**Durability** varies: many brokers persist messages to disk; many delete them after consumption; some can keep them **indefinitely**, which event sourcing requires. And a consumer that **republishes** messages must **preserve unknown fields**, or newer fields vanish downstream.

### Distributed actor frameworks

```
node A                                     node B
[actor: user-17] ──msg──► encode ══ network ══ decode ──► [actor: cart-17]
   private state, one message at a time; same API whether local or remote
```

The **actor model** replaces threads and locks with actors that have private state and exchange asynchronous messages, processing one at a time. **Akka, Orleans and Erlang/OTP** spread actors across nodes with the same message-passing API. **Location transparency works better here than in RPC** because actors already assume messages can be lost. A distributed actor framework is essentially a message broker and the actor model in one, but **rolling upgrades still require forward and backward compatibility** for the messages.

---

## 🧪 Checkpoint Quiz

### Q1: RPC or Broker?
```
QUESTION:
For each interaction, would you choose a synchronous RPC call or an
asynchronous message through a broker? Justify briefly.
a) The checkout page needs the current price of an item to display it
b) After an order is placed, notify shipping, loyalty points and
   analytics
c) Thumbnail generation for uploaded photos, with spikes of 50,000
   uploads per minute
```
```
CORRECT_ANSWER:
a) RPC: the caller needs the answer immediately to continue; a broker's
   asynchronous delivery doesn't fit (though request/response over a
   separate channel is possible, it adds complexity).
b) Broker with a topic: fan-out to several recipients, decoupling, and
   buffering if one recipient is down.
c) Broker with a queue: buffers spikes so workers process jobs at their
   own pace, each job going to one worker, with redelivery if a worker
   crashes.

GRADING_RUBRIC:
- a RPC, b topic, c queue
- Must justify each with the book's advantages
```

### Q2: Evolving an Event
```
QUESTION:
The email team wants to add a `locale` field to UserSignedUp, published
in Protocol Buffers to a Kafka topic with five consumers deployed by
different teams. Describe how to do this without breaking anyone.
```
```
CORRECT_ANSWER:
Add locale as a new field with a new, never-used tag number (optional,
so consumers reading old events get a default). Register the new schema
version in the schema registry, which checks backward and forward
compatibility before deployment. Old consumers will skip the unknown tag
(forward compatibility), and new consumers reading old events get the
default (backward compatibility). Any consumer that republishes events
must preserve unknown fields so locale isn't dropped downstream.
Producers and consumers can then be upgraded independently.

GRADING_RUBRIC:
- Must add an optional field with a new tag
- Must use the schema registry to check compatibility
- Must explain both compatibility directions
- Must mention preserving unknown fields on republish
```

### Q3: Actors vs RPC
```
QUESTION:
A colleague says: "Distributed actors are just RPC with extra steps, so
they suffer from the same location transparency problems." Is that
right?
```
```
CORRECT_ANSWER:
Not quite. RPC pretends a remote call is like a local function call,
which is fundamentally misleading because local calls are reliable and
network calls aren't. The actor model already assumes messages may be
lost and communication is asynchronous, even within one process, so
treating local and remote messages the same is much less of a mismatch;
the main difference is higher latency over the network. Actors still
need forward and backward compatible message encodings for rolling
upgrades.

GRADING_RUBRIC:
- Must explain that actors already assume unreliable async messaging
- Must contrast with RPC's false promise of local-call semantics
- Bonus: noting compatibility is still needed
```

---

## 💡 Key Takeaway

> **Event-driven systems send encoded messages asynchronously through a broker that buffers, redelivers, fans out and decouples, with queues for one consumer and topics for many; message schemas still need registries and compatibility (and republishers must keep unknown fields), and distributed actors make location transparency work because they already assume messages can be lost.**

---

## 🔗 What's Next

You've seen every encoding and every mode of dataflow in the chapter. Time to combine them in realistic architecture decisions.

→ [Module 10: Chapter 5 Final Assessment](./10-module-final-assessment.md)
