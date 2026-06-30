# Soak Test Lab

An interactive introduction to soak testing and the slow failures that short performance tests can miss. The lab safely simulates 16 long-running failure patterns without sending traffic to a real target.

**Live demo:** [talaatmagdyx.github.io/soak-test-lab](https://talaatmagdyx.github.io/soak-test-lab/)

![Load, stress, spike, and soak tests ask different questions.](docs/publishing/images/performance-test-types.png)

## Read and publish

The final article is available in two formats:

- [Medium version](docs/publishing/medium-version.md) — the complete story, technical explanation, workflow, checklist, and further reading.
- [LinkedIn version](docs/publishing/linkedin-version.md) — a shorter feed-friendly version with a faster hook and focused lesson.

When publishing on LinkedIn, remove Markdown formatting as needed and manually attach the [performance-test comparison chart](docs/publishing/images/performance-test-types.png).

The longer working article is also available as a [junior-friendly learning guide](docs/soak-testing-for-juniors.md).

## What the lab demonstrates

- A healthy long-running baseline
- Memory and connection leaks
- Queue, database, cache, disk, and data growth
- Token expiry and scheduled workload boundaries
- Rate limits, dependency slowdown, and retry storms
- Resource fragmentation, worker imbalance, and autoscaling churn
- Differences between load, stress, spike, and soak testing
- Threshold-based findings and a safe k6 starter script

## Run locally

Use Node.js 20.19+ or 22.12+; an active LTS release is recommended.

```bash
npm ci
npm run dev
```

Open the local address printed by Vite.

## Verify

```bash
npm test
npm run build
```

## Safety

The interactive experiments are deterministic simulations and generate no network traffic. Generated k6 examples must only be run against systems you own or have explicit permission to test.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, verification, and scenario guidelines.

## License

Released under the [MIT License](LICENSE).
