import { useEffect, useMemo, useRef } from 'react'
import { useApp } from '../store'
import type { Any } from '../types'

const KIND_COLORS: Record<string, string> = {
  product: '#7dd3fc', concept: '#c4b5fd', risk: '#ff6b81', company: '#ffb347', org: '#ffb347', organization: '#ffb347',
  material: '#5eead4', metric: '#34d399', country: '#fde047', place: '#fde047', policy: '#f472b6', milestone: '#93c5fd',
  person: '#fda4af', technology: '#7dd3fc', entity: '#cbd5e1', focus: '#ffb347',
}
const kindColor = (k: string) => KIND_COLORS[k?.toLowerCase?.()] ?? '#cbd5e1'
const clip = (s: string, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

interface N {
  id: string
  label: string
  kind: string
  degree: number
  x: number
  y: number
  vx: number
  vy: number
  born: number
}

function highlightCypher(q: string) {
  const esc = q.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return esc
    .replace(/('[^']*'|"[^"]*")/g, '<span class="cy-str">$1</span>')
    .replace(/\b(MATCH|OPTIONAL|WHERE|WITH|RETURN|ORDER BY|ORDER|BY|LIMIT|AS|DESC|ASC|AND|OR|NOT|CREATE|MERGE|SET|UNWIND|DISTINCT|COLLECT|count|collect|size)\b/g, '<span class="cy-kw">$1</span>')
    .replace(/(:[A-Z][A-Za-z_]*)/g, '<span class="cy-label">$1</span>')
}

export default function GraphPanel() {
  const graph = useApp((s) => s.graph)
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const nodes = useRef(new Map<string, N>())
  const edges = useRef<{ s: string; t: string; label: string }[]>([])
  const focus = useRef<string | null>(null)
  const size = useRef({ w: 300, h: 240 })

  useEffect(() => {
    const m = nodes.current
    const now = performance.now()
    const ids = new Set<string>()
    for (const n of graph?.nodes ?? []) {
      ids.add(n.id)
      const ex = m.get(n.id)
      if (ex) {
        ex.degree = n.degree
        ex.kind = n.kind
        ex.label = n.label
      } else {
        const a = Math.random() * Math.PI * 2
        m.set(n.id, {
          ...n,
          x: size.current.w / 2 + Math.cos(a) * 40,
          y: size.current.h / 2 + Math.sin(a) * 40,
          vx: 0,
          vy: 0,
          born: now,
        })
      }
    }
    for (const k of [...m.keys()]) if (!ids.has(k)) m.delete(k)
    edges.current = (graph?.edges ?? []).filter((e) => m.has(e.source) && m.has(e.target)).map((e) => ({ s: e.source, t: e.target, label: e.label }))
    focus.current = graph?.last_query?.focus ?? null
  }, [graph])

  useEffect(() => {
    const el = wrap.current
    const cv = canvas.current
    if (!el || !cv) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      size.current = { w: r.width, h: r.height }
      cv.width = Math.max(1, r.width * dpr)
      cv.height = Math.max(1, r.height * dpr)
      cv.style.width = `${r.width}px`
      cv.style.height = `${r.height}px`
    })
    ro.observe(el)
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const ctx = cv.getContext('2d')
      if (!ctx) return
      const { w, h } = size.current
      const dpr = cv.width / Math.max(1, w)
      const arr = [...nodes.current.values()]
      const now = performance.now()
      // forces
      for (let i = 0; i < arr.length; i++) {
        const a = arr[i]
        for (let j = i + 1; j < arr.length; j++) {
          const b = arr[j]
          let dx = a.x - b.x
          let dy = a.y - b.y
          let d2 = dx * dx + dy * dy
          if (d2 < 0.01) {
            dx = Math.random() - 0.5
            dy = Math.random() - 0.5
            d2 = 0.5
          }
          const f = Math.min(8, 1500 / d2)
          const d = Math.sqrt(d2)
          a.vx += (dx / d) * f
          a.vy += (dy / d) * f
          b.vx -= (dx / d) * f
          b.vy -= (dy / d) * f
        }
      }
      const L = Math.max(46, Math.min(w, h) / 4.2)
      for (const e of edges.current) {
        const a = nodes.current.get(e.s)
        const b = nodes.current.get(e.t)
        if (!a || !b) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.sqrt(dx * dx + dy * dy) || 1
        const f = (d - L) * 0.012
        a.vx += (dx / d) * f
        a.vy += (dy / d) * f
        b.vx -= (dx / d) * f
        b.vy -= (dy / d) * f
      }
      for (const n of arr) {
        n.vx += (w / 2 - n.x) * 0.004
        n.vy += (h / 2 - n.y) * 0.006
        n.vx *= 0.82
        n.vy *= 0.82
        n.x = Math.max(14, Math.min(w - 14, n.x + n.vx))
        n.y = Math.max(14, Math.min(h - 14, n.y + n.vy))
      }
      // draw
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const fid = focus.current
      for (const e of edges.current) {
        const a = nodes.current.get(e.s)
        const b = nodes.current.get(e.t)
        if (!a || !b) continue
        const hot = fid && (e.s === fid || e.t === fid)
        ctx.strokeStyle = hot ? 'rgba(255,179,71,0.65)' : 'rgba(148,163,184,0.28)'
        ctx.lineWidth = hot ? 1.6 : 1
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
        if (hot) {
          ctx.fillStyle = 'rgba(255,210,150,0.75)'
          ctx.font = '9px "JetBrains Mono", monospace'
          ctx.textAlign = 'center'
          ctx.fillText(e.label.toLowerCase(), (a.x + b.x) / 2, (a.y + b.y) / 2 - 3)
        }
      }
      for (const n of arr) {
        const age = Math.min(1, (now - n.born) / 600)
        const r = (4 + Math.min(12, n.degree * 1.7)) * (0.3 + 0.7 * age)
        const isF = n.id === fid || n.label === fid
        const c = isF ? '#ffb347' : kindColor(n.kind)
        if (isF) {
          const p = 0.5 + 0.5 * Math.sin(now / 300)
          ctx.beginPath()
          ctx.arc(n.x, n.y, r + 6 + p * 5, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(255,179,71,${0.12 + p * 0.12})`
          ctx.fill()
          ctx.strokeStyle = 'rgba(255,210,140,0.9)'
          ctx.lineWidth = 1.5
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
        ctx.shadowColor = c
        ctx.shadowBlur = isF ? 18 : 8
        ctx.fillStyle = c
        ctx.globalAlpha = 0.9
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.shadowBlur = 0
        if (n.degree >= 2 || isF || arr.length < 14) {
          ctx.font = `${isF ? 600 : 500} ${isF ? 12 : 10.5}px Inter, system-ui, sans-serif`
          ctx.textAlign = 'center'
          ctx.fillStyle = isF ? '#ffe2b0' : 'rgba(226,232,240,0.85)'
          ctx.fillText(isF ? clip(n.label, 34) : clip(n.label), n.x, n.y + r + 12)
        }
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  const q = graph?.last_query
  const cols = useMemo(() => {
    const r = q?.rows?.[0]
    return r && typeof r === 'object' ? Object.keys(r as Record<string, Any>) : []
  }, [q])
  const kinds = useMemo(() => [...new Set((graph?.nodes ?? []).map((n) => n.kind))].slice(0, 6), [graph])

  return (
    <div className="graph-panel">
      <div className="graph-top">
        <span className="mono small">
          <b>{graph?.nodes.length ?? 0}</b> entities · <b>{graph?.edges.length ?? 0}</b> facts
        </span>
        <span className="graph-kinds">
          {kinds.map((k) => (
            <span key={k} className="kind">
              <i style={{ background: kindColor(k) }} />
              {k}
            </span>
          ))}
        </span>
      </div>
      <div className="graph-canvas" ref={wrap}>
        <canvas ref={canvas} />
        {!graph?.nodes.length && <div className="graph-empty">The Analyst writes facts into the Relate graph during step 5.</div>}
      </div>
      <div className="cypher-block">
        <div className="cypher-head">
          <span>Cartographer · last Cypher query</span>
          {q?.focus && (
            <span className="focus-pill">
              focus → <b>{q.focus}</b>
            </span>
          )}
        </div>
        {q ? (
          <>
            <pre className="cypher" dangerouslySetInnerHTML={{ __html: highlightCypher(q.cypher) }} />
            {q.rows?.length > 0 && (
              <table className="rows">
                <thead>
                  <tr>{cols.length ? cols.map((c) => <th key={c}>{c}</th>) : <th>row</th>}</tr>
                </thead>
                <tbody>
                  {q.rows.slice(0, 5).map((r: Any, i: number) => (
                    <tr key={i} className={cols.length && Object.values(r).includes(q.focus) ? 'hot' : ''}>
                      {cols.length ? cols.map((c) => <td key={c}>{String(r[c])}</td>) : <td>{JSON.stringify(r)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        ) : (
          <div className="muted small">No query yet: step 6 runs Cypher over the graph to pick the Writer's focus.</div>
        )}
      </div>
    </div>
  )
}
