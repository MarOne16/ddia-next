---
book_pages: "38-41"
pdf_pages: "38-41"
---

# Module 6: Cloud Native Architecture Deep Dive

## 🎯 Learning Objective
Understand the technical architecture of cloud native systems: separation of storage and compute, object storage, multitenancy, and the layering of cloud services.

---

## 🎭 Situation: The Architecture Review

You're reviewing the architecture of a new cloud-based analytics database your team is building. The lead architect presents two designs:

**Design A (Traditional):** Each machine has local SSDs storing the data AND runs the query engine. To scale storage, you add more machines. To scale compute, you add more machines. Storage and compute always scale together.

**Design B (Cloud Native):** Data is stored in S3 (object storage). Query engines run on separate compute instances. To scale storage, buy more S3 space. To scale compute, spin up more query instances. Storage and compute scale independently.

---

## 🤔 YOUR TURN — Compare the Designs

```
QUESTION_1:
Before reading further:

1. What's the problem with Design A's approach of coupling storage 
   and compute on the same machines?
2. What are the advantages of Design B's separation?
3. Can you think of any disadvantages of Design B?
4. Name a real-world system that uses each approach.
```

```
CORRECT_ANSWER_1:
1. Problems with coupled storage + compute (Design A):
   - WASTED RESOURCES: If you need more storage but not more compute, 
     you still have to buy full machines (with CPUs you don't use). 
     And vice versa.
   - SCALING FRICTION: Can't independently scale storage and compute 
     to match actual demand.
   - FAILURE COUPLING: If a machine dies, you lose both compute AND 
     the data stored on it. Need replication to avoid data loss.
   - INFLEXIBILITY: Different workloads need different ratios 
     (analytics = lots of storage, little compute vs. real-time 
     processing = lots of compute, little storage).

2. Advantages of separated storage + compute (Design B):
   - INDEPENDENT SCALING: Scale storage and compute separately. Store 
     100 TB but only run 4 query instances? Fine.
   - ELASTICITY: Spin up 100 compute instances for a big query, then 
     shut them down. Pay only for what you use.
   - DURABILITY: S3 provides 11 nines of durability automatically. 
     No need to manage disk replication yourself.
   - COST EFFICIENCY: Compute instances can be ephemeral (spot/preemptible 
     instances are much cheaper).
   - SIMPLICITY: No need for RAID or disk management.

3. Disadvantages of separation:
   - NETWORK DEPENDENCY: Every query must fetch data over the network 
     from S3. Network latency and bandwidth become bottlenecks.
   - COLD START LATENCY: If compute instances have no local cache, the 
     first query is slow (must download data from S3).
   - NETWORK COSTS: Data transfer between S3 and compute instances can 
     be expensive (especially cross-region).
   - COMPLEXITY: More architectural complexity to manage (caching layers, 
     data format optimization, network tuning).

4. Real-world examples:
   - Design A: Traditional PostgreSQL, MySQL, self-hosted ClickHouse
   - Design B: Snowflake (S3 for storage, separate compute warehouses), 
     BigQuery, AWS Aurora (EBS-based storage, separate compute)

GRADING_RUBRIC:
- Must identify resource waste as the key problem with coupling
- Must identify independent scaling as the key benefit of separation
- Must identify network dependency as the key drawback of separation
- Bonus: naming real systems (Snowflake is the canonical example)
```

---

## 📖 The Reveal: How Cloud Native Storage Works

### The Three Layers of Cloud Storage

Kleppmann describes a **layered architecture** where higher-level services build upon lower-level ones:

```
┌─────────────────────────────────────────┐
│  HIGHEST LEVEL: Snowflake, BigQuery     │  ← Full analytics database
│  (Data warehouse as a service)          │
├─────────────────────────────────────────┤
│  MID LEVEL: Virtual Block Devices       │  ← Emulates a disk
│  (Amazon EBS, Azure Managed Disks)      │
├─────────────────────────────────────────┤
│  BASE LEVEL: Object Storage             │  ← Raw file storage
│  (Amazon S3, Azure Blob, Cloudflare R2) │
├─────────────────────────────────────────┤
│  FOUNDATION: IaaS (VMs/Instances)       │  ← Raw compute
│  (EC2, GCE, Azure VMs)                  │
└─────────────────────────────────────────┘
```

### Object Storage vs. Filesystems

```
QUESTION_2:
Object storage (like S3) provides a much MORE LIMITED API than a 
traditional filesystem. You can basically do two things:
- PUT a file (upload)
- GET a file (download)

You CANNOT:
- Append to a file
- Modify a byte in the middle of a file
- List files with complex filtering
- Set file permissions at a granular level

Given these limitations, why would anyone use object storage? What makes 
it so popular despite being less capable than a normal filesystem?
```

