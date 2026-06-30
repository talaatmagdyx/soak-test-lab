import { useEffect, useMemo, useRef, useState } from "react";
import { MetricChart } from "./components/MetricChart";
import { getScenario, scenarios } from "./data/scenarios";
import { simulate } from "./engine/simulator";
import type { MetricKey, SimulationConfig } from "./types";
import { generateK6Script } from "./utils/k6";

const metricInfo: Record<MetricKey, { label: string; unit: string; color: string; threshold?: number }> = {
  latencyP95: { label: "p95 latency", unit: " ms", color: "#2563eb", threshold: 500 },
  latencyP99: { label: "p99 latency", unit: " ms", color: "#7c3aed" },
  throughput: { label: "Throughput", unit: " rps", color: "#059669" },
  errorRate: { label: "Error rate", unit: "%", color: "#dc2626", threshold: 1 },
  memory: { label: "Memory", unit: "%", color: "#7c3aed", threshold: 85 },
  cpu: { label: "CPU", unit: "%", color: "#2563eb" },
  connections: { label: "Connections", unit: "%", color: "#ea580c", threshold: 85 },
  queueDepth: { label: "Queue depth", unit: "", color: "#db2777", threshold: 150 },
  cacheHitRate: { label: "Cache hit rate", unit: "%", color: "#059669" },
  diskUsage: { label: "Disk usage", unit: "%", color: "#ea580c" },
  dependencyCalls: { label: "Dependency calls", unit: "/s", color: "#2563eb" },
};

const trafficOptions = [
  { label: "Low", rps: 10 },
  { label: "Normal", rps: 25 },
  { label: "High", rps: 50 },
];

const initialConfig: SimulationConfig = {
  scenarioId: "memory-leak",
  durationHours: 24,
  users: 100,
  requestsPerSecond: 25,
  capacity: 40,
  seed: 42,
};

