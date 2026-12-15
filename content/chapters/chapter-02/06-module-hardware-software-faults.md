---
book_pages: "44-47"
pdf_pages: "68-71"
---

# Module 6: Hardware & Software Faults

## 🎯 Learning Objective
Estimate how often hardware faults happen at scale, explain why redundancy works best for independent faults, and understand why correlated software faults cause more system failures than hardware does.

---

## 🎭 Situation: The Storage Cluster and the Leap Second

You're on the infrastructure team of a video hosting platform. Your storage cluster has **10,000 magnetic hard drives** spread over 400 servers in one datacenter. Your manager asks:

> *"Finance wants to know how many disk replacements to budget for, and whether we really need to keep 3 copies of every video. Also, our cloud migration plan says we'll stop buying servers with dual power supplies and RAID. Is that crazy?"*

Separately, a senior engineer shares an old war story:

> *"On June 30, 2012, a leap second hit and many Java applications hung at the same time, because of a Linux kernel bug. Every server in our fleet was running the same kernel. Redundancy didn't help at all."*

---

## 🤔 YOUR TURN — Estimate and Decide

```
QUESTION_1:
1. Roughly 2–5% of magnetic hard drives fail per year. How many disk
   failures should you expect per year and per day in a 10,000-disk
   cluster?
2. Is keeping multiple copies of every video justified? What assumption
   makes redundancy effective, and when does it break down?
3. Why might a cloud architecture reasonably stop investing in dual
   power supplies and RAID for individual machines?
```

```
CORRECT_ANSWER_1:
1. 2–5% of 10,000 = 200 to 500 failures per year, roughly 0.5 to 1.4
   per day. The book's rule of thumb: about one disk failure per day.
   At this scale, disk failure is part of normal operation, not an
   exceptional event.

2. Yes. With a disk dying daily, a single copy guarantees data loss.
   Redundancy is most effective when faults are INDEPENDENT (one fault
   doesn't make another more likely). It breaks down with correlated
   faults: a whole rack or datacenter losing power, a batch of disks
   from the same manufacturing run, a firmware bug. Copies should
   therefore be spread across racks or availability zones, not just
   across disks in one machine.

3. Cloud systems focus less on making each machine reliable and more on
   tolerating the loss of entire machines, racks or availability zones
   in software (another machine takes over). Once you can survive
   losing a whole machine, spending on per-machine redundancy gives
   less benefit. Bonus: it also enables rolling upgrades (patch and
   restart one node at a time without downtime).

GRADING_RUBRIC:
- Must compute 200–500/year and roughly one per day
- Must state that at scale hardware faults are routine
- Must name independence as the condition for redundancy to work
- Must give at least one example of correlated faults
- Must explain the shift from machine-level redundancy to software-level
  fault tolerance in the cloud
- Bonus: mentioning availability zones or rolling upgrades
```

---

## 📖 The Reveal: Hardware Faults Are Normal at Scale

The book's numbers:

| Component | Fault rate (book) |
|---|---|
| Magnetic hard drives | ~2–5% fail per year, so ~1 failure/day in a 10,000-disk cluster |
| SSDs | ~0.5–1% fail per year, but uncorrectable errors occur roughly **once per year per drive**, even in fairly new ones; a higher error rate than magnetic drives |
| CPUs | ~**1 in 1,000 machines** has a core that occasionally computes the **wrong result**, sometimes without crashing |
| RAM | Even with ECC, **>1% of machines** encounter an uncorrectable error per year; some access patterns can flip bits |
| Power supplies, RAID controllers, memory modules | Fail too, less frequently than drives |
| Whole datacenter | Power outage, network misconfiguration, fire, flood, earthquake, even a solar storm damaging grids and undersea cables |

On a small system you can mostly ignore these as long as you can replace faulty hardware. **In a large system, hardware faults are part of normal operation.**

### Tolerating Hardware Faults Through Redundancy

The first response is redundancy per component: RAID, dual power supplies, hot-swappable CPUs, batteries and diesel generators. It can keep a single machine running for years.

But **redundancy is most effective when faults are independent**, and experience shows **significant correlations**: whole racks and datacenters go down more often than we'd like.

That's why **cloud systems** focus less on making individual machines reliable and instead tolerate faulty **nodes** in software. Cloud providers use **availability zones** to tell you which resources are physically co-located (and thus likely to fail together).

A bonus of tolerating the loss of whole machines: **rolling upgrades**. A single-server system needs planned downtime to apply OS patches; a multi-node system can restart one node at a time without affecting users.

---

## 🔑 Critical Concept: Software Faults Are Correlated

Hardware faults are *mostly* independent: if one disk fails, the others are probably fine for a while. **Software faults are often highly correlated**, because many nodes run the same software and therefore have the same bugs. They're harder to anticipate and **cause many more system failures** than uncorrelated hardware faults.

The book's examples:

- **A bug that makes every node fail at once**: the 2012 leap second hang; an SSD firmware bug that makes all drives of certain models fail after exactly **32,768 hours** of operation (less than four years), with the data unrecoverable.
- **A runaway process** exhausting a shared resource (CPU, memory, disk, bandwidth, threads), or a client library bug generating far more requests than expected.
- **A dependency** that slows down, stops responding, or returns corrupted responses.
- **Emergent behavior** from interacting systems that doesn't occur when each is tested in isolation.
- **Cascading failures**: one overloaded component slows another, which brings down a third.

