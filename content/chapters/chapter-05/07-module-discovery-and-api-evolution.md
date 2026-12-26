---
book_pages: "184-186"
pdf_pages: "208-210"
---

# Module 7: Load Balancing, Service Discovery & Evolving APIs

## 🎯 Learning Objective
Compare the ways clients find and spread load across service instances (hardware and software load balancers, DNS, service discovery systems, service meshes), and understand how RPC and REST APIs evolve compatibly, including API versioning.

---

## 🎭 Situation: The Stale Address

Your company runs **60 microservices on Kubernetes**, with instances started and stopped dozens of times an hour by autoscaling. Today, the search service reaches the inventory service through a DNS name. After a scale-down, search keeps sending requests to IP addresses where no inventory instance is running anymore, and errors spike for several minutes.

At the same time, you publish a public REST API used by **400 partner companies**. You need to make a breaking change to the `/orders` response format, but you can't force partners to upgrade.

Your platform lead asks:

> *"What should we use instead of plain DNS internally? And how do we ship the breaking change without breaking 400 partners?"*

---

## 🤔 YOUR TURN — Finding a Service

```
QUESTION_1:
1. What problem is "service discovery"? What's the simplest approach, and
   why does it break down?
2. What is load balancing, and why do we run multiple instances of a
   service?
3. Describe the five options the book lists: hardware load balancers,
   software load balancers, DNS, service discovery systems and service
   meshes. Explain why DNS caused today's stale-address errors.
4. How does a service discovery system work, and what extra benefit does
   it give clients?
5. How does a service mesh work, what advantages does it offer, and when
   is it typically chosen?
```

```
CORRECT_ANSWER_1:
1. A client must know the address of the service it connects to. The
   simplest approach is to configure the client with the IP address and
   port; but if the server goes offline, moves to a new machine or gets
   overloaded, the client has to be reconfigured manually.

2. Multiple instances on many machines provide higher availability and
   scalability, since any instance can handle a request. Spreading
   requests across instances is load balancing.

3. Hardware load balancers: dedicated datacenter equipment; clients
   connect to one host and port, and connections are routed to a server,
   with failures detected and traffic shifted. Software load balancers
   (NGINX, HAProxy): the same behavior as applications on standard
   machines. DNS: several IP addresses for one domain name, with the
   client's network layer picking one; but DNS is designed to propagate
   changes slowly and to cache entries, so when servers start, stop or
   move often, clients may see stale IPs with no server running, which
   is today's problem. Service discovery systems and service meshes are
   described below.

4. A centralized registry such as etcd or ZooKeeper tracks available
   endpoints. A new instance registers its host, port and metadata (shard
   ownership, datacenter location…) and sends periodic heartbeats to show
   it's still available. A client queries the registry for available
   endpoints and connects directly. It supports much more dynamic
   environments than DNS, and the metadata lets clients make smarter
   load-balancing decisions.

5. It combines software load balancers and service discovery: a load
   balancer runs as an in-process library or a sidecar process/container
   next to both client and server. The client connects to its local load
   balancer, which connects to the server's load balancer, which routes
   to the local server process. Advantages: encryption (TLS, certificates)
   handled entirely at the load balancer level, and sophisticated
   observability (who calls whom, failures, traffic). Typically chosen in
   very dynamic environments with an orchestrator like Kubernetes (Istio,
   Linkerd).

GRADING_RUBRIC:
- Must define service discovery and why static IP configuration breaks
- Must define load balancing and the reasons for multiple instances
- Must describe all five options and attribute stale IPs to DNS caching
  and slow propagation
- Must describe registration, heartbeats and metadata in discovery
  systems
- Must describe sidecars, TLS and observability in meshes
```

---

## 📖 The Reveal: Load Balancers, Discovery and Meshes

A client must know where the service is: **service discovery**. Hardcoding an IP and port works until the server goes down, moves or gets overloaded. Running several instances and spreading requests across them is **load balancing**.

| Option | How it works | Watch out for |
|---|---|---|
| **Hardware load balancer** | Datacenter appliance; one host/port, routes to healthy servers | Special equipment |
| **Software load balancer** (NGINX, HAProxy) | Same, as an application on a normal machine | – |
| **DNS** | Several IPs per domain name; client picks one | Slow propagation and caching → **stale IPs** when instances change often |
| **Service discovery** (etcd, ZooKeeper) | Instances **register** with metadata and send **heartbeats**; clients query, then connect directly | Extra system to run, but handles very dynamic environments |
| **Service mesh** (Istio, Linkerd) | **Sidecar** load balancers on client and server sides | Complex, but gives TLS at the proxy and rich **observability** |

```
service mesh

[client app] ─► [client sidecar LB] ════ network ════ [server sidecar LB] ─► [server app]
                       └──── TLS, metrics, tracing handled here ────┘
```

Which to pick depends on your needs: Kubernetes-style dynamic environments often use a service mesh; databases and messaging systems may need purpose-built load balancers; **simpler deployments are best served with software load balancers**.

---

## 🤔 YOUR TURN — Evolving an API

```
QUESTION_2:
1. For dataflow through services, the book makes a simplifying
   assumption that doesn't hold for databases. What is it, and which
   compatibility do you then need on requests and on responses?
2. Where do an RPC scheme's compatibility properties come from? How do
   gRPC, Avro RPC and RESTful JSON APIs evolve compatibly? Give examples
   of changes usually considered compatible for REST.
3. Why is service compatibility harder when the API crosses
   organizational boundaries, like your 400 partners?
4. How can you ship the breaking change to /orders? Name the approaches
   to API versioning the book mentions.
```

