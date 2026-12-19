---
book_pages: "47-49"
pdf_pages: "71-73"
---

# Module 7: Humans & Reliability

## 🎯 Learning Objective
Understand why "human error" is a symptom rather than a cause, which technical measures reduce the impact of mistakes, how blameless postmortems work, and how to judge how much reliability an application really needs.

---

## 🎭 Situation: The Config Push

You lead the platform team at a payments startup with 60 engineers. Yesterday at 17:05, an engineer named Sam changed a rate-limit setting in a shared configuration file and deployed it to all regions at once. A typo set the limit to **10 requests per second instead of 10,000**. Card payments failed for **38 minutes** across all regions.

This morning, the COO writes in the incident channel:

> *"This was human error, plain and simple. Sam should have been more careful. I want a new rule: every config change needs sign-off from two directors. And honestly, should Sam still be on the on-call rotation?"*

The CTO replies:

> *"Our config system is a mess anyway. We should rewrite it from scratch in Rust."*

---

## 🤔 YOUR TURN — What Actually Went Wrong?

```
QUESTION_1:
1. Is "Sam should have been more careful" a useful conclusion? What
   does the book say about labeling incidents as "human error"?
2. What about the CTO's "rewrite it in Rust"?
3. Propose at least four TECHNICAL measures that would have prevented
   or shortened this outage.
4. How would you run the review of this incident?
```

```
CORRECT_ANSWER_1:
1. No. Blaming people is counterproductive. What we call "human error"
   is not the cause of an incident but a symptom of a problem with the
   sociotechnical system in which people are trying their best to do
   their jobs. The questions are: why could a single typo reach all
   regions at once? Why was there no validation? Why was it deployed
   at 17:05 without a gradual rollout? Adding director sign-offs
   mostly adds delay and doesn't address these.

2. Also a simplistic answer. The book explicitly warns that "We must
   rewrite the backend in Haskell" is no more productive than "Bob
   should have been more careful". Be suspicious of simplistic
   answers; learn how the system actually works from the people who
   operate it every day.

3. Technical measures (book + reasonable additions):
   - Gradual rollout of configuration changes (one region or a small
     percentage first)
   - Rollback mechanisms to quickly revert configuration changes
   - Thorough testing / validation of config values (e.g., reject a
     rate limit 1,000× lower than the current value)
   - Detailed, clear monitoring and alerting on payment success rate
   - Observability tools to diagnose quickly
   - Well-designed interfaces that encourage the right thing (e.g., a
     typed config UI showing "this reduces the limit by 99.9%")

4. A blameless postmortem: those involved share full details of what
   happened without fear of punishment, so the organization learns.
   The review may uncover the need to change priorities, invest in
   neglected areas, or change incentives.

GRADING_RUBRIC:
- Must reject blame and describe "human error" as a symptom of the
  sociotechnical system
- Must also reject the rewrite as a simplistic answer
- Must list at least four technical measures; at least two should be
  from the book (gradual rollout, rollback, testing, monitoring,
  observability, good interfaces)
- Must describe a blameless postmortem
- Bonus: noting that punishing Sam would make people hide details in
  future incidents
- Bonus: noting the config was deployed to all regions at once
  (correlated fault, Module 6)
```

---

## 📖 The Reveal: Humans Are Part of the System

Humans design, build and operate software. Unlike machines, they don't just follow rules: they're **creative and adaptive**, which is a strength, but also makes them unpredictable and sometimes leads to mistakes despite good intentions.

The book cites a study of large internet services that found **configuration changes by operators were the leading cause of outages**, while hardware faults (servers or network) played a role in only **10–25%** of cases.

Kleppmann's central argument:

> Blaming people for mistakes is counterproductive. What we call "human error" is not really the cause of an incident, but rather a symptom of a problem with the sociotechnical system in which people are trying their best to do their jobs.

### Technical Measures That Help

From the book:
- **Thorough testing**: handwritten tests *and* property testing on lots of random inputs
- **Rollback mechanisms** for quickly reverting configuration changes
- **Gradual rollouts** of new code
- **Detailed and clear monitoring**
- **Observability tools** for diagnosing production issues
- **Well-designed interfaces** that encourage "the right thing" and discourage "the wrong thing"

---

## 🔑 Critical Concept: The Problem Is Often Priorities

All these measures cost time and money. Given the choice between more features and more testing, many organizations understandably choose features. Then, when a preventable mistake occurs, the book says:

> Blaming the person who made the mistake does not make sense; the problem is the organization's priorities.

That's why organizations adopt **blameless postmortems**: people share full details of what happened without fear of punishment, so others can learn how to prevent similar problems. The outcome might be a change in business priorities, investment in neglected areas, different incentives, or escalating a systemic issue to management.

And the general rule for incident investigations: **be suspicious of simplistic answers.**

| Simplistic answer | Why it fails |
|---|---|
| "Bob should have been more careful." | Doesn't change the system; Bob's replacement will make the same mistake |
| "We must rewrite the backend in Haskell." | Huge cost, doesn't address how the mistake happened |
| ✅ Learn how the sociotechnical system works from the people who work with it every day | Leads to targeted improvements |

