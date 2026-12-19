---
book_pages: "36-38"
pdf_pages: "36-38"
---

# Module 5: Cloud vs. Self-Hosting

## 🎯 Learning Objective
Evaluate the trade-offs between cloud services and self-hosted infrastructure, and develop the judgment to make context-dependent recommendations.

---

## 🎭 Situation: The Board Room Debate

You're the Head of Data Engineering at a Series B startup (50 engineers, $30M raised). The CTO and CFO are in a heated argument:

**CTO:** *"We should move everything to AWS managed services. Aurora for the database, ElastiCache for caching, OpenSearch for search. Our engineers are spending 40% of their time managing infrastructure instead of building features."*

**CFO:** *"I just saw the AWS bill: $180,000/month and climbing. That article from Basecamp said they saved $7 million over 5 years by leaving the cloud. We should buy our own servers."*

They both turn to you: *"What should we do?"*

---

## 🤔 YOUR TURN — Take a Side

```
QUESTION_1:
Before reading further, formulate your recommendation:

1. Who do you agree with, the CTO or the CFO? Why?
2. What questions would you ask before making a final decision?
3. What factors make the cloud MORE cost-effective?
4. What factors make self-hosting MORE cost-effective?
```

```
CORRECT_ANSWER_1:
The answer is: IT DEPENDS. Neither is universally right. Here's the 
framework for deciding:

Questions to ask first:
- What percentage of the $180K is compute vs. storage vs. data transfer?
- How variable is the load? (Spiky = cloud advantage, stable = self-host)
- Does the team have ops/infrastructure expertise? (No = cloud advantage)
- What's the growth trajectory? (Rapid growth = cloud for elasticity)
- Are there compliance requirements? (Some require specific hosting)
- What's the opportunity cost of engineer time on infrastructure?

CLOUD is more cost-effective when:
- Load is highly VARIABLE (scale up/down dynamically)
- The team LACKS infrastructure expertise (hiring DBAs is expensive)
- You need to MOVE FAST (cloud services are instant, buying servers 
  takes weeks)
- You need ELASTICITY (Black Friday traffic spikes)
- The dataset is large for ANALYTICS (pay per query, not per server)

SELF-HOSTING is more cost-effective when:
- Load is PREDICTABLE and STABLE (same number of servers needed 24/7)
- The team already HAS infrastructure expertise
- You're at SCALE (at Basecamp's scale, the economics flip)
- You need full CONTROL (custom tuning, debugging, feature requests)
- You're doing LATENCY-SENSITIVE work (high-frequency trading)

For a Series B startup: The CTO is probably right FOR NOW. The 40% 
time on infrastructure is a massive opportunity cost. But the CFO's 
concern is valid — they should optimize cloud spending (right-sizing, 
reserved instances, spot instances) rather than leaving entirely.

GRADING_RUBRIC:
- MUST say "it depends" or equivalent — not pick one side definitively
- MUST list at least 3 questions to ask
- MUST describe scenarios favoring each option
- Key insight: it's about CONTEXT (team skills, load patterns, growth)
- Bonus: mentioning reserved instances/savings plans as middle ground
- Penalty: giving a one-size-fits-all answer without qualifications
```

---

## 📖 The Reveal: The Build vs. Buy Spectrum

![Cloud vs Self-Hosting Decision Spectrum](./assets/cloud_vs_selfhost.png)

Kleppmann frames this as a **spectrum**, not a binary choice:

```
Full Self-Hosted ←──────────────────────→ Fully Cloud/SaaS

Bespoke in-house → Open-source  → IaaS   → Managed    → SaaS
software           self-managed   (VMs)    Services     (API only)
                   (e.g., run    (e.g.,   (e.g.,       (e.g., 
                   PostgreSQL    EC2)     RDS,         Snowflake,
                   on bare                Aurora)      BigQuery)
                   metal)
```

The common **rule of thumb**: Things that are a **core competency** or **competitive advantage** should be done in-house. Things that are **non-core, routine, or commonplace** should be outsourced.

---

## 🤔 YOUR TURN — The Cloud Risks

```
QUESTION_2:
Kleppmann identifies six major downsides of cloud services. Before 
reading them, try to list as many risks as you can think of.

Think about: What happens when things go wrong? What control do you lose?
```