These bugs often **lie dormant** until an unusual circumstance reveals that the software was making an assumption about its environment that was usually, but not always, true.

```
Hardware faults:  ✗ . . . . ✗ . . . . . . ✗ . . .     (scattered, independent → redundancy helps)
Software faults:  ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗     (same bug, same trigger, everywhere at once)
```

---

## 🤔 YOUR TURN — Defending Against Correlated Faults

```
QUESTION_2:
Your team runs 300 identical nodes. List four concrete practices that
reduce the risk or impact of correlated software faults. For each, say
which kind of software fault from the book it addresses.

Note: the book says there is "no quick solution". What does that imply
for how you present your plan to management?
```

```
CORRECT_ANSWER_2:
Practices from the book (any four, with the fault type they address):
- Carefully thinking about assumptions and interactions in the system
  → dormant bugs triggered by unusual circumstances, emergent behavior
- Thorough testing → bugs before they reach all nodes
- Process isolation (resource limits per process/container) → runaway
  processes exhausting shared resources
- Allowing processes to crash and restart → transient bad states
- Avoiding feedback loops such as retry storms → cascading failures
- Measuring, monitoring and analyzing behavior in production → slow or
  misbehaving dependencies, emergent behavior

Additional reasonable practices: gradual/canary rollouts so a bad
version doesn't hit all 300 nodes at once; timeouts and circuit
breakers for dependencies.

Implication: "Lots of small things can help", but no single tool
eliminates systematic software faults. The plan should be presented as
continuous risk reduction across many practices, not as a one-time fix.

GRADING_RUBRIC:
- At least four valid practices, each mapped to a type of software fault
- Must include at least two practices named in the book
- Must recognize there is no silver bullet
- Bonus: gradual rollouts as a way to break correlation (not all nodes
  run the new version at once)
- Bonus: connecting retry storms back to Module 2
```

---

## 🧪 Checkpoint Quiz

### Q1: Silent Wrong Answers
```
QUESTION:
The book mentions that about 1 in 1,000 machines has a CPU core that
occasionally computes the wrong result, sometimes without crashing. Why
is this kind of fault more dangerous than a crash, and what can a data
system do about it?
```
```
CORRECT_ANSWER:
A crash is visible: monitoring sees it and failover kicks in. A silent
wrong result is invisible: the program keeps running and returns
corrupted data, which can be stored, replicated to all copies, and
propagated to downstream systems before anyone notices. Redundancy
doesn't help if the wrong value is replicated faithfully.

Mitigations: end-to-end checksums on data, verifying results
(recomputing or comparing across machines for critical computations),
detecting and quarantining machines with bad cores, and keeping backups
or an immutable history so corrupted data can be repaired.

GRADING_RUBRIC:
- Must explain that silent corruption isn't detected the way a crash is
- Must mention that corruption can propagate (replication, derived data)
- Must propose at least one mitigation (checksums, verification,
  backups)
```

### Q2: Correlated or Independent?
```
QUESTION:
Classify each fault as mostly INDEPENDENT or likely CORRELATED, and
explain:
a) One SSD in a server reports an uncorrectable read error
b) All SSDs of one model stop working after 32,768 hours
c) A memory leak in the latest release of your API service
d) A power outage in availability zone us-east-1a
e) A network card fails in one server
```
```
CORRECT_ANSWER:
a) Independent: a random hardware error on one drive.
b) Correlated: a firmware bug affects every drive of that model at the
   same moment (same age, same software).
c) Correlated: every node running the release has the same leak and
   will run out of memory at a similar time.
d) Correlated: everything in that zone fails together (this is why
   availability zones exist).
e) Independent: a single component failure.

GRADING_RUBRIC:
- a and e independent; b, c and d correlated
- Must justify b and c by "same software/firmware everywhere"
- Must justify d by physical co-location
```

### Q3: Rolling Upgrades
```
QUESTION:
Explain what a rolling upgrade is and why a single-server system can't
do one. What's the connection to fault tolerance?
```
```
CORRECT_ANSWER:
A rolling upgrade patches or upgrades a multi-node system one node at a
time: take a node out, upgrade/restart it, put it back, move to the
next. The service stays available because the other nodes keep
serving.

A single-server system has nothing to take over while its only machine
reboots, so it needs planned downtime (e.g., for OS security patches).

Connection: a system that can tolerate the loss of a whole machine (a
fault) can also tolerate *deliberately* taking a machine offline. The
same machinery that handles crashes enables maintenance without
downtime. That's an operational advantage of fault tolerance.

GRADING_RUBRIC:
- Must define rolling upgrade (one node at a time, no downtime)
- Must explain why a single server needs planned downtime
- Must connect it to tolerating the loss of a machine
```

---

## 💡 Key Takeaway

> **At scale, hardware faults are routine but mostly independent, so redundancy handles them; software faults are correlated because every node runs the same bugs, which makes them harder to anticipate and far more likely to take the whole system down.**

---

## 🔗 What's Next

Machines aren't the only source of faults. The people who build and operate systems are too, and how we respond to their mistakes matters.

→ [Module 7: Humans & Reliability](./07-module-humans-and-reliability.md)