```
CORRECT_ANSWER_2:
Object storage is popular BECAUSE of its simplicity, not despite it:

1. AUTOMATIC DISTRIBUTION: S3 automatically distributes data across 
   many machines and data centers. You never worry about disk space 
   on any individual machine.

2. EXTREME DURABILITY: 99.999999999% (11 nines) durability. Even if 
   entire machines or disks fail, your data is safe. This is MUCH 
   better than local disks (even with RAID).

3. INFINITE SCALABILITY: You can store petabytes without provisioning 
   anything. Just upload files. No capacity planning.

4. LOW COST: Object storage is the cheapest form of cloud storage. 
   S3 Standard is ~$0.023/GB/month ($23/TB/month).

5. THE SIMPLICITY IS A FEATURE: By offering a limited API, the service 
   can optimize internally without exposing complexity to users. 
   The constraint enables the benefits.

6. HTTP API: Accessible from anywhere via standard HTTP requests. 
   No need for special drivers, mount points, or network filesystem 
   protocols.

The trade-off: You sacrifice the ability to modify files in place, 
but you gain reliability, scalability, and cost-effectiveness that 
no local filesystem can match.

KEY INSIGHT: Cloud native databases (like Snowflake) work AROUND the 
limitations by storing data as large, immutable files (e.g., Parquet 
files of 100MB each). They never modify a file — they write a new one 
and delete the old one. This aligns perfectly with how analytical data 
is typically used.

GRADING_RUBRIC:
- Must identify at least 3 benefits of object storage
- Must acknowledge the limited API as a deliberate trade-off
- Key insight: the limitations enable the benefits
- Bonus: mentioning immutable file patterns used by databases on S3
- Bonus: mentioning specific durability numbers (11 nines)
```

---

## 🤔 YOUR TURN — Virtual Disks vs. Object Storage

```
QUESTION_3:
Kleppmann describes two ways to store data in the cloud:

A) Virtual Block Devices (EBS): Emulates a disk. You can mount it 
   to a VM and use it like a normal filesystem. But every I/O 
   operation is actually a network call.

B) Object Storage (S3): Stores files. Limited API. But designed 
   from the ground up for the cloud.

Given that a virtual block device emulates a normal disk, why don't 
cloud native databases just use EBS instead of S3? What are the 
specific problems with virtual disks?
```

```
CORRECT_ANSWER_3:
Problems with virtual block devices (EBS):

1. NETWORK SENSITIVITY: Every I/O operation on EBS is a network call. 
   A brief network glitch can cause I/O errors that traditional 
   databases don't handle well (they're designed assuming disks are 
   local and reliable).

2. EMULATION OVERHEAD: EBS emulates a block device (4 KiB blocks). 
   This emulation adds latency and complexity that isn't present in 
   systems designed directly for network storage.

3. COUPLING TO INSTANCES: An EBS volume is attached to ONE instance 
   at a time. This makes it harder to share data between compute nodes 
   or to quickly scale out.

4. CAPACITY PLANNING: EBS volumes have a fixed size (you provision 
   100 GB or 1 TB). If you run out, you need to resize — not truly 
   elastic like S3's unlimited capacity.

5. COST: EBS is significantly more expensive per GB than S3 
   (~$0.10/GB/month for EBS gp3 vs ~$0.023/GB/month for S3 Standard).

Why cloud native databases prefer S3:
- They can manage their own data format and layout optimized for 
  their workload
- They avoid the block device emulation overhead
- They get S3's durability and scalability automatically
- They can separate storage (S3) from compute (instances) cleanly
- They manage smaller values in a separate service and store larger 
  data blocks in S3

GRADING_RUBRIC:
- Must identify network sensitivity as a key problem with EBS
- Must identify the emulation overhead
- Must explain why S3 is preferred by cloud native systems
- Bonus: comparing costs
```

---

## 📖 Multitenancy

```
QUESTION_4:
Cloud native systems are often "multitenant" — multiple customers' 
data and computation are handled on the SAME shared hardware.

1. What are the benefits of multitenancy for the cloud provider?
2. What are the risks for customers?
3. The "noisy neighbor" problem: what is it, and how could a database 
   provider mitigate it?
```

