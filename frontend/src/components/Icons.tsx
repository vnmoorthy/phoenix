import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }
const base = (size = 18): SVGProps<SVGSVGElement> => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
  strokeLinecap: 'round', strokeLinejoin: 'round',
})

export const Flame = ({ size = 22, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 64 64" {...p}>
    <defs>
      <linearGradient id="flameg" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#ff2d55" />
        <stop offset=".5" stopColor="#ff6a00" />
        <stop offset="1" stopColor="#ffd27a" />
      </linearGradient>
    </defs>
    <path d="M32 4c3 10 14 16 14 30a14 14 0 0 1-28 0c0-7 3-11 7-14 0 5 2 9 6 10-2-10 0-18 1-26z" fill="url(#flameg)" />
    <path d="M32 30c2 5 7 7 7 13a7 7 0 0 1-14 0c0-4 3-6 4-8 0 2 1 3 3 4 0-4 0-6 0-9z" fill="#fff3c4" opacity=".85" />
  </svg>
)
export const Skull = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 3a8 8 0 0 0-8 8c0 2.6 1.2 4.4 3 5.6V20h10v-3.4c1.8-1.2 3-3 3-5.6a8 8 0 0 0-8-8z" />
    <circle cx="9" cy="11.5" r="1.6" fill="currentColor" />
    <circle cx="15" cy="11.5" r="1.6" fill="currentColor" />
    <path d="M10 20v-2M14 20v-2" />
  </svg>
)
export const Storm = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M6 15a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 17 8a3.5 3.5 0 0 1 1 7" />
    <path d="M12 13l-2 4h3l-2 4" />
  </svg>
)
export const Poison = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M10 2h4M11 2v5L6 17a3 3 0 0 0 2.7 4.3h6.6A3 3 0 0 0 18 17l-5-10V2" />
    <path d="M8 15h8" />
  </svg>
)
export const Snail = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="10" cy="12" r="5" />
    <path d="M10 12a2 2 0 1 0 2-2" />
    <path d="M3 19h15a3 3 0 0 0 3-3V8M21 8l-1-3M18 9l-1-3" />
  </svg>
)
export const Partition = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="2" y="4" width="7" height="6" rx="1.5" />
    <rect x="15" y="14" width="7" height="6" rx="1.5" />
    <path d="M9 7h3v3M15 17h-3v-3M10 16l4-8" />
  </svg>
)
export const Rocket = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2-.1-2.8-.8-.8-2-.8-2.9-.2z" />
    <path d="M12 15l-3-3a22 22 0 0 1 2-4A13 13 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2z" />
    <path d="M9 12H4s.5-3 2-4c1.6-1 5 0 5 0M12 15v5s3-.5 4-2c1-1.6 0-5 0-5" />
  </svg>
)
export const Check = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M20 6L9 17l-5-5" /></svg>
)
export const XIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M18 6L6 18M6 6l12 12" /></svg>
)
export const Retry = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" /></svg>
)
export const Clock = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
)
export const Pause = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M9 6v12M15 6v12" /></svg>
)
export const Dot = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="4" fill="currentColor" /></svg>
)
export const Recycle = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L7 10M11 19h8.2a1.8 1.8 0 0 0 1.6-2.7L19 13M14 16l-3 3 3 3M8.3 13.4L7 10l-3.4 1.2M16 9l-2.4-4a1.8 1.8 0 0 0-3.1 0L9.3 7M17.5 5.6L16 9l-3.6-.8" /></svg>
)
