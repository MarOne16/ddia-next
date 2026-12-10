---
book_pages: "45-46"
pdf_pages: "45-46"
---

# Module 8: Microservices, Serverless & Architecture Patterns

## 🎯 Learning Objective
Understand when microservices make sense (and when they don't), the database-per-service pattern, API evolution challenges, and the serverless execution model.

---

## 🎭 Situation: The Architecture Meeting

Two architects are debating at your company (15 engineers, Series A startup):

**Architect A (Monolith Advocate):**
> *"We have 15 engineers and a Django monolith that's working fine. Why would we split it into 20 microservices? We'll spend all our time managing infrastructure instead of building features."*

**Architect B (Microservices Advocate):**
> *"Netflix, Amazon, and Uber all use microservices. Our monolith won't scale. Each team should own their own service with their own database. That's how modern companies work."*

---

## 🤔 YOUR TURN — Who's Right?

```
QUESTION_1:
1. Who do you agree with and why?
2. At what company size or team structure do microservices start 
   making sense?
3. What specific problems do microservices solve that a monolith can't?
4. What specific problems do microservices CREATE?
```

```
CORRECT_ANSWER_1:
At 15 engineers, ARCHITECT A IS RIGHT. Here's why:

Kleppmann's key insight: "Microservices are primarily a technical 
solution to a PEOPLE problem: allowing different teams to make progress 
independently without having to coordinate with each other."

At 15 engineers, you probably have 2-3 teams. Coordination is manageable 
through regular standups and code reviews. The overhead of microservices 
would SLOW YOU DOWN.

When microservices make sense (rough guidelines):
- 50+ engineers, 5+ teams working on the same product
- Teams are stepping on each other's code constantly
- Different parts of the system need different scaling characteristics
- Deployment of one feature blocks deployment of another
- You need different tech stacks for different components

Problems microservices SOLVE:
1. INDEPENDENT DEPLOYMENT: Teams can deploy without coordinating
2. INDEPENDENT SCALING: Scale the hot service without scaling everything
3. TECH FLEXIBILITY: Each service can use the best language/framework
4. TEAM AUTONOMY: Clear ownership boundaries (you build it, you run it)
5. BLAST RADIUS: A bug in one service doesn't crash the entire system

Problems microservices CREATE:
1. INFRASTRUCTURE OVERHEAD: Each service needs deployment pipelines, 
   monitoring, logging, alerting, load balancing
2. NETWORK COMPLEXITY: Service-to-service calls add latency and failure 
   modes
3. DATA CONSISTENCY: Each service has its own DB → cross-service 
   consistency is extremely hard
4. TESTING COMPLEXITY: Integration testing requires running all 
   dependent services
5. API EVOLUTION: Changing a service's API can break clients
6. DEBUGGING: Tracing a request across 20 services is much harder 
   than grepping one application log
7. OPERATIONAL COST: Need Kubernetes, service mesh, distributed 
   tracing, etc.

BOTTOM LINE: "In a small company with fewer teams, using microservices 
is likely to be unnecessary overhead, and implementing the application 
in the simplest way possible is preferable."

GRADING_RUBRIC:
- MUST side with Architect A for a 15-person startup
- MUST explain that microservices solve a PEOPLE problem, not a 
  technical one
- MUST list problems that microservices CREATE
- Key insight: the team size and org structure drive the decision, 
  not the technology choice
- Bonus: giving a specific team-size threshold
- Penalty: recommending microservices for a 15-person startup
```

---

## 📖 The Database-Per-Service Pattern

One of the most important (and debated) microservices principles:

> Each service should have its **own database** and should **not share databases** between services.

```
QUESTION_2:
Why does each microservice need its own database? What goes wrong 
if two services share the same PostgreSQL database?

Think about it from three angles:
1. Coupling and independence
2. Performance isolation
3. Schema evolution
```

```
CORRECT_ANSWER_2:
Why database-per-service:

1. COUPLING AND INDEPENDENCE:
   If Service A and Service B share a database, the database schema 
   becomes a SHARED API. Changing a table used by both services requires 
   coordinating both teams. This defeats the entire purpose of 
   microservices (independent deployability).
   
   With separate databases, each team owns their schema and can evolve 
   it independently.

2. PERFORMANCE ISOLATION:
   If Service A runs a heavy migration or expensive query on the shared 
   database, it impacts Service B's performance. We're right back to 
   the OLTP-vs-OLAP problem from Module 2 — but now it's between 
   two operational services.
   
   Separate databases ensure one service's workload can't degrade 
   another's.

3. SCHEMA EVOLUTION:
   Service A wants to add a column to a shared table. Service B's 
   code doesn't know about this column. Service A wants to change a 
   column type. Service B's queries break.
   
   With separate databases, each service can evolve its schema at its 
   own pace without breaking other services.

THE COST: Data that needs to be in BOTH services must be replicated 
or looked up via API calls. This introduces eventual consistency and 
network overhead. But this is the intentional trade-off microservices 
make.

GRADING_RUBRIC:
- Must address all 3 angles (coupling, performance, schema)
- Must identify the database schema as a "shared API" problem
- Must acknowledge the COST (data duplication / API calls)
- Bonus: connecting to the OLTP/OLAP discussion from Module 2
```

---

## 🤔 YOUR TURN — API Evolution Challenge

```
QUESTION_3:
You maintain the "Users" microservice. You expose this API:

GET /api/users/:id
Response: { "id": 42, "name": "Alice", "email": "alice@example.com" }

Three other services depend on this API. You need to make these changes:

a) Add a new field "phone_number" 

b) Rename "name" to "full_name"

c) Remove the "email" field (it's moving to a separate auth service)

For each change, explain: 
- Is it safe to deploy without coordinating with the 3 client services?
- What could break?
- How would you handle it?
```

```
CORRECT_ANSWER_3:
a) ADDING "phone_number" — SAFE (backward compatible)
   - Existing clients ignore fields they don't know about
   - New clients can start using it immediately
   - This is a NON-BREAKING change (additive)
   - Deploy freely, no coordination needed

b) RENAMING "name" to "full_name" — DANGEROUS (breaking change)
   - All 3 client services parse the "name" field
   - If you rename it, their code breaks (KeyError, null pointer, etc.)
   - How to handle:
     Option 1: Return BOTH fields during a transition period:
     { "name": "Alice", "full_name": "Alice", "email": "..." }
     Then coordinate with clients to switch, then remove "name"
     Option 2: API versioning: /api/v2/users/:id returns the new format
     Keep v1 running until all clients migrate

c) REMOVING "email" — DANGEROUS (breaking change)
   - All clients may depend on the email field
   - How to handle:
     Phase 1: Mark "email" as deprecated in API docs
     Phase 2: Client services update to fetch email from the auth service
     Phase 3: After all clients have migrated, remove the field
     Timeline: Weeks to months, depending on team velocity
   
   Alternative: Never remove it. Keep returning it from the auth 
   service data as a convenience. Sometimes the cost of keeping a 
   legacy field is lower than the cost of coordinating removal.

KEY INSIGHT: This is why microservice APIs are challenging to evolve. 
In a monolith, renaming a field is a simple IDE refactor. In 
microservices, it's a multi-team, multi-sprint coordination exercise.

API description standards like OpenAPI and gRPC help by:
- Auto-generating client code
- Detecting breaking changes before deployment
- Providing type safety across service boundaries

GRADING_RUBRIC:
- Must correctly classify a) as safe and b), c) as breaking
- Must propose a migration strategy for at least one breaking change
- Must mention the transition period / dual-format approach
- Key insight: API evolution is one of the HIGHEST costs of microservices
- Bonus: mentioning API versioning or OpenAPI/gRPC
```

---

## 📖 Serverless / Function as a Service (FaaS)

```
QUESTION_4:
Serverless (FaaS) is described as bringing "metered billing to code 
execution." The analogy is:

- Cloud storage replaced capacity planning with metered billing 
  (pay for what you store, not for disk capacity)
- Serverless replaces server provisioning with metered billing 
  (pay for execution time, not for running servers)

1. What are the advantages of this model?
2. What are the limitations?
3. The term "serverless" is misleading. Why?
```

```
CORRECT_ANSWER_4:
1. Advantages:
   - ZERO IDLE COST: If your function isn't running, you pay nothing. 
     Perfect for sporadic workloads.
   - NO SERVER MANAGEMENT: No patching, no capacity planning, no 
     monitoring of infrastructure.
   - AUTOMATIC SCALING: The platform handles scaling from 0 to 1000 
     concurrent executions seamlessly.
   - FAST DEPLOYMENT: Deploy a function in seconds, not hours.

2. Limitations:
   - COLD STARTS: First invocation after idle may be slow (100ms-10s) 
     as the platform provisions resources.
   - EXECUTION TIME LIMITS: Most providers cap function execution 
     (e.g., AWS Lambda: 15 minutes max).
   - LIMITED RUNTIME: Restricted set of languages, libraries, and 
     system access.
   - STATELESSNESS: Each invocation may run on a different machine. 
     No local state between invocations.
   - DEBUGGING DIFFICULTY: Harder to reproduce and debug issues 
     compared to a persistent server.
   - VENDOR LOCK-IN: Serverless APIs are highly proprietary.

3. Why "serverless" is misleading:
   - The function STILL RUNS ON A SERVER — you just don't manage it.
   - Subsequent executions might run on DIFFERENT servers.
   - Some services (BigQuery, Kafka offerings) use "serverless" to 
     mean "autoscaling with usage-based billing" — not literally 
     no servers.
   - The term obscures the fact that the infrastructure still exists; 
     it's just someone else's problem.

GRADING_RUBRIC:
- Must list at least 3 advantages and 3 limitations
- Must explain why the term is misleading
- Key insight: serverless shifts operations from you to the provider, 
  but the operations still exist
- Bonus: mentioning cold start latency specifically
```

---

## 🧪 Checkpoint Quiz

### Q1: Architecture Decision Matrix
```
QUESTION:
For each scenario, choose the best architecture: 
Monolith, Microservices, or Serverless

a) A 3-person startup building an MVP e-commerce site

b) A 500-person company with 30 teams building a banking platform

c) A webhook handler that processes GitHub events (sporadic, 
   short-lived tasks)

d) A real-time chat application with persistent WebSocket connections

e) A team of 20 engineers building an internal HR tool
```

```
CORRECT_ANSWER:
a) MONOLITH — 3 people cannot operate microservices. Ship fast with 
   Django/Rails/Next.js. Optimize later.

b) MICROSERVICES — 30 teams NEED independent deployment and ownership. 
   Banking requires strict service boundaries (payments, accounts, 
   compliance, etc.)

c) SERVERLESS — Sporadic, short-lived tasks are the ideal serverless 
   use case. Zero cost when no events. Scales automatically when 
   events burst.

d) NOT SERVERLESS — WebSocket connections are long-lived; serverless 
   has execution time limits. Use a dedicated service (monolith or 
   microservice) with WebSocket support.

e) MONOLITH (possibly modular monolith) — 20 engineers on one product 
   can coordinate. An internal HR tool doesn't need the complexity of 
   microservices. If it grows, split later.

GRADING_RUBRIC:
- All 5 must be correctly recommended
- d) must specifically reject serverless with the WebSocket reasoning
- Key insight: architecture choice depends on team size, workload 
  pattern, and operational capacity
```

### Q2: DevOps Evolution
```
QUESTION:
Kleppmann describes how the DevOps/SRE philosophy changed operations. 
List 5 principles of the DevOps/SRE approach and explain how each 
differs from traditional sysadmin work.
```

```
CORRECT_ANSWER:
1. AUTOMATION OVER MANUAL WORK:
   Traditional: SSH into servers, run commands manually
   DevOps: Infrastructure as Code (Terraform), CI/CD pipelines, 
   automated deployments

2. EPHEMERAL VMs OVER LONG-RUNNING SERVERS:
   Traditional: "The production server" — a unique, hand-configured 
   machine (pet)
   DevOps: Servers are disposable (cattle). Destroy and recreate 
   from automation.

3. FREQUENT DEPLOYMENTS:
   Traditional: Monthly or quarterly releases, carefully planned
   DevOps: Multiple deployments per day, canary releases, feature flags

4. LEARNING FROM INCIDENTS:
   Traditional: Find who's to blame (blameful culture)
   DevOps: Blameless postmortems — focus on system improvements, 
   not individual mistakes

5. PRESERVING INSTITUTIONAL KNOWLEDGE:
   Traditional: Knowledge lives in one person's head ("only Bob knows 
   how the backup system works")
   DevOps: Runbooks, documentation, on-call rotation, cross-training 
   so knowledge survives when people leave

GRADING_RUBRIC:
- Must list at least 4 of the 5 principles
- Must contrast with traditional approach for each
- Key insight: DevOps is about SYSTEMS and PROCESSES, not just tools
- Bonus: mentioning specific tools (Terraform, Kubernetes, etc.)
```

---

## 💡 Key Takeaway

> **Microservices solve a people problem (team independence), not a technical one. They make sense at scale (50+ engineers) but are unnecessary overhead for small teams. Each service should own its database for true independence, but this creates data consistency challenges. Serverless is powerful for sporadic workloads but inappropriate for long-running or stateful processes. Always choose the simplest architecture that solves your actual problems.**

---

→ [Module 9: Data Systems, Law & Society](./09-module-law-and-society.md)