---

## 🤔 YOUR TURN — How Reliable Does It Need to Be?

```
QUESTION_2:
For each application below, decide what matters more: avoiding
temporary OUTAGES or avoiding permanent DATA LOSS/CORRUPTION. Justify,
and say where you might consciously accept lower reliability.

a) A family photo-storage app
b) An accounting system that produces figures used as evidence in court
c) A prototype for an unproven market, built in 6 weeks
d) A food-delivery tracking map
```

```
CORRECT_ANSWER_2:
a) Data loss is the catastrophe. A temporary outage of minutes or hours
   is tolerable, but a parent losing every picture of their children
   is not (the book's example). Invest in durable, tested backups and
   restore procedures.

b) Correctness above everything. The Post Office Horizon scandal: from
   1999 to 2019, hundreds of British sub-postmasters were convicted of
   theft or fraud because buggy accounting software showed shortfalls,
   probably the largest miscarriage of justice in British history,
   enabled by a legal assumption that computers work correctly. Wrong
   numbers can ruin lives.

c) Lower reliability can be acceptable to reduce development cost, as
   the book allows, but you must be conscious that you're cutting
   corners and keep the consequences in mind (e.g., don't store
   irreplaceable user data without backups).

d) Outages matter more in the moment (drivers and customers rely on it
   live), but the data itself is short-lived. Losing a few location
   updates is acceptable; being down at dinner time is not.

GRADING_RUBRIC:
- (a) must prioritize avoiding data loss over brief outages
- (b) must emphasize correctness and should reference the Post Office
  Horizon scandal or equivalent reasoning
- (c) must accept lower reliability with conscious awareness of the
  corners cut
- (d) reasonable prioritization of availability over durability
- Key insight: reliability requirements depend on the application;
  permanent data loss/corruption is usually worse than a temporary
  outage
```

---

## 🧪 Checkpoint Quiz

### Q1: Outage Causes
```
QUESTION:
According to the study cited in the book, what was the leading cause of
outages in large internet services, and what share involved hardware
faults? What does this imply for where you should invest in reliability?
```
```
CORRECT_ANSWER:
Configuration changes by operators were the leading cause; hardware
faults (servers or network) played a role in only 10–25% of cases.

Implication: investing only in hardware redundancy misses most outages.
Invest heavily in safe change management: config validation, gradual
rollouts, fast rollback, monitoring, observability, and interfaces that
make the right thing easy.

GRADING_RUBRIC:
- Must name operator configuration changes
- Must give the 10–25% hardware figure (approximately)
- Must conclude that change-management tooling deserves investment
```

### Q2: Blameless Doesn't Mean Accountability-Free
```
QUESTION:
A manager objects: "Blameless postmortems mean nobody is ever
responsible for anything." How would you respond?
```
```
CORRECT_ANSWER:
Blameless means people aren't punished for sharing what happened, so
they share FULL details. Without that, people hide information and the
organization can't learn. Responsibility shifts to the organization:
the postmortem produces concrete actions (owners, deadlines) to fix the
system, and may reveal that the real issue is priorities (e.g., features
chosen over testing), which is management's responsibility. It's
accountability for improving the system, not punishment of the
individual.

GRADING_RUBRIC:
- Must explain that fear of punishment leads to hidden details
- Must explain that postmortems produce actions and organizational
  learning
- Must connect it to organizational priorities / management
  responsibility
```

### Q3: Post Office Horizon
```
QUESTION:
What happened in the Post Office Horizon scandal, and what lesson does
it hold for engineers building "ordinary" business software?
```
```
CORRECT_ANSWER:
Between 1999 and 2019, hundreds of people running Post Office branches
in Britain were convicted of theft or fraud because the Horizon
accounting software showed shortfalls in their accounts. Many shortfalls
were later shown to be caused by software bugs, and many convictions
were overturned. It was enabled by an assumption in English law that
computers operate correctly unless there's evidence to the contrary.
People were wrongfully imprisoned, declared bankruptcy, and some died
by suicide.

Lesson: reliability isn't just for nuclear plants or air traffic
control. Bugs in business software can cause severe harm to people.
Engineers should never assume their software is bug-free, should make
errors detectable and auditable, and should take correctness seriously
even in "mundane" applications.

GRADING_RUBRIC:
- Must describe the scandal accurately (accounting software bugs,
  wrongful convictions, 1999–2019)
- Must mention the legal presumption that computers are reliable
- Must draw a lesson about reliability in ordinary business software
```

---

## 💡 Key Takeaway

> **"Human error" is a symptom of the sociotechnical system, not a root cause: reduce its impact with testing, gradual rollouts, fast rollback, monitoring and good interfaces, learn through blameless postmortems, and remember that even "mundane" software can do real harm when it's unreliable.**

---

## 🔗 What's Next

A system that's reliable today may not be tomorrow, when the load is ten times higher.

→ [Module 8: Scalability](./08-module-scalability.md)