```
CORRECT_ANSWER_2:
The six major risks:

1. MISSING FEATURES: If you need a feature the service doesn't have, 
   you can only politely ask the vendor. You can't implement it yourself.
   Example: You need a specific PostgreSQL extension that RDS doesn't support.

2. OUTAGES: When the service goes down, all you can do is WAIT. You have 
   no ability to restart the service, failover manually, or diagnose the 
   root cause. You're completely dependent on the vendor.
   Example: The 2017 S3 outage took down half the internet.

3. DEBUGGING BLIND SPOTS: You can't access server-side metrics, OS-level 
   performance counters, or internal logs. When performance degrades, 
   you're debugging with one hand tied behind your back.

4. VENDOR LOCK-IN: If the service shuts down, becomes too expensive, or 
   changes in ways you don't like, migrating away is painful and costly. 
   Most cloud services have PROPRIETARY APIs (no standards), making 
   switching expensive.
   Example: Google's reputation for killing products.

5. GEOPOLITICAL RISK: If the cloud provider is in another country and 
   political sanctions arise, you could be locked out of your data.

6. DATA SECURITY TRUST: You must trust the provider to keep your data 
   secure. This complicates compliance with privacy regulations.

GRADING_RUBRIC:
- Must identify at least 4 of the 6 risks
- Key risks: vendor lock-in and debugging blind spots are the most 
  commonly underestimated
- Bonus: giving a real-world example for each risk
- Common misconception: "The cloud is always more reliable" — No! 
  Cloud outages affect EVERYONE simultaneously
```

---

## 🤔 YOUR TURN — Cost Analysis Scenario

```
QUESTION_3:
You're running an analytical workload with these characteristics:
- Dataset: 10 TB
- Query pattern: Analysts run complex queries sporadically during 
  business hours (9 AM - 6 PM, Monday to Friday)
- Peak: 20 concurrent complex queries at the busiest hour
- Off-peak: Nearly zero queries on nights and weekends

Option A: Run a self-hosted ClickHouse cluster (8 machines, always on)
Option B: Use BigQuery (serverless, pay per query)

Walk through the cost reasoning for each option.
Which one is likely cheaper and why?
```

```
CORRECT_ANSWER_3:
OPTION B (BigQuery) is likely much cheaper for this workload.

Reasoning:

OPTION A (Self-hosted ClickHouse):
- 8 machines running 24/7/365
- Utilized only ~45 hours/week out of 168 hours/week = 27% utilization
- You're paying for 73% idle time
- Plus: server maintenance, monitoring, security patches, hiring someone 
  who knows ClickHouse ops
- Rough estimate: 8 × $500/month/machine = $4,000/month hardware 
  + 0.5 FTE for ops = ~$7,000+/month total

OPTION B (BigQuery):
- Pay per TB scanned per query (on-demand pricing: ~$6.25/TB)
- Analysts run queries only during business hours
- 10 TB dataset, but most queries scan a fraction of it (with 
  partitioning and clustering)
- Off-hours: $0 cost
- Weekends: $0 cost
- No ops overhead — Google manages everything
- Rough estimate: Maybe $2,000-4,000/month depending on query volume

THE KEY INSIGHT: Cloud services excel when load is VARIABLE or SPORADIC. 
The more "bursty" your workload, the more the cloud's pay-per-use model 
saves you.

HOWEVER, if analysts were running queries 24/7 with consistent load, 
self-hosted ClickHouse could be cheaper because the machines would be 
fully utilized.

GRADING_RUBRIC:
- Must identify that the SPORADIC usage pattern favors cloud
- Must calculate or estimate utilization rate for self-hosted option
- Must mention that the self-hosted option pays for idle time
- Key insight: "Capacity planning becomes financial planning" in the cloud
- Bonus: mentioning BigQuery's slot-based pricing as an alternative
- Bonus: mentioning that storage and compute are separate in BigQuery
```

---

## 📖 Deep Dive: When Cloud Goes Wrong

### The Vendor Lock-in Trap

```
QUESTION_4:
Your company has been using AWS DynamoDB for 3 years. You have 500 
tables, millions of lines of application code with DynamoDB-specific 
query patterns, and your entire team's expertise is in DynamoDB.

A competitor offering a 50% cheaper alternative appears. How painful 
would migration be? What factors create the "lock-in"?
```

