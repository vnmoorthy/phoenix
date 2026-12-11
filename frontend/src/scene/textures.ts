import * as THREE from 'three'

function radial(size: number, stops: [number, string][]) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  for (const [o, col] of stops) grd.addColorStop(o, col)
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export const glowTex = radial(128, [
  [0, 'rgba(255,255,255,1)'],
  [0.18, 'rgba(255,255,255,0.55)'],
  [0.45, 'rgba(255,255,255,0.12)'],
  [1, 'rgba(255,255,255,0)'],
])

export const dotTex = radial(64, [
  [0, 'rgba(255,255,255,1)'],
  [0.35, 'rgba(255,255,255,0.8)'],
  [1, 'rgba(255,255,255,0)'],
])

export const sphereGeo = new THREE.SphereGeometry(1, 24, 16)
export const arcGeo = new THREE.RingGeometry(0.3, 0.33, 64, 1, 0, Math.PI * 1.35)
export const ringGeo = new THREE.RingGeometry(0.3, 0.33, 64)
export const reusedGeo = new THREE.RingGeometry(0.4, 0.425, 64)
export const shockGeo = new THREE.RingGeometry(0.9, 1, 96)

function beam() {
  const w = 64
  const h = 256
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const hg = g.createLinearGradient(0, 0, w, 0)
  hg.addColorStop(0, 'rgba(255,255,255,0)')
  hg.addColorStop(0.5, 'rgba(255,255,255,1)')
  hg.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = hg
  g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'destination-in'
  const vg = g.createLinearGradient(0, 0, 0, h)
  vg.addColorStop(0, 'rgba(255,255,255,0)')
  vg.addColorStop(0.55, 'rgba(255,255,255,0.9)')
  vg.addColorStop(1, 'rgba(255,255,255,0.15)')
  g.fillStyle = vg
  g.fillRect(0, 0, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
export const beamTex = beam()

/** soft 4-point lens-flare cross */
function flare() {
  const n = 256
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')!
  g.globalCompositeOperation = 'lighter'
  const ray = (horizontal: boolean) => {
    const lg = horizontal ? g.createLinearGradient(0, 0, n, 0) : g.createLinearGradient(0, 0, 0, n)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.5, 'rgba(255,255,255,0.9)')
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = lg
    const w = 3
    if (horizontal) g.fillRect(0, n / 2 - w / 2, n, w)
    else g.fillRect(n / 2 - w / 2, 0, w, n)
  }
  ray(true)
  ray(false)
  const rg = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  rg.addColorStop(0, 'rgba(255,255,255,0.0)')
  rg.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = rg
  g.fillRect(0, 0, n, n)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
export const flareTex = flare()
