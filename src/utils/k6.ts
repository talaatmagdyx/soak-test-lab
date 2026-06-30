import type { Scenario, SimulationConfig } from "../types";

export function generateK6Script(config: SimulationConfig, scenario: Scenario) {
  const duration = config.durationHours < 1 ? `${Math.round(config.durationHours * 60)}m` : `${config.durationHours}h`;

  return `import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    soak: {
      executor: 'constant-arrival-rate',
      rate: ${config.requestsPerSecond},
      timeUnit: '1s',
      duration: '${duration}',
      preAllocatedVUs: ${config.users},
      maxVUs: ${Math.ceil(config.users * 1.5)},
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function () {
  const response = http.get(__ENV.TARGET_URL || 'http://localhost:3000/health');
  check(response, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}

// Scenario: ${scenario.name}
// Observe: ${scenario.signal}
// Tip: ${scenario.k6Hint}
`;
}
