# The Bug That Waited Until Midnight

## What I learned while studying system design

While I was studying system design, I came across someone speaking about **soak testing**. I already knew about load testing and stress testing, but soak testing was new to me.

I became curious, so I started reading and doing some research. The more I learned, the more I understood that a system can pass every short test and still fail after running for several hours.

In this article, I will try to explain what I learned about soak testing using a simple fictional scenario. It is not a real incident, but it represents a problem that many development teams may face.

Imagine we have two software engineers:

- **Ahmed**, a senior software engineer.
- **Mohamed**, a mid-level/junior software engineer who is learning about system design and performance testing.

The scenario is told from Mohamed’s point of view. Ahmed helps him understand why a short performance test can pass even though the system fails several hours later.

## Now, imagine this scenario

At 2:13 in the morning, my phone started vibrating on the table.

I ignored it the first time. Then it buzzed again. And again.

When I finally looked, I saw six messages from our team channel.

> **API memory above 90%.**
>
> **Response time is increasing.**
>
> **Two application instances restarted.**

My stomach dropped.

That afternoon, we had released a new order-history feature. I had written part of it. Before the release, I tested the endpoint myself. Our QA engineer tested it. We even ran a performance test with hundreds of users.

Everything passed.

At least, it passed for ten minutes.

I opened my laptop and joined the incident call. Ahmed, our senior engineer, was already sharing his screen. The memory graph looked like a hill that never stopped climbing.

“Did traffic increase?” I asked.

“No,” he said. “Traffic is completely normal.”

That answer confused me more than a traffic spike would have.

If the number of users had not changed, why was the application slowly falling apart?

Ahmed opened the result from our pre-release performance test.

“How long did we run this?” he asked.

“Ten minutes,” I said.

He nodded. “Then we proved the service could survive ten minutes.”

That was the night I learned why passing a short test is not the same as staying healthy.

![A short test looks healthy while a slow memory leak eventually crosses the limit during a long soak test.](assets/short-vs-long-test.png)

## The test that passed too early

Our short test had looked good. Response time stayed below 300 milliseconds. The error rate was almost zero. CPU usage was normal.

Memory moved from 35% to 37%, but nobody worried about two percent. Applications allocate memory while they work. Garbage collection usually releases it later.

The problem was that our application did not release all of it.

The new feature registered an event listener whenever a user requested their order history. The listener kept a reference to a small request object. It was a tiny mistake, and one request did not matter. A thousand requests barely mattered.

But the service handled requests all evening.

Every request left a little piece behind. Memory moved from 35% to 45%, then to 60%, then to 80%. Garbage collection ran more often but could not remove the objects because the listener still referenced them.

Eventually, the application spent more time managing memory than serving users. Responses became slower. Health checks timed out. Instances restarted.

Our short test had not failed. It had ended before the failure became visible.

The next morning, Ahmed wrote one question on the whiteboard:

> **What changes when normal traffic keeps going?**

“That,” he said, “is the question a soak test answers.”

## What Ahmed meant by a soak test

A soak test, sometimes called an endurance test, runs a system under a normal, steady workload for a long time.

The goal is not to attack the application with impossible traffic. The goal is to let ordinary work continue long enough for slow problems to appear.

For our API, normal traffic was about 25 requests per second. A useful soak test could keep sending roughly that amount for 8, 24, or even 72 hours while we watched the system.

If it was healthy, memory and other resources would move inside a stable range. They would not keep drifting toward a limit.

“Imagine a sink with a partly blocked drain,” Ahmed told me. “Pour in one glass and it looks fine. Keep the tap running and eventually you understand the real problem.”

That comparison stayed with me.

## I thought all performance tests were the same

Until that incident, I used the words *load test*, *stress test*, and *performance test* as if they meant the same thing.

Ahmed drew four small charts. They all created traffic, but the shape and purpose of the traffic were different.

![Four charts comparing the traffic shapes and questions used by load, stress, spike, and soak tests.](assets/performance-test-types.png)

“The easiest way to remember them,” he said, “is to remember the question each one asks.”

