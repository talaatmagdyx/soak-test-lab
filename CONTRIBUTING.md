# Contributing

Thanks for helping improve Soak Test Lab.

## Local setup

Use Node.js 20.19+ or 22.12+; Node 22.12 is recorded in `.nvmrc`.

```bash
npm ci
npm run dev
```

## Before submitting a change

```bash
npm test
npm run build
```

Keep new scenarios deterministic and describe the failure signal, root cause, short-test result, long-test result, and recommended fixes in `src/data/scenarios.ts`.

## Safety

Do not add features that generate traffic against arbitrary or production targets by default. Real performance tests must only run against systems the operator owns or has explicit permission to test.
