import { getScenario } from "../data/scenarios";
import type {
  Finding,
  MetricPoint,
  SimulationConfig,
  SimulationResult,
  Thresholds,
} from "../types";

export const defaultThresholds: Thresholds = {
  latencyP95: 500,
  errorRate: 1,
  memory: 85,
  connections: 85,
  queueDepth: 150,
};

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value: number, digits = 1) => Number(value.toFixed(digits));
const after = (progress: number, start: number) => Math.max(0, (progress - start) / (1 - start));

const seededNoise = (seed: number, index: number) => {
  const x = Math.sin(seed * 97.13 + index * 43.77) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

function applyScenario(point: MetricPoint, id: string, progress: number, breakpoint: number) {
  const drift = after(progress, breakpoint * 0.45);
  const failure = after(progress, breakpoint);

  switch (id) {
    case "memory-leak":
      point.memory += 68 * progress;
      point.latencyP95 += 450 * failure ** 2;
      point.latencyP99 += 900 * failure ** 2;
      point.errorRate += 5 * failure ** 3;
      point.restarts = progress > 0.9 ? 1 : 0;
      if (point.restarts) point.memory = 43;
      break;
    case "connection-leak":
      point.connections += 78 * progress;
      point.latencyP95 += 680 * failure ** 2;
      point.latencyP99 += 1300 * failure ** 2;
      point.errorRate += 9 * failure ** 2;
      break;
    case "queue-backlog":
      point.queueDepth += 520 * drift ** 2;
      point.latencyP95 += 900 * failure ** 1.4;
      point.latencyP99 += 1800 * failure ** 1.5;
      point.throughput *= 1 - 0.24 * failure;
      break;
    case "database-drift":
      point.latencyP95 += 760 * drift ** 1.7;
      point.latencyP99 += 1200 * drift ** 1.8;
      point.cpu += 44 * drift;
      point.errorRate += 3.5 * failure ** 2;
      break;
    case "cache-decay":
      point.cacheHitRate -= 54 * drift;
      point.dependencyCalls *= 1 + 1.8 * drift;
      point.latencyP95 += 420 * drift ** 1.4;
      point.cpu += 26 * drift;
      break;
    case "disk-growth":
      point.diskUsage += 75 * progress;
      point.errorRate += 7 * failure ** 3;
      point.latencyP95 += 500 * failure ** 2;
      break;
    case "token-expiry": {
      const expired = progress >= breakpoint ? 1 : 0;
      point.errorRate += expired * (12 + 8 * Math.sin(progress * 28) ** 2);
      point.latencyP95 += expired * 180;
      break;
    }
    case "scheduled-job": {
      const pulse = Math.max(0, Math.sin(progress * Math.PI * 6)) ** 12;
      point.cpu += 58 * pulse;
      point.latencyP95 += 560 * pulse;
      point.latencyP99 += 900 * pulse;
      point.errorRate += 1.8 * pulse;
      break;
    }
    case "rate-limit":
      point.errorRate += 18 * failure ** 0.35;
      point.latencyP95 += 220 * failure;
      point.dependencyCalls *= 1 + 0.5 * failure;
      break;
    case "retry-storm": {
      const incident = after(progress, breakpoint);
      point.dependencyCalls *= 1 + 4.5 * incident ** 1.4;
      point.latencyP95 += 850 * incident ** 1.6;
      point.latencyP99 += 1600 * incident ** 1.8;
      point.errorRate += 11 * incident ** 1.6;
      point.cpu += 45 * incident;
      break;
    }
    case "dependency-slowdown":
      point.latencyP95 += 620 * drift ** 1.5;
      point.latencyP99 += 1500 * drift ** 1.7;
      point.connections += 48 * drift;
      point.errorRate += 4 * failure ** 2;
      break;
    case "fragmentation":
      point.throughput *= 1 - 0.32 * drift;
      point.cpu += 24 * drift;
      point.latencyP95 += 380 * drift ** 1.3;
      point.memory += 19 * drift;
      break;
    case "data-accumulation":
      point.diskUsage += 42 * progress;
      point.latencyP95 += 680 * drift ** 1.6;
      point.latencyP99 += 1100 * drift ** 1.7;
      point.cpu += 30 * drift;
      break;
    case "worker-imbalance": {
      const hotWorker = Math.max(0, Math.sin(progress * Math.PI * 10)) ** 6 * drift;
      point.latencyP95 += 260 * drift;
      point.latencyP99 += 1450 * hotWorker;
      point.errorRate += 5 * hotWorker;
      point.queueDepth += 230 * hotWorker;
      break;
    }
    case "autoscaling-churn": {
      const wave = (Math.sin(progress * Math.PI * 8 - 1) + 1) / 2;
      const churn = wave ** 4 * Math.min(1, progress * 4);
      point.latencyP95 += 620 * churn;
      point.latencyP99 += 950 * churn;
      point.cpu += 50 * churn;
      point.errorRate += 2.4 * churn;
      break;
    }
  }
}

function createFinding(
  points: MetricPoint[],
  key: keyof MetricPoint,
  label: string,
  limit: number,
  unit: string,
): Finding | null {
  const first = points.find((point) => Number(point[key]) > limit);
  if (!first) return null;
  const peak = Math.max(...points.map((point) => Number(point[key])));
  return {
    metric: label,
    value: `${round(peak)}${unit}`,
    limit: `${limit}${unit}`,
    firstFailureHour: first.hour,
  };
}

export function simulate(
  config: SimulationConfig,
  thresholds: Thresholds = defaultThresholds,
): SimulationResult {
  const scenario = getScenario(config.scenarioId);
  const count = 121;
  const loadRatio = (config.requestsPerSecond / config.capacity) * 100;
  const points: MetricPoint[] = Array.from({ length: count }, (_, index) => {
    const progress = index / (count - 1);
    const noise = seededNoise(config.seed, index);
    const baseLatency = 95 + loadRatio * 1.25;
    const point: MetricPoint = {
      hour: round(config.durationHours * progress, 2),
      latencyP95: baseLatency + noise * 9,
      latencyP99: baseLatency * 1.45 + noise * 14,
      throughput: config.requestsPerSecond * (1 + noise * 0.015),
      errorRate: Math.max(0.02, 0.08 + noise * 0.025),
      memory: 31 + loadRatio * 0.18 + noise * 1.2,
      cpu: 18 + loadRatio * 0.58 + noise * 2,
      connections: 12 + loadRatio * 0.36 + noise * 1.4,
      queueDepth: Math.max(0, loadRatio - 72) * 0.65 + Math.max(0, noise * 2),
      cacheHitRate: 94 + noise * 0.8,
      diskUsage: 18 + progress * 3 + noise * 0.5,
      dependencyCalls: config.requestsPerSecond * 0.72 * (1 + noise * 0.02),
      restarts: 0,
    };

    applyScenario(point, scenario.id, progress, scenario.breakpoint);

    return {
      ...point,
      latencyP95: round(Math.max(0, point.latencyP95)),
      latencyP99: round(Math.max(0, point.latencyP99)),
      throughput: round(Math.max(0, point.throughput)),
      errorRate: round(Math.max(0, point.errorRate), 2),
      memory: round(clamp(point.memory)),
      cpu: round(clamp(point.cpu)),
      connections: round(clamp(point.connections)),
      queueDepth: round(Math.max(0, point.queueDepth)),
      cacheHitRate: round(clamp(point.cacheHitRate)),
      diskUsage: round(clamp(point.diskUsage)),
      dependencyCalls: round(Math.max(0, point.dependencyCalls)),
    };
  });

  const findings = [
    createFinding(points, "latencyP95", "p95 latency", thresholds.latencyP95, " ms"),
    createFinding(points, "errorRate", "Error rate", thresholds.errorRate, "%"),
    createFinding(points, "memory", "Memory", thresholds.memory, "%"),
    createFinding(points, "connections", "Connections", thresholds.connections, "%"),
    createFinding(points, "queueDepth", "Queue depth", thresholds.queueDepth, ""),
  ].filter((finding): finding is Finding => Boolean(finding));

  const firstFailureHour = findings.length
    ? Math.min(...findings.map((finding) => finding.firstFailureHour))
    : null;
  const healthScore = Math.max(0, 100 - findings.length * 17 - (points.at(-1)?.restarts ?? 0) * 20);

  return { points, findings, passed: findings.length === 0, healthScore, firstFailureHour };
}
