---
book_pages: "220-222"
pdf_pages: "244-246"
---

# Module 6: Sync Engines & Local-First Software

## 🎯 Learning Objective
See offline-capable and real-time collaborative apps as multi-leader replication taken to the extreme, define sync engines, offline-first and local-first software, and weigh when a sync engine is the right architecture.

---

## 🎭 Situation: The Field Inspector App

A company builds an app for **2,000 building inspectors**. They spend hours in basements and rural sites with no signal, filling in checklists and taking notes. Back at the office, supervisors edit the same reports. Today the app is a classic web app: every tap calls a REST API, and offline the app shows a spinner and then an error.

The team is debating a rewrite with a sync engine. A senior developer is skeptical:

> *"We'd have a database on every phone accepting writes. Isn't that just multi-leader replication with thousands of leaders? And our product catalog is 400 GB. Are we going to put that on every phone?"*

The product owner asks:

> *"Is a sync engine the right call for us, and what do we gain and risk?"*

---

## 🤔 YOUR TURN — Is a Phone a Leader?

```
QUESTION_1:
1. Is the senior developer right that this is multi-leader replication?
   Explain using the book's calendar example.
2. Why is a real-time collaborative editor (like Google Docs or Figma)
   also multi-leader, even if it doesn't work offline?
3. Define sync engine, offline-first and local-first software. Give the
   book's example of a local-first system.
4. Give four advantages of a sync engine over the "call the server on
   every action" model.
5. Should the 400 GB product catalog be synced to every phone? What's
   the book's guidance?
```

```
CORRECT_ANSWER_1:
1. Yes. Each device has a local replica that accepts writes (acts as a
   leader), with asynchronous multi-leader replication (sync) between
   devices and the server. It's like multi-leader across regions taken
   to the extreme: each device is a "region" and the network between
   them is extremely unreliable; replication lag can be hours or days.
   Calendar apps on your phone and laptop work exactly this way.

2. User input is reflected in the UI immediately, without waiting for a
   round-trip to the server, and edits are replicated asynchronously to
   other users' devices. Each browser tab with the file open is a
   replica, and multiple users can make edits without waiting for the
   server, which already makes it multi-leader.

3. Sync engine: a library that captures the user's changes and sends
   them to collaborators (or stores them for later if offline), receives
   collaborators' changes, merges them into the local copy, and updates
   the UI. Offline-first: an app that lets the user keep editing while
   offline. Local-first: collaborative apps that are offline-first and
   also keep working even if the developer shuts down all their online
   services, e.g., via an open sync protocol with multiple providers.
   Example: Git, since you can sync via GitHub, GitLab or any other host
   (though it doesn't support real-time collaboration).

4. (a) Local data makes the UI respond much faster (some apps target
   the next frame, 16 ms at 60 Hz). (b) Users keep working offline; no
   separate offline mode is needed, since offline is just a very large
   network delay. (c) A simpler, more declarative programming model:
   reads and writes on local data almost never fail, unlike service
   calls that each need error handling. (d) Combined with reactive
   programming, it's a good way to show other users' edits in real
   time.

5. No. Sync engines work best when all the data a user may need is
   downloaded in advance and stored on the client. That's fine for data
   a user creates (one user doesn't generate that much), but not for a
   very large dataset like an entire e-commerce catalog. Sync the
   inspector's own reports and checklists; query the catalog from the
   server.

GRADING_RUBRIC:
- Must confirm multi-leader, with devices as leaders and very long lag
- Must explain why real-time collaboration is multi-leader even online
- Must define all three terms correctly and give Git as the local-first
  example
- Must give four advantages
- Must reject syncing the huge catalog, citing data volume
- Bonus: mentioning that concurrent edits require conflict resolution
```

---

## 📖 The Reveal: Every Device Is a Leader

```
   phone (leader) ◄────┐                ┌────► laptop (leader)
      local DB         │   async sync   │        local DB
                       └──── server ────┘
                        (leader / relay)
       replication lag: milliseconds online … days offline
```

From an architectural point of view, this is **multi-leader replication across regions taken to the extreme**: each device is a "region", and the connection between them is extremely unreliable.

The same infrastructure serves both **offline editing** and **real-time collaboration** (Google Docs and Sheets, Figma, Linear). The app must:

1. capture the user's changes and send them to collaborators now (online) or later (offline),
2. receive collaborators' changes and merge them into the local copy,
3. update the UI, resolving conflicts if users edited concurrently.

| Term | Meaning |
|---|---|
| **Sync engine** | A library that does the capture/send/receive/merge work above |
| **Offline-first** | The user can keep editing while offline |
| **Local-first** | Offline-first collaboration that **keeps working even if the developer shuts down all their online services**, e.g., through an open sync protocol with multiple providers. Git is local-first. |

---

## 🔑 Critical Concept: Offline Is Just a Very Long Network Delay

