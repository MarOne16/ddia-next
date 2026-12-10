---
book_pages: "48-49"
pdf_pages: "48-49"
---

# Module 9: Data Systems, Law & Society

## 🎯 Learning Objective
Understand how privacy regulations (GDPR, CCPA) create real engineering constraints on data system architecture, and why data minimization is not just a legal requirement but a sound engineering practice.

---

## 🎭 Situation: The GDPR Deletion Request

It's Monday morning. Your legal team forwards an email:

> *"Dear Company, pursuant to Article 17 of the GDPR (Right to Erasure), I request the complete deletion of all personal data you hold about me. My account email is alice@example.com. Please confirm completion within 30 days."*

You open your architecture diagram and realize this data exists in:

1. **PostgreSQL** (users table) — Alice's account info
2. **Redis cache** — Cached user profile
3. **Elasticsearch** — Indexed content Alice created
4. **S3 Data Lake** — Raw event logs containing Alice's clickstream
5. **Snowflake** — Transformed analytics tables with her purchase history
6. **Kafka** — Event log with Alice's activities (append-only, immutable)
7. **A trained ML model** — Recommendation model trained on data including Alice's behavior
8. **Backup tapes** — Weekly full backups going back 2 years

---

## 🤔 YOUR TURN — Can You Delete Alice?

```
QUESTION_1:
For each of the 8 systems above, answer:
1. CAN you delete Alice's data from this system?
2. HOW would you do it?
3. What are the technical challenges?

Pay special attention to systems 6, 7, and 8 — they're the hard ones.
```

```
CORRECT_ANSWER_1:
1. PostgreSQL — EASY
   DELETE FROM users WHERE email = 'alice@example.com';
   Also cascade to related tables (orders, reviews, etc.)
   Challenge: Foreign key constraints might prevent deletion → need 
   CASCADE or anonymization.

2. Redis cache — EASY
   DEL user:alice@example.com
   Or just let the TTL expire.
   Challenge: Need to know ALL cache keys associated with Alice.

3. Elasticsearch — MODERATE
   Delete by query: DELETE /index/_doc?q=user:alice@example.com
   Then force a merge to reclaim disk space.
   Challenge: Elasticsearch stores data in immutable segments. 
   Deletion marks documents as deleted but physical removal happens 
   during segment merging.

4. S3 Data Lake (raw logs) — HARD
   Raw event logs contain Alice's events interleaved with other users' 
   events in the same files (e.g., a Parquet file with 1 million events, 
   50 of which are Alice's).
   
   Options:

   a) Rewrite entire files without Alice's events (expensive, slow)

   b) Use a privacy-aware format with encryption per user → delete 
      Alice's encryption key (crypto-shredding)

   c) Maintain a "deletion manifest" and filter at query time
   
   Challenge: This can require rewriting TERABYTES of data.

5. Snowflake — MODERATE
   DELETE FROM tables WHERE user_id = (Alice's ID)
   But: If Alice's data is part of aggregated tables (e.g., 
   "revenue_by_region"), her individual contribution is mathematically 
   baked into the aggregate. Can you "un-aggregate" her?
   
   Challenge: Aggregated/derived data may not be deletable in a 
   meaningful way.

6. Kafka (append-only log) — VERY HARD ⚠️
   Kafka is designed to be APPEND-ONLY and IMMUTABLE. You cannot 
   delete a specific message from the middle of a topic.
   
   Options:

   a) Wait for retention to expire (but this might be months/years)

   b) Use log compaction with tombstone records

   c) Encrypt per-user and delete the key (crypto-shredding)

   d) Rewrite the entire topic without Alice's events (extremely 
      expensive and operationally risky)
   
   This is Kleppmann's key point: "How can we ensure deletion of some 
   data in the middle of a file that is supposed to be immutable?"

7. Trained ML model — EXTREMELY HARD ⚠️
   Alice's data influenced the model's weights. Can you "unlearn" her 
   contribution without retraining from scratch?
   
   Options:

   a) Retrain the model without Alice's data (expensive but thorough)

   b) Use "machine unlearning" techniques (research area, not production-ready)

   c) Argue that the model's weights don't constitute "personal data" 
      (legally uncertain)
   
   This is an active area of both legal and technical debate.

8. Backup tapes — MODERATE-HARD
   Options:

   a) Maintain a "deletion manifest" — when restoring from backup, 
      apply deletions before the data becomes accessible

   b) Encrypt per-user and destroy keys (crypto-shredding)

   c) Accept that backup deletion isn't feasible and rely on backup 
      retention policies (backups expire after 2 years)
   
   Challenge: You can't easily edit a specific record on a backup tape.

GRADING_RUBRIC:
- Must address ALL 8 systems
- Must identify Kafka (immutable log) as the hardest challenge
- Must mention crypto-shredding for at least one system
- Must acknowledge that ML model deletion is an open problem
- Key insight: GDPR deletion creates ENGINEERING CHALLENGES for 
  architectures built around immutability
- Bonus: mentioning "machine unlearning"
- Bonus: mentioning the tension between append-only logs and deletion
```

