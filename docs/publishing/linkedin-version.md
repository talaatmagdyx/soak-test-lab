# The Bug That Waited Until Midnight

Some production bugs do not appear when traffic is high.

They appear when normal traffic keeps going for too long.

While studying performance testing, I learned about a type of test I had mostly ignored before: **soak testing**.

The story below is fictional, but the failure pattern is very real. It follows two engineers: Ahmed, a senior software engineer, and Mohamed, an engineer still building his understanding of system design and performance testing.

That afternoon, the team had released a new order-history feature. Mohamed helped build it. The QA team tested it, and the team ran a performance test with hundreds of simulated users. Latency was good. Errors were almost zero. Memory increased by only 2%.

The test ended after ten minutes.

Several hours later, the team channel started filling with alerts:

🔴 API memory above 90%

🔴 Response time increasing

🔴 Application instances restarting

Traffic was still normal.

Ahmed opened the test report and asked Mohamed:

“How long did we run this?”

“Ten minutes.”

Ahmed replied:

> “Then we proved the service could survive ten minutes.”

The new feature had a small memory leak. One request did not matter. A thousand requests barely mattered. But every request left a tiny object in memory.

Over several hours, memory climbed. Garbage collection ran more often. Response time increased. Finally, the instances restarted.

The short test had not failed.

**It had ended before the failure became visible.**

That is why soak testing matters.

Ahmed and Mohamed reproduced the problem in a safe test environment. They kept normal traffic running, watched memory over time, fixed the retained reference, and repeated the same scenario.

On the second run, memory moved up and down inside a stable range instead of climbing forever. No instances restarted.

That repeat run gave them something a code review could not: evidence that the slow failure was gone.

## What is a soak test?

A soak test runs a system under a steady, realistic workload, often close to expected production traffic, for a long period.

It asks:

> What changes when normal traffic keeps going?

Think about a sink with a partly blocked drain. Pour in one glass of water and everything looks fine. Keep the tap running and eventually the real problem appears.

That pattern applies to memory leaks, connection leaks, growing queues, expired tokens, scheduled jobs, and disk usage.

## Different performance test types ask different questions

- **Load test:** Can the system handle expected traffic now?
- **Stress test:** Where is the breaking point?
- **Spike test:** Can it survive a sudden traffic jump?
- **Soak test:** Can it remain healthy for hours or days?

The easiest way to remember them:

**Load = expected**

**Stress = limit**

**Spike = sudden**

**Soak = time**

A system can pass a load test and fail a soak test. One test does not replace another because each one investigates a different risk.

Memory is only one example. Other bugs also need time:

- A connection leak slowly empties a database pool.
- A queue receives work slightly faster than workers process it.
- Logs or temporary files gradually fill a disk.
- Authentication works until a token expires.
- A scheduled job competes with normal user traffic.

These systems can look healthy at the beginning. The dangerous part is the trend.

## What should we watch during a soak test?

Do not watch only the final values. Watch the direction of the trend.

Memory at 70% may be safe if it regularly returns to 40%. Memory at 55% may be dangerous if it grows by 2% every hour.

Useful signals include:

- p95 and p99 latency
- Error rate and throughput
- Memory and CPU
- Database connections
- Queue depth and age
- Cache hit rate
- Disk usage
- Unexpected restarts

There is also no magic duration.

Run long enough to cross the boundaries that matter to your system: token expiry, cache TTL, log rotation, cleanup jobs, backups, or third-party quota windows.

## When should you run a soak test?

Soak tests are not meant to run after every deployment.

Use fast checks in the normal pipeline. Use soak tests when time is part of the risk: before major releases, after incidents, on critical flows, or after changes to caching, sessions, connection pools, queues, background jobs, logging, retries, or long-running user sessions.

## A quick checklist

Before running a soak test, define:

✅ Normal traffic

✅ Realistic user journeys and data

✅ A duration connected to actual risk

✅ Metrics that prove stability

✅ Clear pass/fail thresholds

✅ How you will repeat the test after the fix

Before trusting a performance result, ask:

> What question did this test actually answer?

The original test had not lied.

The team had simply asked it a ten-minute question.

The bug waited until midnight to give us the longer answer.

---

**Author’s note:** This article is based on my own understanding while studying performance testing. The scenario is fictional, but the failure patterns are common in real production systems.

**Further reading:**

- [Grafana Labs: Soak testing — a beginner’s guide](https://grafana.com/blog/soak-testing/)
- [BlazeMeter: A guide to soak testing and spike testing](https://www.blazemeter.com/blog/soak-testing-and-spike-testing)

---

#SoftwareEngineering #SystemDesign #PerformanceTesting #SRE
