import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { simulationStore, teammateBurst, type SimulationConfig } from '@/api'

interface FieldProps {
  readonly label: string
  readonly hint?: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  readonly format?: (v: number) => string
  readonly onChange: (value: number) => void
}

function Field({ label, hint, value, min, max, step, format, onChange }: FieldProps) {
  const id = useId()
  return (
    <div className="sim__field">
      <div className="sim__field-row">
        <label htmlFor={id}>{label}</label>
        <span className="sim__field-val">{format ? format(value) : value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
      {hint && <small className="sim__field-hint">{hint}</small>}
    </div>
  )
}

/** Counts main-thread stalls (>50 ms) – the user-visible cost of heavy updates. */
function useLongTasks() {
  const [state, setState] = useState({ count: 0, maxMs: 0 })
  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes('longtask')) return
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries()
      setState((s) => ({
        count: s.count + entries.length,
        maxMs: Math.max(s.maxMs, ...entries.map((e) => e.duration)),
      }))
    })
    observer.observe({ entryTypes: ['longtask'] })
    return () => observer.disconnect()
  }, [])
  return { ...state, reset: () => setState({ count: 0, maxMs: 0 }) }
}

const pct = (rate: number) => Math.round(rate * 100)

/** Body of the developer controls popover. The .sim class is kept for e2e selectors. */
export default function SimulationPanel() {
  const { config, stats } = useSyncExternalStore(simulationStore.subscribe, simulationStore.getSnapshot)
  const longTasks = useLongTasks()
  const [pausedRate, setPausedRate] = useState<number | null>(null)
  const paused = pausedRate !== null
  const set = (patch: Partial<SimulationConfig>) => simulationStore.updateConfig(patch)

  function togglePause() {
    if (paused) {
      set({ teammatesPerSecond: pausedRate })
      setPausedRate(null)
    } else {
      setPausedRate(config.teammatesPerSecond)
      set({ teammatesPerSecond: 0 })
    }
  }

  const rows: readonly (readonly [string, string])[] = [
    ['Save requests', stats.saveRequests.toLocaleString()],
    ['Saves succeeded (deals)', stats.saveSuccesses.toLocaleString()],
    ['Save requests failed (503)', stats.saveFailures.toLocaleString()],
    ['Conflicts (409)', stats.conflicts.toLocaleString()],
    ['Read failures (retried)', stats.readFailures.toLocaleString()],
    ['Teammate edits made', stats.teammateEdits.toLocaleString()],
    ['Deals applied by client', stats.clientDealsApplied.toLocaleString()],
    ['Last batch', `${stats.lastBatchSize} deals, ${stats.lastBatchMs.toFixed(1)} ms`],
    ['Slowest batch', `${stats.maxBatchMs.toFixed(1)} ms`],
    ['Long tasks (>50 ms)', `${longTasks.count} (worst ${Math.round(longTasks.maxMs)} ms)`],
  ]

  return (
    <div className="sim">
      <Field label="Read latency (ms)" value={config.readLatencyMs} min={0} max={5000} step={50} format={(v) => `${v} ms`} onChange={(v) => set({ readLatencyMs: v })} />
      <Field label="Save latency min (ms)" value={config.writeLatencyMinMs} min={0} max={5000} step={50} format={(v) => `${v} ms`} onChange={(v) => set({ writeLatencyMinMs: v, writeLatencyMaxMs: Math.max(v, config.writeLatencyMaxMs) })} />
      <Field label="Save latency max (ms)" value={config.writeLatencyMaxMs} min={0} max={10000} step={50} format={(v) => `${v} ms`} onChange={(v) => set({ writeLatencyMaxMs: Math.max(v, config.writeLatencyMinMs) })} />
      <Field label="Save failure rate (%)" hint="Whole request rejected with 503; nothing applied." value={pct(config.writeFailureRate)} min={0} max={100} step={5} format={(v) => `${v}%`} onChange={(v) => set({ writeFailureRate: v / 100 })} />
      <Field label="Read failure rate (%)" value={pct(config.readFailureRate)} min={0} max={100} step={1} format={(v) => `${v}%`} onChange={(v) => set({ readFailureRate: v / 100 })} />
      <Field label="Teammate edits per second" value={config.teammatesPerSecond} min={0} max={2000} step={1} onChange={(v) => set({ teammatesPerSecond: v })} />
      <Field label="Conflict rate (%)" hint="Chance a teammate edits one of your deals mid-save (409)." value={pct(config.conflictRate)} min={0} max={100} step={5} format={(v) => `${v}%`} onChange={(v) => set({ conflictRate: v / 100 })} />
      <Field label="Bulk per-deal failure (%)" hint="Each deal in a multi-deal save may be rejected alone." value={pct(config.bulkItemFailureRate)} min={0} max={100} step={1} format={(v) => `${v}%`} onChange={(v) => set({ bulkItemFailureRate: v / 100 })} />

      <label className="sim__pause">
        <input type="checkbox" checked={paused} onChange={togglePause} />
        Pause teammate changes
      </label>

      <button type="button" className="sim__reset-deals" onClick={() => window.location.reload()}>
        Reset all deals
      </button>

      <div className="sim__buttons">
        <button type="button" onClick={() => teammateBurst(1000)}>Burst: 1,000 teammate edits</button>
        <button type="button" onClick={() => { simulationStore.resetStats(); longTasks.reset() }}>Reset counters</button>
      </div>

      <dl className="sim__stats">
        {rows.map(([term, value]) => (
          <div key={term}><dt>{term}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </div>
  )
}
