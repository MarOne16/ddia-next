---
book_pages: "187-189"
pdf_pages: "211-213"
---

# Module 8: Durable Execution & Workflows

## 🎯 Learning Objective
Understand workflows, tasks and workflow engines, how durable execution frameworks like Temporal give workflows exactly-once semantics by logging and replaying calls, and the pitfalls: idempotent external APIs, fragile code changes and nondeterminism.

---

## 🎭 Situation: Charged but Not Paid Out

Your payments startup processes **80,000 payments a day**. Each one follows the book's example workflow: check for fraud, debit the customer's credit card, deposit the funds into the merchant's bank account. Each step is a call to a different service, and the card and bank steps call third-party gateways.

Last month a payment-processor instance crashed right after the card was debited and before the bank deposit. The customer was charged, the merchant was never paid, and finance spent two days reconciling by hand.

The CTO says:

> *"In a monolith I'd just wrap it in a database transaction. What do we do now that it spans five services and two external companies?"*

---

## 🤔 YOUR TURN — Workflows and Engines

```
QUESTION_1:
1. Define a workflow and a task in the book's terms. How are workflow
   definitions typically written? What do some engines call tasks?
2. What does a workflow engine decide? What are its two main components
   and their roles? How can a workflow be triggered?
3. Name the three families of workflow engines the book describes, with
   examples.
4. Why can't the payment workflow simply be wrapped in a database
   transaction?
```

```
CORRECT_ANSWER_1:
1. A workflow is a sequence of steps, each step being a task, usually
   defined as a graph of tasks. Definitions can be written in a
   general-purpose programming language, a domain-specific language, or a
   markup language such as BPEL. Temporal calls tasks activities; others
   call them durable functions.

2. The engine decides when and on which machine to run each task, what to
   do if a task fails (e.g., the machine crashes), how many tasks may run
   in parallel, and more. It has an orchestrator, which schedules tasks,
   and an executor, which runs them. A workflow is triggered on a
   time-based schedule (by the orchestrator, e.g., hourly) or by external
   sources such as a web service or a human.

3. ETL/data orchestration: Airflow, Dagster, Prefect. Graphical notation
   (e.g., BPMN) so non-engineers can define workflows: Camunda, Orkes.
   Durable execution: Temporal, Restate.

4. In a service-based architecture the tasks run in different services,
   each with its own data, so a single database transaction can't span
   them. Also, the workflow interacts with third-party payment gateways
   over which you have limited control.

GRADING_RUBRIC:
- Must define workflow (graph of tasks) and task, with ways to define them
  and the activity/durable function naming
- Must list engine responsibilities, orchestrator vs executor, and
  trigger types
- Must name the three families with examples
- Must explain why a single transaction can't cover services and external
  gateways
```

---

## 📖 The Reveal: Workflows and Workflow Engines

In a service-based architecture, one business operation spans many services. The book's payment example:

```
[check fraud] ──ok──► [debit credit card] ──► [deposit to bank account]
      │
      └──fraud──► stop
```

This sequence is a **workflow**; each step is a **task** (Temporal: *activity*; others: *durable function*). Workflows are defined as a graph of tasks, in code, a DSL, or markup like **BPEL** (or drawn in **BPMN**).

A **workflow engine** decides when and where each task runs, what happens on failure, and how much runs in parallel. It has an **orchestrator** (schedules) and an **executor** (runs), and workflows are triggered by a **schedule** or by **external sources** (a web service, a human).

| Family | Examples | Focus |
|---|---|---|
| Data / ETL orchestration | Airflow, Dagster, Prefect | Scheduling data pipelines |
| Graphical (BPMN) | Camunda, Orkes | Workflows non-engineers can define |
| **Durable execution** | **Temporal, Restate** | Transaction-like guarantees across services |

---

## 🤔 YOUR TURN — Exactly Once

```
QUESTION_2:
Here's a fragment of the book's Temporal workflow:

@workflow.defn
class PaymentWorkflow:
    @workflow.run
    async def run(self, payment: PaymentRequest) -> PaymentResult:
        is_fraud = await workflow.execute_activity(
            check_fraud, payment,
            start_to_close_timeout=timedelta(seconds=15),
        )
        if is_fraud:
            return PaymentResultFraudulent
        credit_card_response = await workflow.execute_activity(
            debit_credit_card, payment,
            start_to_close_timeout=timedelta(seconds=15),
        )
        # ...

1. Explain how a durable execution framework provides exactly-once
   semantics when the process crashes after the card debit. What does it
   record, and what happens when the workflow re-executes?
2. Why must the third-party payment gateway still provide an idempotent
   API, and what must developers remember to do?
3. A developer swaps the order of check_fraud and debit_credit_card in
   the code while workflows are in flight. What can go wrong, and what's
   the safer way to change workflow code?
4. Another developer adds `if random.random() < 0.1:` and a call to
   `datetime.now()` inside the workflow. Why is that a problem, and what
   do frameworks offer to help?
```