```
CORRECT_ANSWER_2:
1. It's reasonable to assume all servers are updated first and all
   clients second. So you need backward compatibility on requests (new
   servers read requests from old clients) and forward compatibility on
   responses (old clients read responses from new servers).

2. They're inherited from the encoding: gRPC (Protocol Buffers) and Avro
   RPC evolve according to the compatibility rules of their encoding
   formats. RESTful APIs mostly use JSON responses and JSON or
   URI/form-encoded request parameters; adding optional request
   parameters and adding new fields to response objects are usually
   considered compatible changes.

3. The provider often has no control over its clients and can't force
   them to upgrade, so compatibility must be maintained for a long time,
   perhaps indefinitely.

4. Maintain multiple versions of the API side by side: keep the old
   response format for existing partners and offer the new one in a new
   version. There's no agreement on how versioning should work. Common
   approaches for REST: a version number in the URL or in the HTTP Accept
   header. For services that identify clients with API keys, the server
   can store each client's requested API version and let it be changed
   through a separate administrative interface.

GRADING_RUBRIC:
- Must state servers-first-then-clients and the resulting backward
  (request) / forward (response) requirement
- Must explain that compatibility is inherited from the encoding, with
  REST examples (optional params, new response fields)
- Must explain the lack of control over external clients
- Must propose side-by-side versions and name URL, Accept header and
  per-API-key versioning
```

---

## 📖 The Reveal: Data Encoding and Evolution for RPC

For services, unlike databases, you can usually assume **servers are upgraded first, clients second**:

| | Needed compatibility |
|---|---|
| **Requests** (old client → new server) | **Backward** |
| **Responses** (new server → old client) | **Forward** |

An RPC scheme **inherits** its compatibility from its encoding:
- **gRPC** (Protocol Buffers) and **Avro RPC**: follow their format's evolution rules.
- **RESTful JSON**: adding **optional request parameters** and **new response fields** is usually compatible.

Across organizations it's harder: you **can't force clients to upgrade**, so compatibility may be needed **indefinitely**, and breaking changes often mean **running several API versions side by side**. Versioning approaches:

```
GET /v2/orders                                      ← version in the URL
GET /orders   Accept: application/vnd.shop.v2+json   ← version in the Accept header
GET /orders   (API key → stored version "2024-06")   ← per-client version on the server
```

---

## 🧪 Checkpoint Quiz

### Q1: Pick the Mechanism
```
QUESTION:
Choose a load balancing / discovery approach for each case and justify:
a) A small company with three web servers behind one domain, deploying
   once a week
b) A Kubernetes platform where instances come and go every few minutes,
   and security wants all internal traffic encrypted
c) A sharded database whose clients need to know which node owns which
   shard
```
```
CORRECT_ANSWER:
a) A software load balancer such as NGINX or HAProxy: simpler
   deployments are best served this way (DNS could also work since the
   servers rarely change).
b) A service mesh (Istio, Linkerd): it handles very dynamic environments,
   encrypts traffic at the sidecar level so applications don't manage
   TLS, and adds observability.
c) A service discovery system (e.g., etcd or ZooKeeper) where nodes
   register metadata such as shard ownership, so clients can route
   requests smartly (or a purpose-built load balancer for that system).

GRADING_RUBRIC:
- a software LB, b service mesh, c discovery system with metadata (or
  purpose-built balancer)
- Must justify each with the book's criteria
```

### Q2: Compatible REST Changes?
```
QUESTION:
Which of these changes to a public JSON REST API are usually safe for
existing clients, and which are breaking?
a) Add a new optional query parameter `?include=items`
b) Add a new field `currency` to the order response
c) Rename the response field `total` to `amount`
d) Make a previously optional request field required
```
```
CORRECT_ANSWER:
a) Safe: adding optional request parameters is usually compatible.
b) Safe: adding new fields to responses is usually compatible (old
   clients should ignore unknown fields).
c) Breaking: old clients look for total and won't find it.
d) Breaking: requests from old clients that omit the field are rejected,
   breaking backward compatibility on requests.

GRADING_RUBRIC:
- a safe, b safe, c breaking, d breaking
- Must justify with request/response compatibility
```

### Q3: Heartbeats
```
QUESTION:
In a service discovery system, why do instances send periodic heartbeats
instead of just registering once at startup?
```
```
CORRECT_ANSWER:
Registering once only says the instance was alive at startup. If it
crashes, hangs or is removed, the registry would keep handing out its
address, the same stale-endpoint problem as with DNS. Periodic heartbeats
signal that the service is still available, so the discovery system can
drop instances that stop sending them and clients only get live
endpoints.

GRADING_RUBRIC:
- Must explain heartbeats as an ongoing liveness signal
- Must link missing heartbeats to removing dead endpoints
```

---

## 💡 Key Takeaway

> **Clients find service instances through load balancers, DNS (simple but slow to update), discovery registries with heartbeats, or sidecar-based service meshes; and since servers usually upgrade before clients, APIs need backward compatible requests and forward compatible responses, with side-by-side versions when you can't force clients to upgrade.**

---

## 🔗 What's Next

A single business operation often spans many service calls. What happens when one of them fails halfway through a payment?

→ [Module 8: Durable Execution & Workflows](./08-module-durable-execution.md)