---

## 📖 The Reveal: Data Systems Meet the Law

![Data Privacy and Legal Compliance](./assets/data_privacy_compliance.png)

### The Key Regulations

**GDPR (EU):**
- Right to erasure (right to be forgotten)
- Data can only be collected for a specified, explicit purpose
- Cannot be used for any other purpose than originally stated
- Must not be kept longer than necessary

**CCPA (California):**
- Similar rights for California residents
- Right to know what data is collected
- Right to delete personal data
- Right to opt out of data selling

**EU AI Act:**
- Restrictions on how personal data can be used in AI systems
- Requirements for transparency and explainability

---

## 🤔 YOUR TURN — The Data Minimization Debate

```
QUESTION_2:
Kleppmann introduces the "data minimization" principle (German: 
Datensparsamkeit — literally "data thriftiness"):

"Don't collect data you don't need. Don't keep data longer than 
necessary."

This CONTRADICTS the "big data" philosophy of: "Store everything! 
You might find it useful someday!"

1. Argue FOR data minimization (3 reasons)
2. Argue AGAINST data minimization (3 reasons)
3. Which approach do you think is right? Is there a middle ground?
```

```
CORRECT_ANSWER_2:
ARGUMENTS FOR DATA MINIMIZATION:

1. LEGAL COMPLIANCE: GDPR mandates it. Collecting data without a 
   specified purpose is illegal in the EU. Fines can be up to 4% 
   of global revenue.

2. SECURITY RISK: Data you don't have CAN'T be breached. Every 
   additional data point you store is a liability. If hackers steal 
   your database, the damage is proportional to what you stored.
   "The cost-benefit calculation should also take into account the 
   risks of liability and reputational damage if the data were to 
   be leaked."

3. ENGINEERING SIMPLICITY: Less data = simpler systems, cheaper 
   storage, faster queries, easier migrations, simpler compliance 
   audits. Every field you DON'T store is a field you don't have 
   to maintain, migrate, index, or explain.

ARGUMENTS AGAINST DATA MINIMIZATION:

1. MISSED OPPORTUNITIES: That "useless" clickstream data might reveal 
   a product insight that drives 10x growth. You can't retroactively 
   collect data you didn't store.

2. ML REQUIRES DATA: ML models improve with more data. Discarding 
   training data limits your ability to improve models over time.

3. DEBUGGING AND FORENSICS: When something goes wrong, detailed logs 
   are invaluable. If you minimized logging, you might not be able 
   to diagnose production issues.

MIDDLE GROUND:
- ANONYMIZE rather than delete: Strip PII but keep the behavioral data
- USE RETENTION POLICIES: Keep detailed data for 30 days, aggregated 
  data for 2 years, delete the rest
- ENCRYPT PER-USER: Store encrypted data. To "delete" a user, delete 
  their encryption key (crypto-shredding)
- SEPARATE PII FROM ANALYTICS: Store user profiles in one system 
  (with deletion capability), analytics events in another (with 
  pseudonymized user IDs)
- COLLECT WITH PURPOSE: Don't collect everything "just in case." 
  Define specific use cases upfront, collect only what's needed for 
  those use cases.

GRADING_RUBRIC:
- Must give at least 2 arguments for each side
- Must propose a middle ground
- Key insight: this is a GENUINE TRADE-OFF, not a clear-cut answer
- Must mention security risk as an argument for minimization
- Bonus: mentioning anonymization and crypto-shredding
- Bonus: mentioning retention policies
```

---

## 🤔 YOUR TURN — The Ethics Scenario

