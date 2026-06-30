# The Bug That Waited Until Midnight

## What soak testing taught me about systems that fail slowly

Some production bugs do not appear when traffic is high.

They appear when normal traffic keeps going for too long.

While studying performance testing, I came across a type of test I had mostly ignored before: **soak testing**. I already understood the basic ideas behind load and stress testing, but soak testing changed how I looked at performance results.

A system can pass a short performance test and still fail several hours later.

The story below is fictional, but the failure pattern is very real. It follows two engineers: Ahmed, a senior software engineer, and Mohamed, an engineer still building his understanding of system design and performance testing.

## The test passed. The system still failed.

At 2:13 in the morning, Mohamed’s phone began vibrating.

The team channel was full of alerts:

> **API memory above 90%.**
>
> **Response time is increasing.**
>
> **Two application instances restarted.**

That afternoon, the team had released a new order-history feature. Mohamed helped build it. The QA team tested it, and the team ran a performance test with hundreds of users.

Everything passed.

At least, it passed for ten minutes.

Mohamed joined the incident call. Ahmed was already sharing a dashboard. The memory graph looked like a hill that never stopped climbing.

“Did traffic increase?” Mohamed asked.

“No,” Ahmed said. “Traffic is completely normal.”

Ahmed opened the pre-release test report.

“How long did we run this?”

“Ten minutes.”

Ahmed nodded. “Then we proved the service could survive ten minutes.”

That was the real problem. The test had answered a short question about a system with a slow failure.

![A short test looks healthy while a slow memory leak eventually crosses the limit during a long soak test.](images/short-vs-long-test.png)

## The bug had been growing one request at a time

The new feature registered an event listener whenever a user requested order history. The listener kept a reference to a small request object after the request finished.

One object did not matter. A thousand objects barely mattered.

But the service kept handling requests all evening. Every request left a small piece behind. Memory moved from 35% to 45%, then 60%, then 80%.

Garbage collection ran more often, but it could not remove the retained objects. Eventually, the application spent more time managing memory than serving users. Response times increased, health checks timed out, and instances restarted.

The short test had not failed. It had ended before the failure became visible.

The next morning, Ahmed wrote one question on the whiteboard:

> **What changes when normal traffic keeps going?**

That is the question a soak test answers.

## What is a soak test?

A soak test, also called an endurance test, runs a system under a steady, realistic workload, often close to expected production traffic, for a long period.

The goal is not to overwhelm the system as quickly as possible. The goal is to see whether it remains healthy while ordinary work continues for hours or days.

Imagine a sink with a partly blocked drain. Pour in one glass of water and everything looks fine. Keep the tap running and eventually the real problem becomes obvious.

The same idea applies to memory leaks, connection leaks, queue backlogs, growing logs, expired tokens, and many other slow failures.

## Different performance test types ask different questions

Performance tests all create traffic, but their traffic patterns and goals are different.

![Four charts comparing the traffic shapes and questions used by load, stress, spike, and soak tests.](images/performance-test-types.png)

| Test | Traffic pattern | Main question |
|---|---|---|
| **Load** | Expected traffic | Can the system handle the normal workload now? |
| **Stress** | Increasing traffic | Where is the breaking point? |
| **Spike** | A sudden traffic jump | Can the system survive a rapid change? |
| **Soak** | Expected traffic for a long time | Can the system remain healthy? |

A **load test** checks expected capacity. If the business expects 500 users during a busy period, we test with roughly that number and measure latency, throughput, and errors.

A **stress test** pushes beyond expected capacity until the system slows down or fails. It helps us find the breaking point and observe recovery.

A **spike test** changes traffic suddenly. It helps us understand whether autoscaling, queues, and rate limits can react to a rapid jump.

A **soak test** keeps a steady, realistic workload running for a long time. It gives cumulative and time-triggered problems a chance to appear.

The easiest way to remember them is through four words:

- Load: **expected**
- Stress: **limit**
- Spike: **sudden**
- Soak: **time**

One test does not replace another. A system may pass a load test and fail a soak test. It may remain stable for 24 hours and still fail during a sudden spike. The right test depends on the risk we want to investigate.

## Reproducing the failure properly

Restarting the application solved the immediate incident, but it did not prove the bug was fixed.

“If we cannot reproduce it,” Ahmed told Mohamed, “we cannot prove we fixed it.”

They planned a soak test in five steps.

![A five-step workflow for planning, running, checking, and repeating a soak test.](images/soak-test-workflow.png)

### 1. Choose realistic traffic

Real users do more than call one easy endpoint. They sign in, search, read, write, refresh tokens, and sometimes follow error paths.