```
CORRECT_ANSWER_4:
1. Benefits for the cloud provider:
   - BETTER UTILIZATION: When Customer A is idle, Customer B can use 
     those resources. No hardware sits unused.
   - EASIER SCALABILITY: Add capacity for all customers at once 
     instead of per-customer provisioning.
   - EASIER MANAGEMENT: One system to monitor, patch, and upgrade 
     instead of one per customer.
   - LOWER COSTS: Economies of scale passed to customers.

2. Risks for customers:
   - PERFORMANCE INTERFERENCE: Another customer's heavy workload 
     could slow down your queries (noisy neighbor).
   - SECURITY: A bug in isolation could leak data between tenants.
   - COMPLIANCE: Your data might be on the same physical machine as 
     a competitor's data or data from a sanctioned country.
   - PREDICTABILITY: Performance can vary depending on other tenants' 
     activity (harder to guarantee SLAs).

3. The "noisy neighbor" problem:
   Definition: When one tenant's workload consumes a disproportionate 
   share of shared resources (CPU, memory, I/O), degrading performance 
   for other tenants on the same hardware.

   Mitigations:
   - RESOURCE ISOLATION: Hard limits on CPU/memory per tenant (cgroups, 
     VM-level isolation)
   - FAIR SCHEDULING: Query schedulers that ensure no single tenant 
     monopolizes compute time
   - THROTTLING: Rate-limiting tenants that exceed their allocation
   - SEPARATE POOLS: High-priority tenants get dedicated hardware
   - WORKLOAD CLASSIFICATION: Identifying and deprioritizing heavy 
     queries automatically

GRADING_RUBRIC:
- Must define noisy neighbor correctly
- Must list at least 2 benefits AND 2 risks
- Must propose at least 2 mitigation strategies
- Bonus: mentioning specific isolation technologies (cgroups, VMs)
```

---

## 🧪 Checkpoint Quiz

### Q1: Architecture Matching
```
QUESTION:
Match each system to its architectural style:

Systems: PostgreSQL on bare metal, Snowflake, AWS Aurora, DuckDB, 
Google BigQuery, Self-hosted ClickHouse

Categories: 
- Traditional (coupled storage+compute, self-hosted)
- Cloud native (separated storage+compute)
- Single-node (runs on one machine)
```

```
CORRECT_ANSWER:
Traditional: PostgreSQL on bare metal, Self-hosted ClickHouse
Cloud native: Snowflake, AWS Aurora, Google BigQuery
Single-node: DuckDB

Notes:
- DuckDB is a single-process, in-memory analytical database (like 
  SQLite for analytics)
- Aurora is cloud native because it uses a separate distributed 
  storage layer (not EBS)
- ClickHouse CAN be cloud native (ClickHouse Cloud), but self-hosted 
  ClickHouse is traditional

GRADING_RUBRIC:
- All 6 must be correctly categorized
- Accept "ClickHouse" in either category with justification
```

### Q2: System Design
```
QUESTION:
You're designing a cloud native analytics database. A user submits a 
query that needs to scan 50 GB of data stored in S3. Walk through 
what happens step by step, including any performance optimizations 
you would implement.
```

```
CORRECT_ANSWER:
Step-by-step execution:

1. QUERY PARSING: The query engine parses and optimizes the SQL query. 
   It determines which columns and rows are needed.

2. METADATA LOOKUP: Check a metadata catalog to find which S3 files 
   contain the relevant data (e.g., which Parquet files cover the 
   requested time range and columns).

3. PREDICATE PUSHDOWN: Using statistics stored in file headers (min/max 
   values per column per file), skip files that definitely don't 
   contain matching data. This might reduce 50 GB to 10 GB.

4. COLUMN PRUNING: Since data is stored in columnar format (Parquet), 
   download only the columns needed by the query, not entire rows. 
   This might reduce 10 GB to 2 GB.

5. LOCAL CACHE CHECK: Check if any of the needed files are already 
   cached on the compute instance's local SSD. If so, skip the 
   S3 download.

6. PARALLEL DOWNLOAD: Distribute the remaining file downloads across 
   multiple compute instances. Each instance downloads and processes 
   a subset of the data in parallel.

7. LOCAL PROCESSING: Each compute instance processes its chunk locally 
   (filtering, aggregating).

8. SHUFFLE/MERGE: Results from all compute instances are combined 
   (e.g., merging partial aggregates).

9. RESULT RETURN: Final result sent to the user.

Performance optimizations:
- File format: Parquet with row groups and column chunks for selective reading
- Partitioning: Data partitioned by date so time-range queries skip 
  entire partitions
- Clustering/sorting: Data sorted within partitions by frequently 
  filtered columns
- Caching: Hot data cached on local SSDs
- Compression: Columnar data compresses very well (10x-100x)

GRADING_RUBRIC:
- Must describe the S3 download step
- Must mention parallelism across compute instances
- Must mention at least 2 optimizations (predicate pushdown, column 
  pruning, caching, partitioning)
- Key insight: the goal is to minimize the amount of data transferred 
  from S3 to compute
```

---

## 💡 Key Takeaway

> **Cloud native architecture separates storage (cheap, durable, scalable object storage like S3) from compute (elastic, ephemeral instances). This separation enables independent scaling, cost efficiency, and elasticity — but introduces network dependency and requires careful optimization to minimize data transfer. This is the most important architectural shift in modern data systems.**

---

→ [Module 7: Distributed vs. Single-Node Systems](./07-module-distributed-vs-single-node.md)