### Load test: Can it handle normal traffic?

A load test applies the amount of traffic we expect in real use.

If the business expects 500 users during a busy hour, we test with roughly 500 users and measure response time, throughput, and errors.

The traffic usually stays at the expected level for a relatively short period.

**The key word is expected.**

Our ten-minute test was a load test. It proved the new endpoint could handle the expected number of requests at that moment. That was useful information. It simply was not the whole story.

### Stress test: Where does it break?

A stress test keeps increasing traffic beyond the expected level.

Maybe the system works with 500 users, slows down at 900, and begins failing at 1,200. That breaking point helps the team understand capacity.

A good stress test also checks recovery. When traffic returns to normal, does the application recover, or does it stay broken?

**The key word is limit.**

### Spike test: What happens when traffic jumps?

A spike test changes traffic very quickly.

Ahmed gave me the example of concert tickets going on sale. The site may move from 100 users to 5,000 users in less than a minute.

The test checks whether autoscaling starts quickly enough, queues absorb the burst, and the service remains usable.

**The key word is sudden.**

### Soak test: Can it keep going?

A soak test normally stays below the breaking point. The unusual part is not the traffic level. It is the duration.

It checks whether the system remains stable while normal traffic continues for hours or days.

**The key word is time.**

Ahmed summarized the difference in four lines:

| Test | Traffic | Question |
|---|---|---|
| **Load** | Expected traffic | Can it handle the normal workload now? |
| **Stress** | Increasing traffic | Where is the breaking point? |
| **Spike** | A sudden traffic jump | Can it survive a rapid change? |
| **Soak** | Expected traffic for a long time | Can it remain healthy? |

One test does not replace another. Our API passed its load test and failed its soak test. Another system might stay healthy for 24 hours but fail during a sudden spike.

The right test depends on the risk we want to investigate.

## Recreating the midnight failure

We fixed the immediate production problem by restarting the affected instances and disabling the new event listener. But Ahmed did not want to stop there.

“If we cannot reproduce it,” he said, “we cannot prove we fixed it.”

We created a small test environment with production-like data. Then we planned a soak test.

![A five-step workflow for planning, running, checking, and repeating a soak test.](assets/soak-test-workflow.png)

### Step 1: We chose realistic traffic

We did not call the easiest endpoint thousands of times. Real users opened their order history, searched, signed in, refreshed tokens, and sometimes requested records that did not exist.

We copied that mixture as closely as we could.

Ahmed explained that unrealistic traffic can give a very realistic-looking graph and still teach us nothing useful.

### Step 2: We chose a meaningful duration

At first, I suggested one hour.

“Why one hour?” Ahmed asked.

I did not have a good answer. It was just a round number.

We looked at the system instead. Authentication tokens expired after one hour. Cache entries lived for two hours. Log rotation happened every six hours. A cleanup job ran overnight.

We chose 24 hours because it crossed all of those boundaries and gave the memory leak enough time to become obvious.

That taught me that there is no magic soak-test duration. The test should be long enough to cross the time boundaries that matter to the application.

### Step 3: We watched trends, not just final numbers

I built a dashboard with the signals we cared about:

- p95 and p99 response time
- Error rate
- Throughput
- Memory and garbage-collection activity
- CPU usage
- Open database connections
- Queue depth and queue age
- Cache hit rate
- Disk usage
- Application restarts

The memory number itself was important, but its direction was even more important.

Memory at 70% could be safe if it regularly returned to 40%. Memory at 55% could be dangerous if it increased by two percent every hour and never came back down.

### Step 4: We agreed on failure rules before starting

Ahmed did not want us to look at the result afterward and invent a definition of success.

We wrote clear rules:

- Error rate must stay below 1%.
- p95 response time must stay below 500 milliseconds.
- Memory must not show continuous growth.
- Database-pool use must stay below 85%.
- Queues must return to normal after temporary increases.
- The application must not restart unexpectedly.

These thresholds made the final decision much less emotional. The test either stayed inside the agreed limits or it did not.

### Step 5: We fixed the problem and repeated the same test