The test should use a realistic mixture of operations and data. A beautiful graph produced by unrealistic traffic can still teach us nothing useful.

### 2. Choose a meaningful duration

There is no magic soak-test duration.

The test should cross the time boundaries that matter to the system:

- Authentication token expiry
- Cache TTLs
- Log rotation
- Cleanup and backup jobs
- Third-party quota windows
- The time needed for a slow resource leak to become visible

For this scenario, 24 hours covered token expiry, cache cycles, log rotation, an overnight job, and enough requests to expose the memory leak.

### 3. Watch trends, not just final values

The team monitored:

- p95 and p99 response time
- Error rate and throughput
- Memory and garbage-collection activity
- CPU usage
- Database connections
- Queue depth and age
- Cache hit rate
- Disk usage
- Application restarts

The memory number itself was important, but its direction was even more important.

Memory at 70% may be safe if it regularly returns to 40%. Memory at 55% may be dangerous if it grows by 2% every hour and never comes down.

### 4. Define failure before the run

The team agreed on simple rules:

- Error rate stays below 1%.
- p95 latency stays below 500 milliseconds.
- Memory does not grow continuously.
- Database-pool usage stays below 85%.
- Queues recover after temporary increases.
- No application instance restarts unexpectedly.

This removed guesswork from the final result.

### 5. Fix the cause and repeat the same test

The first run reproduced the failure. The team removed the retained listener and added coverage for the error path that skipped cleanup.

Then they repeated the same 24-hour scenario.

This time, memory moved inside a stable band, latency stayed consistent, and no instances restarted. That result was stronger than saying, “The code looks fixed.” It was evidence.

## Other bugs that wait

The same long-duration pattern appears in many forms:

- A **connection leak** slowly consumes a database or HTTP pool.
- A **queue backlog** grows because work arrives slightly faster than workers process it.
- **Logs or temporary files** gradually fill the disk.
- A **token-refresh bug** stays hidden until credentials expire.
- A **scheduled job** competes with user traffic only at a certain hour.
- A **third-party quota** works during a quick test and runs out later.

In each case, normal traffic continues while some resource, state, or time boundary changes underneath it.

## When should you run a soak test?

Soak tests are not meant to run after every deployment.

They are useful, but they are also expensive because they need time, a stable environment, realistic data, and monitoring. For most teams, fast checks such as unit tests, integration tests, smoke tests, and short performance sanity checks are better suited for the regular deployment pipeline.

A soak test is most valuable when time is part of the risk.

Run one before a major release, after a production incident, on a scheduled basis for critical flows, or when a change affects areas that can fail slowly: caching, sessions, token refresh, connection pools, queues, background jobs, logging, autoscaling, retry logic, or long-running user sessions.

The goal is not to test everything for 24 hours after every change. The goal is to use soak testing when a slow failure would be realistic and expensive.

## A practical checklist

Before starting a soak test, define:

- [ ] What “normal traffic” means for this system
- [ ] Which user journeys the test must include
- [ ] How long the test should run, and why
- [ ] Which boundaries it must cross: token expiry, cache TTL, cron jobs, and log rotation
- [ ] Which metrics demonstrate stability
- [ ] What counts as failure
- [ ] Whether the environment and data are realistic
- [ ] How the result will be compared before and after the fix

The test needs a reason, realistic data, useful metrics, and a duration connected to an actual risk.

## The question behind the test

Before trusting a performance result, Mohamed now asks one question first:

> **What question did this test actually answer?**

If we want to know whether the system handles normal traffic, we run a load test. If we want the breaking point, we run a stress test. If sudden traffic is the risk, we run a spike test.

And if we need to know whether the system will still be healthy tomorrow morning, we let normal traffic continue and run a soak test.

The original test had not lied. The team had simply asked it a ten-minute question.

The bug waited until midnight to give them the longer answer.

---

*Try the [live Soak Test Lab](https://talaatmagdyx.github.io/soak-test-lab/) or explore the [source code on GitHub](https://github.com/talaatmagdyx/soak-test-lab). The demo safely compresses long-running failure patterns into a few seconds without generating real network traffic.*

## Author’s note

This article is based on my own understanding while studying performance testing. The scenario is fictional, but the failure patterns are common in real production systems.

## Further reading

- [Soak testing: A beginner’s guide — Grafana Labs](https://grafana.com/blog/soak-testing/)
- [Automated performance testing — Grafana k6 documentation](https://grafana.com/docs/k6/latest/testing-guides/automated-performance-testing/)
- [A guide to soak testing and spike testing — BlazeMeter](https://www.blazemeter.com/blog/soak-testing-and-spike-testing)
