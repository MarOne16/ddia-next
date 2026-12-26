---
book_pages: "180-184"
pdf_pages: "204-208"
---

# Module 6: Web Services, REST & the Problems with RPC

## 🎯 Learning Objective
Understand what a service is and how it differs from a database, what REST and service IDLs like OpenAPI provide, and why making a remote call look like a local function call (RPC's location transparency) is fundamentally flawed.

---

## 🎭 Situation: The Double Charge

Your e-commerce platform has a checkout service that calls a payment service through a generated client library. In the code it looks like an ordinary method call:

```python
receipt = payments.charge(customer_id, amount_cents=4999)
```

During a network blip, the call timed out after 10 seconds. The checkout code caught the exception and retried, and the customer was charged **twice**. Elsewhere, a profile page that calls a recommendation service in a loop is fast in tests and takes 9 seconds in production.

The lead developer says:

> *"The client library hides the network so well that people forget it's there. Was that a mistake?"*

---

## 🤔 YOUR TURN — Services vs Databases

```
QUESTION_1:
1. What is a service, in the book's client/server terms? How is a web
   service different from a web page served to a browser?
2. Services and databases both let clients submit and query data. What's
   the key difference, and what does it give the service owner?
3. What's a key design goal of microservices, and what does it imply
   about the versions of servers and clients that run at the same time?
4. What does REST emphasize? What are OpenAPI and Protocol Buffers used
   for in this context, and what do service frameworks like FastAPI,
   Spring Boot or gRPC add?
```

```
CORRECT_ANSWER_1:
1. Servers expose an API over the network and clients connect to make
   requests to it; that API is a service. When HTTP is the underlying
   protocol, it's a web service. Browsers fetch HTML for humans, while
   native apps, JavaScript apps and other services receive data in an
   encoding convenient for code (most often JSON) through an
   application-specific API on top of HTTP.

2. Databases allow arbitrary queries in a query language, while services
   expose an application-specific API that only allows inputs and outputs
   predetermined by the service's business logic. This gives
   encapsulation: the service can impose fine-grained restrictions on
   what clients can and cannot do.

3. Making services independently deployable and evolvable, each owned by
   one team that can release frequently without coordinating with other
   teams. So old and new versions of servers and clients will run at the
   same time, and the encoding must be compatible across versions of the
   API. As long as APIs stay compatible, teams can change their internals
   freely.

4. REST builds on HTTP principles: simple data formats, URLs to identify
   resources, and HTTP features for cache control, authentication and
   content type negotiation. OpenAPI (Swagger) is an IDL to define and
   document endpoints and data models of JSON web services; Protocol
   Buffers plays that role for gRPC. Frameworks handle routing, metrics,
   caching, authentication and so on, so developers write only business
   logic, and they can generate client libraries, SDKs, documentation and
   compatibility checks from the service definition.

GRADING_RUBRIC:
- Must define a service and a web service
- Must contrast arbitrary queries with a restricted API, giving
  encapsulation
- Must describe independent deployability and its compatibility
  consequence
- Must describe REST principles, the role of IDLs, and what frameworks
  provide
```

---

## 📖 The Reveal: Services and REST

The web is the classic client/server system: browsers `GET` HTML, CSS and images and `POST` data, using standard protocols (HTTP, URLs, TLS, HTML). Other clients (mobile apps, JavaScript apps, other services) exchange data, usually JSON, through **application-specific APIs**.

A **web service** uses HTTP, and not only on the web:
- A user's device calling a service over the public internet
- One service calling another inside the same organization (microservices)
- A service calling another organization's API (payments, OAuth)

**Services vs databases**: databases accept arbitrary queries; services accept only what their business logic allows, which is **encapsulation**.

**REST** builds on HTTP: simple formats, URLs for resources, HTTP caching, authentication and content negotiation. APIs following it are **RESTful**. Clients still need to know endpoints and formats, so teams describe services in an **IDL**:

```yaml
openapi: 3.0.0
info:
  title: Ping, Pong
  version: 1.0.0
paths:
  /ping:
    get:
      summary: Given a ping, returns a pong message
      responses:
        '200':
          description: A pong
```

Frameworks like **FastAPI** generate the IDL from code; **gRPC** generates code from the IDL. Both can generate client SDKs, docs and compatibility checks.

---

## 🤔 YOUR TURN — Why RPC Is Flawed

```
QUESTION_2:
The generated client makes `payments.charge(...)` look like a local call.
This idea, remote procedure call (RPC) with location transparency, dates
back to the 1970s.

1. Name earlier RPC technologies the book criticizes, with the problem
   of each.
2. List the ways the book says a network request differs from a local
   function call (there are six).
3. Use two of them to explain the double charge, and say what the
   protocol needed to prevent it.
4. Use another to explain the slow profile page.
5. Why does the book say part of REST's appeal comes from not hiding
   the network?
```

```
CORRECT_ANSWER_2:
1. EJB and Java RMI are limited to Java; DCOM to Microsoft platforms;
   CORBA is excessively complex and offers no backward or forward
   compatibility; SOAP and WS-* aim for interoperability but suffer from
   complexity and compatibility problems.

2. (1) A local call is predictable; a network request can be lost or the
   remote machine slow or unavailable, for reasons outside your control,
   so you must anticipate failures (e.g., retries). (2) A network request
   can end in a timeout with no result, and then you don't know whether
   it got through. (3) Retrying may perform the action twice if the
   request succeeded and only the response was lost, unless the protocol
   has deduplication (idempotence). (4) A local call takes about the
   same time every time; a network request is much slower and wildly
   variable in latency. (5) Locally you pass pointers; over the network
   all parameters must be encoded into bytes, which is problematic for
   large or mutable objects. (6) Client and server may be in different
   languages, so the framework must translate datatypes, which can be
   ugly (e.g., JavaScript and numbers above 2^53).

3. The timeout meant the client didn't know whether the charge had gone
   through; it had, and only the response was lost. The retry then
   charged again. The protocol needed idempotence: e.g., a unique
   request ID so the payment service deduplicates the retry.

4. Each network call is much slower than a local call and its latency is
   highly variable (sub-millisecond at best, seconds when congested), so
   calling a remote service in a loop multiplies that latency.

5. REST treats state transfer over a network as a process distinct from a
   function call, instead of pretending a remote service is a local
   object. There's no point making a remote service look too much like a
   local object, because it's a fundamentally different thing.

GRADING_RUBRIC:
- Must name at least two earlier RPC technologies with their problems
- Must list at least five of the six differences
- Must explain the double charge with timeout + retry, and propose
  idempotence
- Must explain the slow page with latency and variability
- Must explain REST's honesty about the network
```

---

## 📖 The Reveal: The Problems with Remote Procedure Calls

Web services are the latest of many technologies for API calls over a network: **EJB, Java RMI** (Java only), **DCOM** (Microsoft only), **CORBA** (too complex, no compatibility), **SOAP/WS-*** (complexity and compatibility problems). All build on **RPC**, which tries to make a remote call look like a local one: **location transparency**. The book calls the approach **fundamentally flawed**:

| Local function call | Network request |
|---|---|
| Predictable: succeeds or fails based on your parameters | Can be lost, or the remote machine slow or down; plan for retries |
| Returns, throws, or never returns | Can also **time out**: you don't know if it happened |
| Retrying is harmless | Retrying may **do it twice**, unless you build in **idempotence** |
| About the same time every call | Much slower and **wildly variable** latency |
| Pass pointers to objects | Everything must be **encoded into bytes** |
| One language | Datatypes must be **translated** between languages (e.g., 2^53) |

```
client ──charge(4999)──►  payment service   ✔ charged
client ◄────────╳─────── response lost
client: timeout! retry
client ──charge(4999)──►  payment service   ✔ charged AGAIN   ← no idempotence
```

> There's no point trying to make a remote service look too much like a local object, because it's a fundamentally different thing. Part of the appeal of REST is that it treats state transfer over a network as distinct from a function call.

---

## 🧪 Checkpoint Quiz

### Q1: Local or Remote?
```
QUESTION:
For each behavior, say whether it can happen with a local function call,
a network request, or both:
a) The call returns neither a result nor an error for a long time, and
   you can't tell whether the action happened
b) The call throws an exception
c) Retrying causes the action to happen twice
d) The same call takes 0.5 ms once and 4 seconds the next time
```
```
CORRECT_ANSWER:
a) Network request: a timeout leaves you not knowing whether the
   request got through. (A local call can hang forever, but then the
   process is stuck, not unsure about an action performed elsewhere.)
b) Both.
c) Network request: the first request may have succeeded with only the
   response lost; local calls don't have this problem.
d) Network request: latency is highly variable (congestion, overloaded
   service); local calls take about the same time.

GRADING_RUBRIC:
- a network, b both, c network, d network
- Must justify each
```

### Q2: Make It Safe to Retry
```
QUESTION:
Design a safer version of `payments.charge(customer_id, amount)` so that
the checkout service can retry after a timeout without double charging.
```
```
CORRECT_ANSWER:
Make the operation idempotent: the client generates a unique request ID
(idempotency key) for each logical charge and sends it with every
attempt. The payment service stores processed IDs and, if it sees the
same ID again, returns the original result instead of charging again.
The client can then safely retry after a timeout. The API should also
make the network visible (explicit timeouts, retryable errors) rather
than pretending to be a local call.

GRADING_RUBRIC:
- Must propose a unique request ID / idempotency key with server-side
  deduplication
- Must explain why retries then become safe
- Bonus: not hiding the network in the client API
```

### Q3: Why Not a Database?
```
QUESTION:
A team proposes letting other teams query its database directly instead
of building a service API. Using the book, give one advantage of a
service API and one consequence of microservices for how that API must
evolve.
```
```
CORRECT_ANSWER:
Advantage: encapsulation. A service only allows inputs and outputs
defined by its business logic and can impose fine-grained restrictions
on what clients can do, whereas direct database access allows arbitrary
queries and couples clients to the internal schema. Consequence: since
services are deployed independently by different teams, old and new
versions of clients and servers run at the same time, so the API's
encoding must stay compatible across versions; as long as it does, the
team can change its internals freely.

GRADING_RUBRIC:
- Must name encapsulation / restricted API
- Must explain compatibility across versions due to independent
  deployment
```

---

## 💡 Key Takeaway

> **A service exposes a restricted, encapsulated API rather than arbitrary queries, and REST works with HTTP instead of hiding it; RPC's promise of location transparency is fundamentally flawed, because network calls can be lost, time out, run twice on retry, vary wildly in latency and must encode everything into bytes.**

---

## 🔗 What's Next

A client also has to find a healthy instance of the service, and the service's API has to change without breaking clients it doesn't control.

→ [Module 7: Load Balancing, Service Discovery & Evolving APIs](./07-module-discovery-and-api-evolution.md)
