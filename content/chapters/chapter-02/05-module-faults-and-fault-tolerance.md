---
book_pages: "43-44"
pdf_pages: "67-68"
---

# Module 5: Faults, Failures & Fault Tolerance

## 🎯 Learning Objective
Define reliability, distinguish a **fault** from a **failure**, identify single points of failure, and understand why deliberately injecting faults can make a system more reliable.

---

## 🎭 Situation: The Incident Review

You're a site reliability engineer at a food delivery company. Last night's incident report reads:

> *02:14: One of three nodes in the order database cluster lost its disk.*
> *02:14: Cluster promoted a replica; orders continued normally.*
> *03:40: The Redis instance that stores driver sessions crashed. It's a single instance.*
> *03:40–04:25: Drivers couldn't log in. No deliveries were dispatched for 45 minutes.*

In the morning meeting, the head of operations says:

> *"So we had two failures last night."*

The CTO adds:

> *"And I want us to start killing production servers on purpose every week. Netflix does it."*

The room goes quiet.

---

## 🤔 YOUR TURN — Faults or Failures?

```
QUESTION_1:
1. Using precise terminology, were there "two failures" last night?
   Classify each event as a fault, a failure, or both, and explain.
2. Which component was a single point of failure (SPOF)? Why?
3. Is the CTO's idea of deliberately killing servers in production
   reckless or sensible? Argue your position.
```

```
CORRECT_ANSWER_1:
1. No. Kleppmann distinguishes:
   - Fault: a particular part of the system stops working correctly
     (a disk, a machine, a dependency).
   - Failure: the system as a whole stops providing the required
     service to users (it doesn't meet the SLO).

   - 02:14 disk loss: a FAULT. The cluster tolerated it by promoting a
     replica, so users never noticed. It was not a failure of the
     system.
   - 03:40 Redis crash: a FAULT that escalated into a FAILURE. Drivers
     couldn't log in and no deliveries were dispatched for 45 minutes.

2. The single Redis instance holding driver sessions. A fault in that
   one part escalated to a failure of the whole service, which is the
   definition of a single point of failure.

3. Sensible, with care. This is fault injection / chaos engineering.
   Many critical bugs come from poor error handling. Deliberately
   inducing faults keeps the fault-tolerance machinery continually
   exercised, and increases confidence it works when faults happen
   naturally. It only makes sense in a system designed to tolerate
   those faults, and it should start small, with a limited blast
   radius, during business hours, with people watching.

GRADING_RUBRIC:
- Must define fault vs failure correctly (component vs whole system /
  SLO)
- Must classify the disk loss as a tolerated fault (not a failure)
- Must classify the Redis crash as a fault that caused a failure
- Must identify the single Redis instance as the SPOF
- Must argue that fault injection is sensible for fault-tolerant
  systems, with justification
- Bonus: naming "chaos engineering"; mentioning that error-handling
  code is rarely exercised
- Bonus: precautions (start small, limited scope, business hours)
```

---

## 📖 The Reveal: Reliability = Working Correctly, Even When Things Go Wrong

The book lists typical expectations of "working correctly":

- The application performs the function the user expected.
- It tolerates the user making mistakes or using it in unexpected ways.
- Its performance is good enough for the use case, under expected load and data volume.
- It prevents unauthorized access and abuse.

So reliability means, roughly, **"continuing to work correctly, even when things go wrong."**

### Fault vs. Failure

- **Fault**: a particular *part* of a system stops working correctly (a disk malfunctions, a machine crashes, a dependency has an outage).
- **Failure**: the system *as a whole* stops providing the required service, i.e., it doesn't meet the SLO.

The distinction is confusing because **they are the same thing at different levels**. If a hard drive stops working, the drive has *failed*. If the system is just that one drive, the system has failed too. But if the system has several drives holding copies of the data, the dead drive is only a *fault* from the bigger system's point of view, and it can be tolerated.

```
   component level            system level
   ───────────────            ────────────
   disk dies       ──fault──► replica takes over ──► ✅ no failure (fault tolerated)
   Redis crashes   ──fault──► nothing takes over ──► ❌ FAILURE (SPOF)
```

---

## 🔑 Critical Concept: Fault Tolerance Is Always Bounded

A system is **fault-tolerant** if it keeps providing the required service despite certain faults. A part whose fault escalates to a failure of the whole system is a **single point of failure (SPOF)**.

In the timeline case study: if a machine updating materialized timelines crashes during fan-out, another machine must take over **without missing any posts and without duplicating any** (exactly-once semantics, covered in Chapter 12).

But tolerance is always limited to **a certain number of certain types of faults**: "two disks failing at once", "one of three nodes crashing". Tolerating *any* fault is impossible. In the book's words, if the planet were swallowed by a black hole, tolerating that would require web hosting in space: "good luck getting that budget item approved."