```
CORRECT_ANSWER_2:
1. The framework logs all RPC calls and state changes to durable storage,
   much like a write-ahead log. If a task fails or the process crashes,
   the framework re-executes the workflow but skips the calls and state
   changes that already completed: it pretends to make the call and
   returns the logged result from the previous execution instead. So the
   card isn't debited again, and execution continues with the bank
   deposit.

2. A crash may happen after the gateway processed a request but before
   the result was logged, so the call can be made again; the external
   service must then not perform it twice. Developers must remember to
   pass unique IDs (idempotency keys) to such APIs to prevent duplicate
   execution.

3. Durable execution logs each RPC in order and expects re-executions to
   make the same calls in the same order. Reordering calls makes replays
   of in-flight workflows mismatch the log, which can cause undefined
   behavior. It's safer to deploy the new code as a separate version so
   that re-executions of existing workflows keep using the old version
   and only new invocations use the new code.

4. Replays assume the code is deterministic: the same inputs produce the
   same outputs. Random numbers and system clocks give different values
   on replay, so the replayed workflow may take a different path than the
   logged one. Frameworks provide their own deterministic versions of
   such functions (which you must remember to use), and some offer static
   analysis tools, such as Temporal's Workflow Check, to detect
   nondeterminism.

GRADING_RUBRIC:
- Must describe logging RPCs/state changes and replaying with logged
  results instead of repeating calls
- Must explain idempotent external APIs and unique IDs
- Must explain ordered replay, the danger of reordering, and versioned
  deployments
- Must explain determinism, and deterministic library functions or
  static checks
- Common misconception: "durable execution makes external calls
  exactly-once by itself"
```

---

## 📖 The Reveal: Durable Execution and Its Pitfalls

**Durable execution** frameworks aim to give workflows **exactly-once semantics**. They **log every RPC and state change to durable storage** (like a write-ahead log). On re-execution after a failure, completed calls are **not repeated**: the framework returns their logged results.

```
first run:   check_fraud ✔(logged)  debit_card ✔(logged)  💥 crash
replay:      check_fraud → logged result   debit_card → logged result   deposit_bank ▶ runs
```

Not without challenges:

| Pitfall | Why | Mitigation |
|---|---|---|
| **External APIs must be idempotent** | A call may be repeated if the crash happens before its result is logged | Pass **unique IDs** to third-party APIs |
| **Code changes are brittle** | Replays expect the **same calls in the same order**; reordering can cause undefined behavior | **Deploy a new version**; old workflows keep replaying old code |
| **Nondeterminism** | Random numbers or system clocks differ on replay | Use the framework's **deterministic functions**; static checks like Temporal's **Workflow Check** |

Making code deterministic is powerful but tricky to do robustly; the book returns to it in Chapter 9.

---

## 🧪 Checkpoint Quiz

### Q1: Which Engine?
```
QUESTION:
Which kind of workflow engine (ETL orchestration, graphical BPMN, or
durable execution) best fits each case, and why?
a) A nightly pipeline that loads data from 30 sources into a warehouse
b) An insurance claims process designed and adjusted by business
   analysts
c) Order fulfillment that reserves stock, charges a card and books a
   courier, and must not double charge
```
```
CORRECT_ANSWER:
a) ETL orchestration (Airflow, Dagster, Prefect): they integrate with
   data systems and orchestrate ETL tasks on schedules.
b) Graphical BPMN engines (Camunda, Orkes): non-engineers can define and
   change workflows with a graphical notation.
c) Durable execution (Temporal, Restate): it provides exactly-once
   semantics across service calls by logging and replaying, with
   idempotent external APIs.

GRADING_RUBRIC:
- a ETL, b BPMN, c durable execution
- Must justify each
```

### Q2: Spot the Bugs
```
QUESTION:
Review this workflow code meant for a durable execution framework and
name two problems:

async def run(self, order):
    order_id = str(uuid.uuid4())
    if datetime.now().hour < 12:
        await workflow.execute_activity(charge_card, order)
```
```
CORRECT_ANSWER:
1. uuid.uuid4() is random: on replay it produces a different ID, so the
   workflow isn't deterministic (and an idempotency key derived from it
   would change between attempts).
2. datetime.now() reads the system clock: on replay the hour may differ,
   so the workflow may take a different branch than the logged execution.
Both should use the framework's deterministic equivalents (or values
passed in as workflow input). Also, charge_card's external API should
receive a stable unique ID to be idempotent.

GRADING_RUBRIC:
- Must flag the random UUID and the system clock as nondeterministic
- Must explain the replay mismatch
- Bonus: mentioning a stable idempotency key
```

### Q3: Changing a Live Workflow
```
QUESTION:
10,000 payment workflows are in flight, some waiting days for a bank
confirmation. You need to add a new compliance check before the card
debit. How do you deploy this change safely, and why?
```
```
CORRECT_ANSWER:
Deploy the change as a new version of the workflow code rather than
modifying the existing one. In-flight workflows keep re-executing with
the old version, so their replays match the logged sequence of calls;
only new invocations use the new code with the compliance check.
Inserting a new call into the old code would make replays of existing
workflows diverge from their logs, causing undefined behavior.

GRADING_RUBRIC:
- Must propose versioned deployment with old workflows on old code
- Must explain the replay/log mismatch risk
```

---

## 💡 Key Takeaway

> **When a business operation spans services that no single transaction can cover, durable execution frameworks like Temporal log every call and replay workflows after failures without repeating completed steps, but external APIs must still be idempotent, workflow code must stay deterministic, and changes should ship as new versions.**

---

## 🔗 What's Next

So far, callers wait for an answer. Event-driven architectures send messages and move on, through a broker in the middle.

→ [Module 9: Event-Driven Architectures: Brokers & Actors](./09-module-event-driven.md)