function App() {
  const [config, setConfig] = useState(initialConfig);
  const [visiblePoints, setVisiblePoints] = useState(1);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  const scenario = getScenario(config.scenarioId);
  const result = useMemo(() => simulate(config), [config]);
  const points = result.points.slice(0, visiblePoints);
  const latest = points.at(-1) ?? result.points[0];
  const chart = metricInfo[scenario.primaryMetric];
  const progress = Math.round((visiblePoints / result.points.length) * 100);
  const script = generateK6Script(config, scenario);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  useEffect(() => {
    if (timer.current) window.clearInterval(timer.current);
    setVisiblePoints(1);
    setRunning(false);
    setCompleted(false);
  }, [config.scenarioId, config.durationHours, config.requestsPerSecond]);

  const runSimulation = () => {
    if (timer.current) window.clearInterval(timer.current);
    setVisiblePoints(1);
    setCompleted(false);
    setRunning(true);
    let cursor = 1;
    timer.current = window.setInterval(() => {
      cursor += 1;
      setVisiblePoints(cursor);
      if (cursor >= result.points.length) {
        if (timer.current) window.clearInterval(timer.current);
        setRunning(false);
        setCompleted(true);
      }
    }, 32);
  };

  const chooseScenario = (scenarioId: string) => {
    setConfig((current) => ({ ...current, scenarioId }));
    window.scrollTo({ top: 320, behavior: "smooth" });
  };

  const copyScript = async () => {
    await navigator.clipboard.writeText(script);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="app">
      <header className="topbar">
        <a className="logo" href="#top"><span>◷</span> Soak Test Lab</a>
        <span className="safe-badge">Safe simulation · no real traffic</span>
      </header>

      <main id="top" className="page">
        <section className="intro">
          <span className="eyebrow">Learn by trying it</span>
          <h1>See why a system can pass a short test and still fail tomorrow.</h1>
          <p>A soak test runs normal traffic for a long time. It finds slow problems such as memory leaks, full connection pools, growing queues, and expired tokens.</p>
        </section>

        <section className="quick-guide" aria-label="Soak testing summary">
          <article><span className="guide-icon blue">?</span><div><h2>Why use it?</h2><p>Short tests miss problems that build up slowly.</p></div></article>
          <article><span className="guide-icon green">✓</span><div><h2>When to use it?</h2><p>Before releases and after resource or infrastructure changes.</p></div></article>
          <article><span className="guide-icon purple">↗</span><div><h2>Main advantage</h2><p>Find production-like failures before your users do.</p></div></article>
        </section>

        <section className="lab-card">
          <div className="lab-heading">
            <div><span className="step-label">Interactive example</span><h2>Run a simple soak test</h2></div>
            <span className={`test-status ${running ? "running" : completed ? (result.passed ? "passed" : "failed") : ""}`}>
              <i /> {running ? "Running" : completed ? (result.passed ? "Passed" : "Problem found") : "Ready"}
            </span>
          </div>

          <div className="setup-grid">
            <label className="field">
              <span><b>1</b> Choose a problem</span>
              <select value={config.scenarioId} onChange={(event) => setConfig({ ...config, scenarioId: event.target.value })}>
                {scenarios.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>

            <div className="field">
              <span><b>2</b> Choose duration</span>
              <div className="choice-row">
                {[1, 8, 24, 72].map((hours) => (
                  <button key={hours} className={config.durationHours === hours ? "selected" : ""} onClick={() => setConfig({ ...config, durationHours: hours })}>{hours}h</button>
                ))}
              </div>
            </div>

            <div className="field">
              <span><b>3</b> Choose traffic</span>
              <div className="choice-row">
                {trafficOptions.map((option) => (
                  <button key={option.label} className={config.requestsPerSecond === option.rps ? "selected" : ""} onClick={() => setConfig({ ...config, requestsPerSecond: option.rps })}>{option.label}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="scenario-explanation">
            <span className="scenario-symbol">{scenario.id === "healthy" ? "✓" : "!"}</span>
            <div><strong>{scenario.name}</strong><p>{scenario.summary}</p></div>
          </div>

          <button className="run-button" onClick={runSimulation} disabled={running}>
            {running ? `Running… ${progress}%` : completed ? "Run again" : "Run simulation"}
          </button>

          <div className="results-area" aria-live="polite">
            <div className="metrics">
              <Metric label="Virtual time" value={`${latest.hour.toFixed(1)}h`} />
              <Metric label="p95 latency" value={`${latest.latencyP95} ms`} bad={latest.latencyP95 > 500} />
              <Metric label="Errors" value={`${latest.errorRate}%`} bad={latest.errorRate > 1} />
              <Metric label={chart.label} value={`${latest[scenario.primaryMetric]}${chart.unit}`} bad={Boolean(chart.threshold && Number(latest[scenario.primaryMetric]) > chart.threshold)} />
            </div>

            <MetricChart points={points} metric={scenario.primaryMetric} {...chart} />

            {!completed && !running && (
              <div className="empty-result"><span>▶</span><p>Choose your settings, then run the simulation. A 24-hour test takes about four seconds here.</p></div>
            )}

            {completed && (
              <div className={`verdict ${result.passed ? "success" : "danger"}`}>
                <span className="verdict-icon">{result.passed ? "✓" : "!"}</span>
                <div>
                  <span className="verdict-label">Result</span>
                  <h3>{result.passed ? "The system stayed stable." : "The soak test found a slow failure."}</h3>
                  <p>{result.passed ? scenario.longTestResult : `${scenario.signal} ${scenario.longTestResult}`}</p>
                </div>
              </div>
            )}

            {completed && !result.passed && (
              <div className="plain-findings">
                <h3>What went wrong?</h3>
                {result.findings.map((finding) => (
                  <div key={finding.metric}><span>{finding.metric} reached <b>{finding.value}</b></span><small>Limit: {finding.limit} · first failed at {finding.firstFailureHour.toFixed(1)}h</small></div>
                ))}
                <h3>What should we do?</h3>
                <ul>{scenario.fixes.map((fix) => <li key={fix}>{fix}</li>)}</ul>
              </div>
            )}
          </div>
        </section>

        <section className="comparison">
          <div className="section-title"><span>Simple comparison</span><h2>Load test vs. soak test</h2></div>
          <div className="comparison-grid">
            <article><span className="time-chip">10 minutes</span><h3>Load test</h3><p>Answers: “Can the system handle this amount of traffic right now?”</p><strong className="pass-text">Usually passes this example</strong></article>
            <div className="arrow">→</div>
            <article className="highlight"><span className="time-chip">24+ hours</span><h3>Soak test</h3><p>Answers: “Can the system stay healthy while normal traffic continues?”</p><strong>Finds slow degradation</strong></article>
          </div>
        </section>

        <details className="examples-section">
          <summary><span><b>Explore all {scenarios.length} examples</b><small>Memory, databases, queues, dependencies, scaling, and more</small></span><i>+</i></summary>
          <div className="example-grid">
            {scenarios.map((item) => (
              <button key={item.id} onClick={() => chooseScenario(item.id)} className={item.id === scenario.id ? "active" : ""}>
                <span>{item.category}</span><strong>{item.name}</strong><p>{item.summary}</p>
              </button>
            ))}
          </div>
        </details>

        <details className="code-section">
          <summary><span><b>Want to run a real test?</b><small>Open the optional k6 starter script</small></span><i>+</i></summary>
          <div className="code-content">
            <div className="warning"><strong>Use only on systems you own or have permission to test.</strong><p>The app itself never sends load to another system.</p></div>
            <pre><code>{script}</code></pre>
            <button onClick={copyScript}>{copied ? "Copied!" : "Copy k6 script"}</button>
          </div>
        </details>
      </main>

      <footer><span>Soak Test Lab</span><p>A safe learning simulation. No network load is generated.</p></footer>
    </div>
  );
}

function Metric({ label, value, bad = false }: { label: string; value: string; bad?: boolean }) {
  return <div className={bad ? "bad" : ""}><span>{label}</span><strong>{value}</strong></div>;
}

export default App;