So every fault-tolerance claim should be stated as: **which faults, how many at once.**

---

## 🤔 YOUR TURN — Prevent or Tolerate?

```
QUESTION_2:
The book says we generally prefer TOLERATING faults over PREVENTING them,
but that prevention is better in some cases. For each of the following,
say whether you'd focus on tolerance or prevention, and why:

a) A server's power supply might fail
b) An attacker might steal the customer database
c) A deploy might introduce a crash-on-startup bug
d) A whole cloud availability zone might go down
```

```
CORRECT_ANSWER_2:
a) Tolerance: hardware faults are inevitable at scale. Use redundancy
   (dual power supplies, other machines taking over).
b) Prevention: once an attacker has accessed sensitive data, that event
   cannot be undone. There is no cure. This is the book's example of
   when prevention is better than cure.
c) Mostly tolerance (with some prevention): tests and code review
   reduce the chance, but some bugs will get through, so tolerate them
   with gradual rollouts, health checks and fast rollback.
d) Tolerance: deploy across multiple availability zones so that another
   zone can take over. Whether it's worth it depends on the cost of
   downtime vs the cost of multi-zone redundancy.

GRADING_RUBRIC:
- (b) must be prevention, with the reasoning that a breach cannot be
  undone
- (a) and (d) should be tolerance through redundancy
- (c) accept tolerance or a mix, with justification
- Key insight: prevent what can't be cured, tolerate what can
```

---

## 🧪 Checkpoint Quiz

### Q1: Same Thing, Different Levels
```
QUESTION:
Explain, with an example different from hard drives, how the same event
can be a "failure" at one level and a "fault" at another.
```
```
CORRECT_ANSWER:
Example: a single web server process crashes.
- At the level of the process/machine, it has failed: it no longer
  serves requests.
- At the level of the whole website, behind a load balancer with 10
  servers, it's only a fault: the load balancer routes traffic to the
  other 9 and users don't notice.
If the site had only that one server, the same crash would also be a
failure of the whole system.

Other valid examples: one availability zone going down in a multi-zone
deployment; one replica of a database lagging or crashing; one
microservice instance out of many.

GRADING_RUBRIC:
- Must give an example outside hard drives
- Must show the same event as a failure of the component and a fault of
  the larger system
- Must tie "failure" to the system no longer meeting its required
  service/SLO
```

### Q2: Stating Fault Tolerance Precisely
```
QUESTION:
A vendor says their database is "fully fault-tolerant". What questions
would you ask to turn that into a precise, testable statement?
```
```
CORRECT_ANSWER:
Fault tolerance is always limited to a certain number of certain types
of faults, so ask:
- Which faults? Disk, node crash, network partition, zone or region
  outage, corrupted data, software bugs?
- How many at the same time? (e.g., 1 of 3 nodes, 2 disks)
- What happens during and after the fault: is there downtime during
  failover? Data loss (how much)? Duplicates?
- How is this tested? Do they inject faults regularly?
- What are the correlated failure modes (same rack, same zone, same
  software version)?

GRADING_RUBRIC:
- Must ask which types of faults and how many simultaneously
- Must ask about the impact during failover (downtime, data loss)
- Bonus: asking how it's tested (fault injection)
- Bonus: asking about correlated faults
- Key insight: "fully fault-tolerant" is meaningless; no system
  tolerates every fault
```

### Q3: Why Inject Faults?
```
QUESTION:
Why would deliberately increasing the rate of faults make a system
MORE reliable? Under what condition would it be a bad idea?
```
```
CORRECT_ANSWER:
Many critical bugs are caused by poor error handling, and error-handling
paths are rarely executed in normal operation. By deliberately injecting
faults (e.g., randomly killing processes), you ensure the fault-tolerance
machinery is continually exercised and tested, so you discover broken
failover before a real fault does, and gain confidence it will work when
faults occur naturally.

Bad idea when the system isn't designed to tolerate the injected fault
(e.g., it has a known SPOF). Then injection just causes outages. Also
bad without monitoring, a limited blast radius, or the ability to stop
the experiment.

GRADING_RUBRIC:
- Must explain that error handling is rarely exercised and often buggy
- Must explain that injection tests fault-tolerance continuously
- Must give a valid condition where it's a bad idea
- Bonus: using the terms "fault injection" and "chaos engineering"
```

---

## 💡 Key Takeaway

> **A fault is a component going wrong; a failure is the whole system missing its SLO. Fault tolerance stops the first from becoming the second, but only for specific faults in specific numbers, so name them, eliminate single points of failure, and test it by injecting faults.**

---

## 🔗 What's Next

Which faults actually happen in practice, and how often? Hardware and software behave very differently.

→ [Module 6: Hardware & Software Faults](./06-module-hardware-software-faults.md)