The first long run reproduced the production pattern. Memory slowly climbed, garbage collection became more frequent, and response time increased later.

We found the retained listener, removed it when the request finished, and added a test for the error path that had skipped cleanup.

Then we ran the same 24-hour scenario again.

This time, memory moved up and down inside a stable band. It did not climb forever. Response time stayed stable, and no instance restarted.

That second run mattered more than saying, “The code looks fixed.” It gave us evidence.

## Other bugs that also wait

Our incident involved memory, but Ahmed showed me several failures that behave the same way.

A **connection leak** may lose only one database connection on a rare error. A short test passes while the pool still has spare connections. Hours later, every request waits for a connection.

A **queue backlog** can grow when workers process 99 jobs per second while 100 jobs arrive. One extra job per second looks harmless. After ten hours, 36,000 jobs are waiting.

A **disk problem** can begin with verbose debug logs. The application works normally until logs fill the volume and writes start failing.

A **token-expiration bug** stays invisible during a 20-minute test when tokens live for one hour. The first failure appears only after the clock crosses that boundary.

A **scheduled job** can make the API slow every night by competing for CPU and database I/O. A daytime test may never see it.

A **third-party quota** can survive a quick test and run out after thousands of requests. Retrying those requests may create an even larger retry storm.

In every example, normal traffic continues while some resource, state, or time limit changes underneath it.

## The mistakes I nearly made

During our first soak-test plan, I made several beginner mistakes.

I wanted to test with an empty database because it was easier to reset. But queries against 100 records do not behave like queries against 10 million records.

I wanted to watch average response time. Ahmed reminded me that an average can hide the slowest users, so we added p95 and p99 latency.

I wanted to call one endpoint repeatedly. Real systems have reads, writes, failures, retries, uploads, and background jobs. We needed a realistic mixture.

I also assumed that a longer test was always better. It is not. A 72-hour test wastes time and money if the important failure happens after two hours and we already understand it.

The test needs a reason, realistic data, useful metrics, and a duration connected to an actual risk.

Most importantly, performance tests must run only against systems we own or have explicit permission to test. Sending large or sustained traffic to someone else’s service can cause real damage and can look like an attack.

## What the soak test gave our team

Before the incident, I thought the advantage of performance testing was simply proving that an application was fast.

The soak test gave us something different: confidence that the application was stable.

It helped us:

- Find a cumulative bug before the next release.
- Prove that cleanup worked after the fix.
- Check token expiry, cache cycles, log rotation, and scheduled jobs.
- Improve our dashboards and alerts.
- Understand how resource use changed over time.
- Reduce the chance of another midnight restart.

The test was not free. It needed an environment, realistic data, monitoring, and a full day to run. That is why we did not add a 24-hour test to every pull request.

We kept fast tests in the normal development pipeline and scheduled soak tests for releases that changed memory ownership, caching, sessions, connection pools, infrastructure, or background processing.

## Trying the lesson without waiting 24 hours

The Soak Test Lab in this project compresses the same ideas into a few seconds. It does not send traffic to a real service.

I would try it in this order:

1. Run **Healthy baseline** and notice how boring the graph looks. Boring is good.
2. Run **Memory leak** for 24 virtual hours.
3. Compare the slow curve with the healthy result.
4. Run **Token expiration** and notice that the failure appears at a time boundary.
5. Explore queues, caches, dependencies, disks, and autoscaling examples.

The values are simulated, but the patterns teach us what to look for when we later use a real load tool and a real monitoring dashboard.

## What I remember now

A few weeks after our incident, another developer asked me to review a performance-test result.

“It passed,” he said.

I looked at the report. The test had run for fifteen minutes.

This time, I knew the first question to ask.

“What are we trying to prove?”

If we want to know whether the system handles normal traffic, we run a load test. If we want its breaking point, we run a stress test. If sudden traffic is the risk, we run a spike test.

And if we need to know whether the system will still be healthy tomorrow morning, we let normal traffic continue and run a soak test.

Our original test had not lied to us. We had simply asked it a ten-minute question.

The bug waited until midnight to give us the longer answer.
