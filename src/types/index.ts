export type MetricKey =
  | "latencyP95"
  | "latencyP99"
  | "throughput"
  | "errorRate"
  | "memory"
  | "cpu"
  | "connections"
  | "queueDepth"
  | "cacheHitRate"
  | "diskUsage"
  | "dependencyCalls";

export interface MetricPoint {
  hour: number;
  latencyP95: number;
  latencyP99: number;
  throughput: number;
  errorRate: number;
  memory: number;
  cpu: number;
  connections: number;
  queueDepth: number;
  cacheHitRate: number;
  diskUsage: number;
  dependencyCalls: number;
  restarts: number;
}

export interface Scenario {
  id: string;
  name: string;
  eyebrow: string;
  summary: string;
  category: "Resource" | "Data" | "Dependency" | "Time" | "Scaling";
  severity: "Low" | "Medium" | "High" | "Critical";
  breakpoint: number;
  primaryMetric: MetricKey;
  signal: string;
  rootCause: string;
  shortTestResult: string;
  longTestResult: string;
  fixes: string[];
  k6Hint: string;
}

export interface SimulationConfig {
  scenarioId: string;
  durationHours: number;
  users: number;
  requestsPerSecond: number;
  capacity: number;
  seed: number;
}

export interface Thresholds {
  latencyP95: number;
  errorRate: number;
  memory: number;
  connections: number;
  queueDepth: number;
}

export interface Finding {
  metric: string;
  value: string;
  limit: string;
  firstFailureHour: number;
}

export interface SimulationResult {
  points: MetricPoint[];
  findings: Finding[];
  passed: boolean;
  healthScore: number;
  firstFailureHour: number | null;
}
