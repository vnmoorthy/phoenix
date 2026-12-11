import { useEffect, useRef, useState } from 'react'

export const fmtUsd = (v: number | null | undefined, digits?: number) => {
  const n = Number(v ?? 0)
  const d = digits ?? (Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 ? 2 : 3)
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
}
export const fmtBig = (v: number) => {
  const n = Math.abs(v)
  if (n >= 1e9) return `${(v / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${(v / 1e6).toFixed(2)}M`
  if (n >= 1e4) return `${(v / 1e3).toFixed(1)}k`
  return Math.round(v).toLocaleString('en-US')
}
export const fmtTokens = (v: number | null | undefined) => {
  const n = Number(v ?? 0)
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`
}
export const fmtSecs = (v: number | null | undefined) => {
  if (v === null || v === undefined || !isFinite(v)) return '–'
  const s = Math.max(0, v)
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)}s`
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  if (m < 60) return `${m}m ${String(r).padStart(2, '0')}s`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}
export const shortId = (id: string | null | undefined, n = 8) => {
  if (!id) return '–'
  const parts = id.split('-')
  const tail = parts.length > 1 ? parts.slice(1).join('-') : id
  const head = parts.length > 1 ? `${parts[0]}-` : ''
  return head + tail.slice(0, n)
}
export const timeAgo = (ts: number | null | undefined, now = Date.now() / 1000) => {
  if (!ts) return '–'
  const d = Math.max(0, now - ts)
  if (d < 60) return `${Math.floor(d)}s ago`
  if (d < 3600) return `${Math.floor(d / 60)}m ago`
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`
  return `${Math.floor(d / 86400)}d ago`
}
export const clockTime = (ts: number) =>
  new Date(ts * 1000).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })

const PID_COLORS = ['#ffb347', '#34d399', '#7dd3fc', '#f472b6', '#c4b5fd', '#fde047', '#fb923c', '#5eead4']
/** stable color per PID, in order of first appearance */
const pidOrder = new Map<number, number>()
export const pidColor = (pid: number) => {
  if (!pidOrder.has(pid)) pidOrder.set(pid, pidOrder.size)
  return PID_COLORS[pidOrder.get(pid)! % PID_COLORS.length]
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** smoothly tween a number toward its target */
export function useTween(target: number, ms = 900) {
  const [v, setV] = useState(target)
  const from = useRef(target)
  const cur = useRef(target)
  useEffect(() => {
    from.current = cur.current
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      cur.current = from.current + (target - from.current) * e
      setV(cur.current)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

// --- tiny, safe markdown renderer (headings, lists, quotes, code, bold/italic/code/links)
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
function inline(s: string) {
  let h = esc(s)
  h = h.replace(/`([^`]+)`/g, '<code>$1</code>')
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  h = h.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  h = h.replace(/(^|\W)_([^_\n]+)_(?=\W|$)/g, '$1<em>$2</em>')
  h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  return h
}
export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let para: string[] = []
  let code: string[] | null = null
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
    para = []
  }
  const closeList = () => {
    if (list) out.push(`</${list}>`)
    list = null
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (code) {
      if (line.startsWith('```')) {
        out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`)
        code = null
      } else code.push(raw)
      continue
    }
    if (line.startsWith('```')) {
      flushPara()
      closeList()
      code = []
      continue
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line)
    if (h) {
      flushPara()
      closeList()
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`)
      continue
    }
    if (/^(-{3,}|\*{3,})$/.test(line)) {
      flushPara()
      closeList()
      out.push('<hr/>')
      continue
    }
    const ul = /^\s*[-*+]\s+(.*)$/.exec(line)
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    if (ul || ol) {
      flushPara()
      const kind = ul ? 'ul' : 'ol'
      if (list !== kind) {
        closeList()
        out.push(`<${kind}>`)
        list = kind
      }
      out.push(`<li>${inline((ul ?? ol)![1])}</li>`)
      continue
    }
    const q = /^>\s?(.*)$/.exec(line)
    if (q) {
      flushPara()
      closeList()
      out.push(`<blockquote>${inline(q[1])}</blockquote>`)
      continue
    }
    if (!line.trim()) {
      flushPara()
      closeList()
      continue
    }
    closeList()
    para.push(line.trim())
  }
  if (code) out.push(`<pre><code>${esc((code as string[]).join('\n'))}</code></pre>`)
  flushPara()
  closeList()
  return out.join('\n')
}

/** live center-column rect, written by the layout and read by the 3D camera fitter */
/** public asset URL that also works under a GitHub Pages sub-path */
export const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`

export const layoutRef = { x: 0, y: 0, w: 1, h: 1, ready: false }