With a sync engine, the app doesn't need a separate offline mode. It always reads and writes local data, and a background process syncs when it can. Being offline is the same as having a very large network delay. This removes most of the error handling that service calls need (Chapter 5's problems with remote procedure calls), leading to a more declarative style.

---

## 🤔 YOUR TURN — Choosing a Sync Engine

```
QUESTION_2:
1. The book lists two categories of general-purpose sync engines by
   their backend. What are they, with examples, and which category suits
   local-first software?
2. Which system pioneered the sync engine idea, and when?
3. A colleague suggests borrowing techniques from multiplayer game
   netcode instead. What does the book say about netcode?
4. Name two situations where you would NOT choose a sync engine.
```

```
CORRECT_ANSWER_2:
1. Engines with a proprietary backend service (Google Firestore, Realm,
   Ditto) and engines with an open source backend (PouchDB/CouchDB,
   Automerge, Yjs). Open source backends suit local-first software,
   since the app can keep working without the original vendor's
   service.

2. Lotus Notes in the 1980s (without using the term). App-specific sync,
   such as calendar sync, has also existed for a long time.

3. Netcode is the game-development equivalent of a sync engine: it
   responds immediately to local actions and reconciles them with other
   players' actions received asynchronously. But its techniques are
   quite specific to games and don't directly carry over to other types
   of software.

4. When the user has access to a very large amount of data that can't
   reasonably be downloaded in advance (an entire catalog); and when the
   app needs constraints that require a single point of decision, since
   concurrent offline edits must be merged after the fact. (Also
   acceptable: data that must always be fresh from the server.)

GRADING_RUBRIC:
- Must name proprietary vs open source backends with examples, and link
  open source to local-first
- Must name Lotus Notes (1980s)
- Must say netcode is game-specific and doesn't transfer
- Must give at least the large-data case
```

---

## 📖 The Reveal: Pros, Cons and the Landscape

| Sync engine advantages | Sync engine limits |
|---|---|
| UI responds instantly from local data (16 ms frames at 60 Hz) | All data the user may need must be **downloaded in advance** |
| Works offline with no special offline mode | Unsuitable when the user can access a **very large** dataset |
| Reads and writes almost never fail → declarative style | Concurrent edits need **conflict resolution** (next module) |
| Reactive updates show collaborators' edits in real time | |

**History and landscape:** pioneered by **Lotus Notes** in the 1980s. Today's general-purpose engines use either a proprietary backend (Google Firestore, Realm, Ditto) or an open source backend that suits local-first software (PouchDB/CouchDB, Automerge, Yjs). Multiplayer games solve a similar problem with **netcode**, but its techniques are specific to games.

---

## 🧪 Checkpoint Quiz

### Q1: Spot the Multi-Leader System
```
QUESTION:
Which of these are multi-leader replication, according to the book's
reasoning? Explain briefly.
a) A note-taking app that stores notes on the device and syncs later
b) A banking website where every transfer is a POST to the server and
   the page waits for the response
c) A shared whiteboard where your strokes appear instantly and are sent
   to other participants in the background
```
```
CORRECT_ANSWER:
a) Yes: each device's local replica accepts writes and syncs
   asynchronously.
b) No: all writes go to the server, which is the single point that
   accepts them; the client holds no writable replica.
c) Yes: each participant's replica applies edits locally without
   waiting for the server and replicates them asynchronously.

GRADING_RUBRIC:
- a yes, b no, c yes, each with the local-write reasoning
```

### Q2: Local-First vs Offline-First
```
QUESTION:
An app works perfectly offline, but if the company's sync servers are
shut down, users can never sync between their devices again. Is it
offline-first, local-first, both or neither?
```
```
CORRECT_ANSWER:
Offline-first but not local-first. Local-first additionally requires
the app to keep working (including collaboration/sync) even if the
developer shuts down all their online services, e.g., by using an open
sync protocol for which multiple providers exist.

GRADING_RUBRIC:
- Offline-first yes, local-first no
- Must explain the independence-from-the-developer requirement
```

### Q3: Why Fewer Errors?
```
QUESTION:
Why does the book say a sync engine simplifies frontend programming
compared to explicit service calls?
```
```
CORRECT_ANSWER:
With explicit service calls, every request can fail and needs error
handling, and the UI must somehow reflect each failure. With a sync
engine, the app reads and writes local data, operations that almost
never fail, while communication with the server happens in a background
process. That allows a more declarative programming style.

GRADING_RUBRIC:
- Service calls need error handling for each request
- Local reads/writes almost never fail; sync happens in the background
```

---

## 💡 Key Takeaway

> **Offline-capable and real-time collaborative apps are multi-leader replication taken to the extreme: a sync engine makes local reads and writes instant and failure-free, at the cost of downloading the user's data in advance and resolving concurrent edits.**

---

## 🔗 What's Next

Every multi-leader system, from global databases to phones, eventually faces two users changing the same thing at the same time. How do you resolve it?

→ [Module 7: Dealing with Conflicting Writes](./07-module-conflict-resolution.md)
