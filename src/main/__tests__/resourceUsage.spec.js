// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { parseCimProcesses, parsePsProcesses, buildSnapshot, collectSubtree, createResourceCollector } from '../resourceUsage'

const CIM = [
  '100\t1\t200000000\t1000\t2000\t150000', // main (Browser)
  '101\t100\t300000000\t0\t0\t250000', // renderer
  '102\t100\t50000000\t0\t0\t40000', // GPU
  '900\t1\t40000000\t0\t0\t30000', // terminal host
  '1000\t900\t60000000\t0\t0\t50000', // pane shell A
  '1001\t1000\t500000000\t0\t0\t400000', // its node dev server
  '2000\t900\t60000000\t0\t0\t50000', // pane shell B
  '3000\t1\t999999999\t0\t0\t1' // unrelated
].join('\r\n')

describe('process sweep parsers', () => {
  it('reads the CIM rows (working set, ticks, page file in KB)', () => {
    const rows = parseCimProcesses(CIM)
    expect(rows[0]).toEqual({ pid: 100, ppid: 1, memory: 200000000, privateMemory: 150000 * 1024, ticks: 3000 })
    expect(rows).toHaveLength(8)
  })
  it('reads ps rows (rss in KB)', () => {
    expect(parsePsProcesses(' 10 1 2.5 1024\n 11 10 0.0 2048\n')).toEqual([
      { pid: 10, ppid: 1, pcpu: 2.5, memory: 1024 * 1024 },
      { pid: 11, ppid: 10, pcpu: 0, memory: 2048 * 1024 }
    ])
  })
})

describe('snapshot', () => {
  const procs = parseCimProcesses(CIM)
  const appMetrics = [
    { pid: 100, type: 'Browser', cpu: { percentCPUUsage: 1 }, memory: { workingSetSize: 1 } },
    { pid: 101, type: 'Tab', cpu: { percentCPUUsage: 2 }, memory: { workingSetSize: 1 } },
    { pid: 102, type: 'GPU', cpu: { percentCPUUsage: 0 }, memory: { workingSetSize: 1 } }
  ]

  it('sums Tessel (main, renderer, other with the terminal host) and each terminal tree once', () => {
    const snap = buildSnapshot({
      procs,
      appMetrics,
      ptys: [
        { id: 'a', pid: 1000 },
        { id: 'b', pid: 2000 },
        { id: 'gone', pid: 4242 }
      ],
      hostPids: [900],
      platform: 'win32'
    })
    expect(snap.app.main.memory).toBe(200000000)
    expect(snap.app.renderer.memory).toBe(300000000)
    // The graphics process apart; the terminal host with the rest.
    expect(snap.app.gpu.memory).toBe(50000000)
    expect(snap.app.other.memory).toBe(40000000)
    expect(snap.app.browser.memory).toBe(0)
    expect(snap.app.total.memory).toBe(200000000 + 300000000 + 90000000)
    expect(snap.sessions.a).toMatchObject({ memory: 560000000, processCount: 2 })
    expect(snap.sessions.b).toMatchObject({ memory: 60000000, processCount: 1 })
    expect(snap.sessions.gone).toBeUndefined()
    expect(snap.totalMemory).toBe(200000000 + 300000000 + 90000000 + 560000000 + 60000000)
    expect(snap.processMemoryMetric).toBe('working-set')
    expect(snap.totalPrivateMemory).toBeGreaterThan(0)
  })

  it("the browser's pages apart, each with its own processes", () => {
    const more = [...appMetrics, { pid: 103, type: 'Tab', cpu: { percentCPUUsage: 5 }, memory: { workingSetSize: 2 } }, { pid: 104, type: 'Tab', cpu: { percentCPUUsage: 1 }, memory: { workingSetSize: 3 } }]
    const snap = buildSnapshot({
      procs: [...procs, { pid: 103, ppid: 100, memory: 70000000, privateMemory: 1024, ticks: 0 }, { pid: 104, ppid: 100, memory: 30000000, privateMemory: 1024, ticks: 0 }],
      appMetrics: more,
      platform: 'win32',
      cpuOf: (p) => (p.pid === 103 ? 5 : 0),
      pages: [
        // Its own process and a frame's; 3000 is not one of Tessel's processes.
        { id: 7, pids: [103, 104, 3000] },
        // Asleep: no process.
        { id: 8, pids: [] },
        // Never Tessel's main process, and a process counts for the first page that has it.
        { id: 9, pids: [100, 104] },
        { id: 7, pids: [101] },
        null,
        { id: 'x', pids: [101] }
      ]
    })
    expect(snap.app.pages[7]).toMatchObject({ memory: 100000000, cpu: 5, processCount: 2 })
    expect(snap.app.pages[8]).toMatchObject({ memory: 0, processCount: 0 })
    // 9 has a process (104, counted for 7): running, not asleep; 8 has none.
    expect(snap.app.pages[9]).toMatchObject({ memory: 0, processCount: 0, live: true })
    expect(snap.app.pages[8].live).toBe(false)
    expect(snap.app.pages[7].live).toBe(true)
    expect(Object.keys(snap.app.pages).sort()).toEqual(['7', '8', '9'])
    expect(snap.app.browser.memory).toBe(100000000)
    // The window keeps its own; the main process is never a page's.
    expect(snap.app.renderer.memory).toBe(300000000)
    expect(snap.app.main.memory).toBe(200000000)
    expect(snap.app.total.memory).toBe(200000000 + 300000000 + 50000000 + 100000000)
    expect(snap.totalMemory).toBe(snap.app.total.memory)
  })

  it('never counts a process twice across terminals', () => {
    const children = new Map([
      [1, [2, 3]],
      [2, [3]]
    ])
    const claimed = new Set()
    expect(collectSubtree(1, children, claimed).sort()).toEqual([1, 2, 3])
    expect(collectSubtree(2, children, claimed)).toEqual([])
  })

  it('derives CPU from tick deltas between sweeps', async () => {
    let t = 1000
    let ticks = 0
    const collector = createResourceCollector({
      now: () => t,
      sweepFn: async () => [{ pid: 100, ppid: 1, memory: 1, ticks }]
    })
    await collector.snapshot({ appMetrics: [{ pid: 100, type: 'Browser' }] })
    t += 1000
    ticks += 5e6 // 0.5 s of CPU in 1 s
    const snap = await collector.snapshot({ appMetrics: [{ pid: 100, type: 'Browser' }] })
    expect(snap.ok).toBe(true)
    expect(snap.totalCpu).toBeCloseTo(50)
  })
})