```
QUESTION_3:
Kleppmann raises a sobering point that many engineers overlook:

"When data could reveal criminalized behaviors (e.g., homosexuality 
in several Middle Eastern and African countries, or seeking an 
abortion in several states in the United States), storing that data 
creates real safety risks for users."

You're building a period-tracking app. Your data includes:
- User's menstrual cycle dates
- Pregnancy test results
- Location data (GPS from the phone)

A government issues a subpoena demanding all data for a specific 
user who is suspected of seeking an illegal abortion.

1. What data do you have that could be incriminating?
2. If you had practiced data minimization, how would the situation 
   be different?
3. What architectural decisions could you have made to protect users?
```

```
CORRECT_ANSWER_3:
1. Incriminating data:
   - Missed periods + sudden return to normal cycle → circumstantial 
     evidence of pregnancy termination
   - Pregnancy test results → direct evidence of pregnancy
   - Location data near abortion clinics → travel evidence
   - IP address logs → approximate location over time
   - Even search queries within the app could be revealing

2. With data minimization:
   - Don't store location data (a period tracker doesn't NEED GPS)
   - Don't log IP addresses (or hash them immediately)
   - Store cycle data on-device only (not on your servers) — local-first
   - Don't store pregnancy test results (users can track this locally)
   - With these practices, you would have NO data to hand over to 
     the government, because you never collected it.
   - "Data you don't have can't be subpoenaed."

3. Architectural decisions for user protection:

   a) LOCAL-FIRST ARCHITECTURE: Store sensitive data only on the user's 
      device. Sync encrypted data to the cloud only for backup, with 
      keys held only by the user.

   b) END-TO-END ENCRYPTION: Even if you store data on your servers, 
      encrypt it so that only the user can decrypt it. You literally 
      cannot comply with a subpoena because you can't read the data.

   c) DATA MINIMIZATION BY DEFAULT: Don't collect data you don't need 
      for the core product functionality.

   d) PSEUDONYMIZATION: Use random IDs instead of email addresses. 
      Even if data is subpoenaed, it can't be linked to a person.

   e) NO SERVER-SIDE ANALYTICS: If you must do analytics, do it on 
      aggregated, anonymized data that can't be traced to individuals.

KEY INSIGHT: Architecture decisions have HUMAN CONSEQUENCES. The 
technical choice of "should we store this data on our servers?" can 
literally affect someone's safety and freedom.

GRADING_RUBRIC:
- Must identify at least 3 types of incriminating data
- Must explain how data minimization would have helped
- Must propose at least 2 protective architectural decisions
- Must demonstrate understanding that this is NOT hypothetical — 
  real cases have occurred
- Key insight: engineering ethics is as important as engineering skill
- Bonus: mentioning local-first or end-to-end encryption
- Bonus: mentioning that "data you don't have can't be subpoenaed"
```

---

## 📖 The Cost of Data Beyond the S3 Bill

Kleppmann makes a powerful point that many engineers miss:

> "The costs of storage extend beyond the bill you pay for S3. The cost-benefit calculation should also take into account the risks of liability, reputational damage if the data were to be leaked, and the risk of legal costs and fines."

```
QUESTION_4:
You're a data engineer evaluating whether to store user browsing 
history for potential future use. Calculate the TRUE cost, not just 
the storage cost:

Storage cost: ~$1,000/year for 50 TB on S3

What other costs should you factor in? List at least 5 additional 
cost categories beyond the S3 bill.
```

```
CORRECT_ANSWER_4:
The TRUE cost of storing 50 TB of browsing history:

1. STORAGE: $1,000/year (S3) ← This is the EASY part

2. SECURITY COSTS:
   - Encryption at rest and in transit
   - Access control and audit logging
   - Security team time for monitoring
   - Penetration testing
   - Incident response planning
   Estimate: $10,000-50,000/year in security overhead

3. COMPLIANCE COSTS:
   - Legal review of data processing agreements
   - GDPR/CCPA compliance engineering (deletion capability, consent 
     management, data subject access requests)
   - SOC 2 / PCI audit costs if applicable
   - Privacy Impact Assessments
   Estimate: $20,000-100,000/year in legal + engineering time

4. BREACH LIABILITY:
   - If leaked: GDPR fines up to 4% of global revenue
   - Notification costs (legally required in many jurisdictions)
   - Reputational damage (lost customers, stock price impact)
   - Legal defense costs
   Expected value: probability × impact = significant even at low probability

5. ENGINEERING OVERHEAD:
   - Building and maintaining deletion pipelines (GDPR compliance)
   - Data catalog and governance
   - Access control management
   - Data quality monitoring
   - Migration when storage format changes
   Estimate: 0.5-1 FTE/year = $75,000-150,000

6. OPPORTUNITY COST:
   - Engineering time spent managing this data isn't spent building 
     product features
   - If the data turns out to be useless (common!), all costs were wasted

7. GOVERNMENT/LEGAL RISK:
   - Data can be subpoenaed
   - Laws may change, making previously legal storage illegal
   - Political risks (sanctions, data residency changes)

TOTAL TRUE COST: $100,000-300,000+/year, not $1,000.
The S3 bill is LESS THAN 1% of the true cost.

GRADING_RUBRIC:
- Must list at least 5 cost categories beyond storage
- Must include breach liability
- Must include compliance/engineering costs
- Key insight: the S3 bill is the LEAST significant cost
- Bonus: estimating dollar amounts
- Bonus: mentioning opportunity cost
```