```
CORRECT_ANSWER_4:
Migration would be EXTREMELY painful. The lock-in factors:

1. PROPRIETARY API: DynamoDB's API is unique to AWS. There's no 
   "standard NoSQL API" that works across providers. Every query in 
   your application code needs to be rewritten.

2. DATA MODEL: DynamoDB has specific concepts (partition keys, sort keys, 
   GSIs, LSIs) that don't map 1:1 to other databases. Your entire data 
   model may need redesigning.

3. CODE COUPLING: Millions of lines of code with DynamoDB SDK calls, 
   DynamoDB-specific error handling, DynamoDB-specific pagination logic.

4. TEAM EXPERTISE: Your team spent 3 years learning DynamoDB's quirks, 
   performance tuning, and best practices. That knowledge doesn't 
   transfer to a new system.

5. OPERATIONAL TOOLING: All your monitoring, alerting, CI/CD pipelines, 
   and IAM policies are built around DynamoDB. These all need to be 
   rebuilt.

6. DATA MIGRATION: Moving the data itself: schema transformation, 
   validation, downtime or dual-write period, consistency verification.

MITIGATION STRATEGIES (for new projects):
- Use abstraction layers (e.g., repository pattern) to isolate DB-specific 
  code
- Prefer services with compatible APIs or open standards
- Periodically evaluate exit costs as part of architecture reviews
- Use multi-cloud where critical (but this adds complexity)

THE HARD TRUTH: The 50% cheaper alternative would need to save MILLIONS 
to justify the engineering cost of migration. This is why lock-in is so 
powerful — the switching cost exceeds the price difference.

GRADING_RUBRIC:
- Must identify at least 4 lock-in factors
- Must explain why migration is impractical despite cost savings
- Key insight: lock-in is not just about the API — it's about 
  code, expertise, tooling, and process
- Bonus: mentioning mitigation strategies
```

---

## 🧪 Checkpoint Quiz

### Q1: Decision Framework
```
QUESTION:
For each scenario, would you recommend cloud or self-hosting? 
Justify each answer in one sentence.

a) A high-frequency trading firm processing stock orders in microseconds

b) A startup building an MVP with 2 engineers and 3 months of runway

c) A hospital system storing patient medical records in Germany

d) A streaming service processing 500 TB of video encoding per day 
   with predictable, constant load

e) A seasonal e-commerce store that gets 10x traffic on Black Friday
```

```
CORRECT_ANSWER:
a) SELF-HOSTED — Microsecond latency requires full hardware control 
   (custom network cards, kernel bypass, co-located servers); cloud 
   adds too much latency variance.

b) CLOUD — 2 engineers can't afford to manage infrastructure; they 
   need to ship product, not run servers.

c) HYBRID — German data residency laws may require data to stay in 
   Germany (cloud providers have German regions, but the hospital 
   may prefer on-premises for maximum control over patient data, 
   with cloud for non-sensitive workloads).

d) SELF-HOSTED likely cheaper — Predictable, constant load means 
   machines are fully utilized 24/7; at 500 TB/day scale, cloud 
   egress and compute costs would be enormous.

e) CLOUD — The 10x traffic spike on Black Friday would require 
   provisioning (and paying for) 10x machines year-round if 
   self-hosted; cloud elasticity handles this perfectly.

GRADING_RUBRIC:
- All 5 should be correctly recommended with valid justification
- c) is intentionally ambiguous — accept either with good reasoning
- Key insight: the recommendation depends on load pattern, compliance, 
  team size, and latency requirements
```

### Q2: Cloud Economics
```
QUESTION:
Kleppmann says "capacity planning becomes financial planning" in the 
cloud. What does he mean by this? How does the skill set of an 
operations team change when moving to the cloud?
```

```
CORRECT_ANSWER:
TRADITIONAL OPS (self-hosted):
- Capacity planning: "How many disks do I need to buy? When will we 
  run out of space? Should I order more servers?"
- Skills: hardware procurement, OS administration, disk management, 
  network configuration, physical security

CLOUD OPS:
- Financial planning: "How much are we spending on each service? Are 
  these resources actually needed? Can we right-size our instances? 
  Should we use reserved vs. on-demand pricing?"
- Skills: cloud cost optimization, service selection, service integration, 
  monitoring cloud spending, understanding pricing models

The shift: Instead of "Do we have enough machines?", the question 
becomes "Are we paying for more than we need?" Physical capacity is 
unlimited in the cloud (just scale up), but the COST scales with it.

Other changes:
- Performance optimization → Cost optimization
- Machine provisioning → Service integration
- Individual machine monitoring → Service-level monitoring
- Hardware failure response → Cloud quota/limit management

GRADING_RUBRIC:
- Must explain the shift from physical capacity to financial capacity
- Must mention cost optimization as the new ops concern
- Must give at least 2 examples of how skills change
```

---

## 💡 Key Takeaway

> **Cloud vs. self-hosting is not a religious debate — it's a cost-benefit analysis that depends on your load patterns, team expertise, growth trajectory, and control requirements. Cloud excels for variable workloads and small teams; self-hosting excels for predictable loads at scale. The biggest cloud risk isn't cost — it's vendor lock-in.**

---

→ [Module 6: Cloud Native Architecture Deep Dive](./06-module-cloud-native-architecture.md)