---

## 🧪 Checkpoint Quiz

### Q1: GDPR Engineering Challenge
```
QUESTION:
Your system uses an append-only event log (like Kafka) as the backbone 
of its event-driven architecture. A user requests GDPR deletion.

Propose TWO different technical approaches to handle this, explaining 
the pros and cons of each.
```

```
CORRECT_ANSWER:
APPROACH 1: CRYPTO-SHREDDING
How: Each user's events are encrypted with a per-user key. When a user 
requests deletion, delete their encryption key. The events remain in 
the log but are now unreadable gibberish.

Pros:
- No need to rewrite the immutable log
- Instant "deletion" (just delete the key)
- Simple to implement if encryption is already in place

Cons:
- Adds encryption/decryption overhead to every read/write
- Key management becomes critical infrastructure
- Regulatory interpretation: some authorities may not accept encrypted-
  but-present data as "deleted"

APPROACH 2: TOPIC REWRITING
How: Create a new version of the topic, copying all events EXCEPT those 
belonging to the deleted user. Then swap the new topic in and delete 
the old one.

Pros:
- Data is physically removed — no ambiguity
- No ongoing overhead (no encryption)

Cons:
- Extremely expensive for large topics (rewriting terabytes)
- Requires downtime or complex dual-read during the swap
- Must update all downstream consumers to read from the new topic
- Operationally risky

GRADING_RUBRIC:
- Must propose 2 distinct approaches
- Must include pros AND cons for each
- Must include crypto-shredding as one approach
- Key insight: there's no perfect solution for GDPR + immutable logs
```

### Q2: Ethical Framework
```
QUESTION:
You're designing a new feature that tracks user behavior to improve 
product recommendations. Before building it, what 5 questions should 
you ask yourself to ensure ethical data practices?
```

```
CORRECT_ANSWER:
The Ethical Data Checklist:

1. "IS THIS DATA NECESSARY for the stated purpose?"
   (Data minimization — collect only what you need)

2. "DOES THE USER KNOW we're collecting this, and have they CONSENTED?"
   (Transparency and informed consent)

3. "WHAT HAPPENS IF THIS DATA IS LEAKED?"
   (Assess the impact: embarrassment? Financial loss? Physical safety?)

4. "CAN WE ACHIEVE THE SAME GOAL with less data or anonymized data?"
   (Privacy by design — use the least invasive approach)

5. "HOW LONG DO WE NEED TO KEEP THIS DATA, and when will we delete it?"
   (Retention policy — don't keep data indefinitely "just in case")

Bonus questions:
6. "Could this data be used to discriminate against users?"
   (Bias and fairness in ML models)
7. "Could a government compel us to hand this over?"
   (Legal and political risk assessment)
8. "Would I be comfortable if my own data were treated this way?"
   (The empathy test)

GRADING_RUBRIC:
- Must include at least 4 of the 5 core questions
- Must include data minimization
- Must include consent/transparency
- Must include breach impact assessment
- Key insight: ethics is a DESIGN constraint, not an afterthought
```

---

## 💡 Key Takeaway

> **Privacy regulations like GDPR aren't just legal checkboxes — they create fundamental engineering challenges, especially for architectures built around immutable data structures (append-only logs, ML training data, backups). The true cost of storing personal data is 100x the S3 bill when you account for security, compliance, breach liability, and engineering overhead. Sometimes the best architectural decision is not to store data at all.**

---

→ [Module 10: Chapter 1 Final Assessment](./10-module-final-assessment.md)
