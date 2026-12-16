import { carPosition, bay, shaft, type Bank, type Config } from './simulation'

export type Box = (
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: string,
) => void
export const story = 2.75
const white = '#f6fbff',
  trim = '#c0d2e4',
  steel = '#637d9a',
  navy = '#233655'
const palette = [
  ['#1971ff', '#0946be', '#64caff', '#d4f3ff'],
  ['#ff7225', '#cb420c', '#ffb341', '#fff0c6'],
]
const digits = ['75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717']
function number(b: Box, n: number, x: number, y: number, z: number) {
  const s = 0.147
  const label = String(n)
  ;[...label].forEach((d, i) => {
    const x0 = x + (i - (label.length - 1) / 2) * s * 3.7
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 3; col++) {
        if (Number(digits[+d][row]) & (4 >> col))
          b(x0 + (col - 1) * s, y + (2 - row) * s, z, s, s, 0.04, white)
      }
  })
}

function person(
  b: Box,
  x: number,
  y: number,
  z: number,
  id: number,
  scale = 1,
  heading = 0,
  stride = 0,
  selected = false,
) {
  const shirt = selected
    ? '#ffda00'
    : ['#ff4d40', '#03baa1', '#ffb323', '#ad64fa', '#3689ff', '#f76aab', '#f1f6ff', '#2c4261'][id % 8]
  const skin = ['#f2ad75', '#af6441', '#ffca94', '#dc8c58'][Math.floor(id / 3) % 4]
  const hair = ['#3e2830', '#71391e', '#1a2336', '#ee9e32'][id % 4]
  const sx = Math.sin(heading),
    cz = Math.cos(heading)
  const part: Box = (a, h, c, w, t, d, color) =>
    b(
      x + (a * cz + c * sx) * scale,
      y + h * scale,
      z + (c * cz - a * sx) * scale,
      (w * Math.abs(cz) + d * Math.abs(sx)) * scale,
      t * scale,
      (d * Math.abs(cz) + w * Math.abs(sx)) * scale,
      color,
    )
  for (const a of [-1, 1]) {
    const step = a * stride
    const lift = Math.max(0, step) * 0.093
    part(a * 0.112, 0.38, step * 0.065, 0.18, 0.245, 0.236, navy)
    part(a * 0.112, 0.196 + lift * 0.5, step * 0.169, 0.18, 0.242 - lift, 0.21, navy)
    part(a * 0.112, 0.06 + lift, 0.035 + step * 0.223, 0.195, 0.12, 0.32, '#192534')
    part(a * 0.256, 0.727, -step * 0.087, 0.126, 0.31, 0.235, shirt)
    part(a * 0.256, 0.51 + lift, -step * 0.188, 0.125, 0.17, 0.21, skin)
  }
  part(0, 0.69, 0, 0.41, 0.52, 0.305, shirt)
  part(0, 1.128, 0, 0.408, 0.412, 0.385, skin)
  part(0, 1.317, -0.02, 0.44, 0.145, 0.44, hair)
  part(0, 1.18, -0.15, 0.44, 0.25, 0.15, hair)
  part(-0.14, 1.247, 0.17, 0.15, 0.08, 0.09, hair)
  for (let a of [-1, 1]) part(0.09 * a, 1.13, 0.2, 0.048, 0.055, 0.02, navy)
  if (id % 3 === 0) part(0, 0.78, -0.188, 0.36, 0.422, 0.15, '#8c4730')
  if (selected) {
    part(0, 1.41, 0, 0.47, 0.125, 0.48, '#ffdc0f')
    part(0, 1.374, 0.264, 0.48, 0.06, 0.16, '#ffac00')
  } else if (id % 4 === 1) part(0, 1.04, -0.196, 0.445, 0.424, 0.173, hair)
}
function plant(b: Box, x: number, y: number, z: number) {
  b(x, y + 0.2, z, 0.45, 0.4, 0.45, '#d77546')
  b(x, y + 0.4, z, 0.52, 0.12, 0.52, '#ffac64')
  b(x, y + 0.665, z, 0.47, 0.45, 0.46, '#28ae67')
  b(x - 0.06, y + 0.934, z, 0.32, 0.29, 0.34, '#85d344')
}
function tree(b: Box, x: number, z: number, h: number) {
  b(x + 0.17, 0.05, z, 1.84, 0.1, 1.64, '#80b9a0')
  b(x, 0.16, z, 1.54, 0.28, 1.5, white)
  b(x, 0.31, z, 1.33, 0.13, 1.32, '#62bd55')
  b(x, h * 0.36, z, 0.36, h * 0.72, 0.37, '#94502e')
  b(x, h * 0.72, z, 1.83, 1.3, 1.72, '#2ba773')
  b(x, h * 0.72 + 0.63, z, 2.22, 1.09, 1.96, '#50c94e')
  b(x - 0.1, h * 0.72 + 1.42, z, 1.54, 0.56, 1.42, '#89d941')
  b(x - 0.84, h * 0.72 + 0.43, z + 0.68, 0.81, 0.9, 0.84, '#75d53a')
  b(x + 0.62, h * 0.72 + 0.78, z + 0.65, 0.75, 0.7, 0.94, '#41ba4a')
}
function street(b: Box, half: number, side: number) {
  const width = half * 2 + 5.6
  const edge = width / 2
  // Layered foundation, sidewalk and a small section of road.
  b(0, -0.77, 0.96, width - 0.65, 0.42, 11.52, '#435e7c')
  b(0, -0.47, 0.96, width, 0.45, 12, steel)
  b(0, -0.22, 0.96, width, 0.25, 12, '#afc9dd')
  b(0, -0.136, -0.56, width, 0.26, 8.96, '#bbcddd')
  b(0, 0.006, -0.12, half * 2 + 0.71, 0.02, 5.33, '#96aeca')
  b(0, -0.121, 5.44, width, 0.12, 3, '#536683')
  for (let i = 0; i < width - 0.72; i += 0.82) {
    b(-edge + i + 0.405, -0.008, 3.84, 0.77, 0.16, 0.32, white)
    b(-edge + i + 0.405, -0.006, -4.88, 0.77, 0.16, 0.32, white)
  }
  for (let x = -edge + 1; x < edge - 1; x += 2.25)
    if (Math.abs(x + half * 0.45) > 1.45) b(x, -0.05, 5.48, 1.21, 0.023, 0.1, '#fdfde8')
  for (let i = 0; i < 7; i++) b(-half * 0.45, -0.05, 4.25 + i * 0.39, 1.77, 0.025, 0.21, white)
  for (const sign of [-1, 1]) {
    const x = (half + 1.33) * sign
    b(x, 0.04, -1.21, 2.58, 0.16, 7.42, '#87d554')
    tree(b, x, -3.46, 4.65)
    tree(b, x + 0.15 * sign, -1.13, 3.7)
    tree(b, x, 1.24, 3.15)
    for (let j = 0; j < 3; j++)
      b(x + 0.68 * sign, 0.44, 1.6 - j * 0.85, 0.81, 0.7, 0.94, j % 2 ? '#3abd6c' : '#65cd4e')
    const lamp = sign * (half + 1.55)
    b(lamp, 1.42, 3.16, 0.121, 2.85, 0.12, navy)
    b(lamp, 0.26, 3.16, 0.28, 0.52, 0.28, steel)
    b(lamp, 2.85, 3.49, 0.16, 0.13, 0.82, navy)
    b(lamp, 2.774, 3.82, 0.37, 0.19, 0.59, '#fffbc5')
    b(lamp, 2.908, 3.82, 0.42, 0.108, 0.65, steel)
    const bench = sign * (half - 0.09)
    b(bench + 0.08, 0.014, 2.91, 1.95, 0.023, 0.95, '#8ea8bc')
    for (const offset of [-0.6, 0.6]) b(bench + offset, 0.198, 2.91, 0.11, 0.41, 0.53, navy)
    for (let k = 0; k < 3; k++) b(bench, 0.452, 2.7 + k * 0.232, 1.83, 0.15, 0.2, '#cd7f3c')
    b(bench, 0.794, 2.67, 1.83, 0.36, 0.1, '#ef9d43')
  }
  const x = half * 0.6,
    z = 5.76
  const paint = side ? '#30b3c3' : '#ffb214'
  b(x + 0.05, 0.001, z, 3.52, 0.01, 1.62, '#374866')
  b(x, 0.56, z, 3.38, 0.61, 1.55, paint)
  b(x - 0.14, 1.04, z, 2.04, 0.49, 1.37, '#21496b')
  b(x - 0.14, 1.346, z, 1.83, 0.142, 1.4, paint)
  b(x - 0.14, 1.09, z, 0.12, 0.52, 1.4, paint)
  for (let a of [-1, 1])
    for (let d of [-1, 1]) {
      b(x + a * 1.03, 0.304, z + d * 0.725, 0.586, 0.587, 0.23, '#19283d')
      b(x + a * 1.03, 0.31, z + d * 0.85, 0.315, 0.32, 0.05, trim)
      b(x + a * 1.65, 0.63, z + d * 0.56, 0.13, 0.203, 0.36, a === 1 ? '#fffad4' : '#ed3827')
    }
}
export function architecture(b: Box, cfg: Config, side: number) {
  const { floors, cars } = cfg
  const [accent, dark, light, glow] = palette[side]
  const h = floors * story,
    span = bay * cars,
    half = span / 2 + 4.24
  street(b, half, side)
  // A continuous lobby in front of the hoistways connects both wings.
  for (let f = 0; f < floors; f++) {
    const y = f * story
    const width = f ? half * 2 - 0.54 : span + 5.5
    b(0, y + 0.108, 2.96, width, 0.177, 2.07, '#c0d1e1')
    b(0, y + 0.075, 3.98, width, 0.184, 0.12, white)
    b(0, y - 0.042, 3.93, width, 0.057, 0.15, steel)
    for (let i = 0; i < cars; i++) {
      const x = shaft(i, cars)
      b(x, y + 0.204, 2.041, 1.94, 0.024, 0.191, steel)
      b(x, y + 0.212, 2.15, 1.84, 0.022, 0.085, light)
      b(x - 0.77, y + 0.21, 2.83, 0.48, 0.016, 0.08, white)
      b(x - 0.77, y + 0.21, 3.43, 0.48, 0.016, 0.08, white)
      b(x, y - 0.089, 3.93, 1.28, 0.045, 0.141, glow)
    }
  }
  b(0, h / 2, -2.56, half * 2, h, 0.34, steel)
  // Elevator guides, suspension cables, concrete ribs and recessed service walls.
  b(0, h / 2, -1.42, span, h, 2, '#1a2c4a')
  for (let i = 0; i < cars; i++) {
    const x = shaft(i, cars)
    b(x, h / 2, -0.37, 2.16, h, 0.1, '#2a4466')
    for (const a of [-1, 1]) {
      b(x + a * 0.94, h / 2, -0.26, 0.124, h, 0.15, '#647d96')
      b(x + a * 0.77, h / 2, -0.26, 0.047, h, 0.12, '#112340')
      b(x + a * 0.57, h / 2, -0.22, 0.049, h, 0.061, '#152842')
    }
    for (let f = 0; f < floors; f++) {
      b(x, f * story + 0.16, -0.22, 2.4, 0.105, 0.121, '#15253a')
      b(x, f * story + 0.05, -0.18, 2.4, 0.075, 0.073, '#506684')
      for (const a of [-1, 1]) b(x + 0.94 * a, f * story + 1.4, -0.144, 0.264, 0.11, 0.11, '#8296aa')
    }
  }
  for (let i = 0; i <= cars; i++) {
    const x = -span / 2 + bay * i
    b(x, h / 2, 0.467, 0.219, h, 1.81, steel)
    b(x, h / 2, 1.521, 0.189, h, 0.365, trim)
    b(x, h / 2, 1.702, 0.114, h, 0.04, white)
  }
  for (const a of [-1, 1]) {
    const x = (half - 2.1) * a
    b(a * (half - 0.14), h / 2, -0.4, 0.3, h, 4.43, '#91bfe1')
    for (let z = -2.43; z < 2; z += 1.36) b(a * half, h / 2, z, 0.189, h, 0.17, white)
    b(a * (half - 0.23), h / 2, 1.63, 0.52, h, 0.55, white)
    b(a * (span / 2 + 0.24), h / 2, -0.66, 0.25, h, 3.6, trim)
    for (let f = 0; f < floors; f++) {
      const y = f * story
      b(x, y + 0.082, -0.25, 4.37, 0.204, 4.86, '#b3c7df')
      b(x, y + 0.185, 1.23, 3.95, 0.014, 1.81, '#cbd9e8')
      b(x, y + 0.185, -1.53, 3.95, 0.014, 1.16, '#8faac6')
      b(x, y + 0.107, 2.147, 4.37, 0.207, 0.142, white)
      b(x, y + 0.23, -2.1, 4, 0.19, 0.46, steel)
      b(x, y + 1.45, -2.13, 3.86, 2.27, 0.15, '#92d9fa')
      for (let k = -1; k <= 1; k++) {
        b(x + 1.28 * k, y + 1.46, -2.02, 0.088, 2.44, 0.123, white)
        b(
          a * (half + 0.012),
          y + 1.39,
          -1.78 + (k + 1) * 1.36,
          0.08,
          2.12,
          1.22,
          (k + f) % 3 ? '#4b8dc8' : '#63b2e9',
        )
      }
      b(a * (half + 0.024), y + 2.48, -0.39, 0.158, 0.38, 4.09, white)
      b(a * (half + 0.025), y + 2.216, -0.39, 0.152, 0.17, 4.09, '#306ca3')
      b(x, y + 2.55, -0.556, 2.23, 0.116, 0.45, '#fffbd9')
      b(x, y + 2.43, -2, 4, 0.267, 0.17, steel)
      if (a < 0) {
        b(-half + 0.19, y + 1.42, 1.947, 1.24, story, 0.38, '#334b67')
        b(-half + 0.19, y + 0.159, 2.143, 1.24, 0.11, 0.029, steel)
        number(b, f + 1, -half + 0.19, y + 1.46, 2.156)
        b(-span / 2 - 0.325, y + 1.04, 1.87, 0.31, 0.64, 0.15, navy)
        b(-span / 2 - 0.325, y + 1.18, 1.954, 0.145, 0.14, 0.05, light)
        b(-span / 2 - 0.325, y + 0.91, 1.954, 0.145, 0.14, 0.05, white)
      } else {
        const desk = x - 0.08
        b(desk, y + 0.207, 0.59, 2.45, 0.022, 1.45, '#8ea4be')
        if (f % 3 === 0) {
          b(desk, y + 0.423, 0.4, 2.21, 0.42, 0.81, accent)
          b(desk - 0.475, y + 0.838, 0.38, 0.52, 0.451, 0.304, glow)
          b(desk, y + 0.83, 0.064, 2.22, 0.76, 0.25, dark)
          for (const a of [-1, 1]) b(desk + a * 1.052, y + 0.72, 0.41, 0.225, 0.303, 0.84, accent)
          b(desk, y + 1.79, -1.95, 1.6, 0.95, 0.1, white)
          b(desk, y + 1.79, -1.89, 1.36, 0.731, 0.073, light)
        } else {
          for (const a of [-1, 1]) b(desk + a * 0.867, y + 0.581, 0.65, 0.115, 0.806, 0.76, steel)
          b(desk, y + 1, 0.65, 2.23, 0.139, 0.87, '#ffc371')
          b(desk + 0.21, y + 1.31, 0.42, 0.139, 0.464, 0.15, navy)
          b(desk + 0.21, y + 1.618, 0.429, 0.963, 0.645, 0.128, navy)
          b(desk + 0.21, y + 1.63, 0.502, 0.85, 0.513, 0.046, f % 2 ? '#37c5f5' : '#797cf9')
          b(desk + 0.21, y + 1.095, 0.92, 0.823, 0.05, 0.197, navy)
          b(desk - 0.728, y + 1.243, 0.83, 0.21, 0.345, 0.21, accent)
          if (f % 2) person(b, desk - 0.753, y + 0.2, -0.34, f + side, 1.24)
        }
        plant(b, x + 1.46, y + 0.197, 1.136)
      }
    }
  }
  // Cap, parapet, traction machinery, HVAC grilles, roof garden and aerial.
  b(0, h + 0.04, -0.22, half * 2 + 0.45, 0.39, 5.21, white)
  b(0, h + 0.374, -0.22, half * 2 + 0.51, 0.349, 5.29, accent)
  b(0, h + 0.653, -0.22, half * 2 + 0.62, 0.214, 5.4, white)
  b(0, h + 0.765, -0.22, half * 2 - 0.15, 0.05, 4.59, trim)
  b(0, h + 1, -0.65, span + 0.48, 0.6, 2.97, steel)
  b(0, h + 1.31, -0.65, span + 0.64, 0.14, 3.15, white)
  for (let i = 0; i < cars; i++) {
    const x = shaft(i, cars)
    b(x, h + 1.641, -0.736, 2, 0.63, 1.945, '#a3b8d2')
    b(x, h + 2.02, -0.736, 2.1, 0.2, 2, white)
    for (let j = 0; j < 6; j++) b(x, h + 2.13, -1.46 + j * 0.302, 1.56, 0.043, 0.163, steel)
    for (let j = 0; j < 3; j++) b(x, h + 1.46 + j * 0.163, 0.25, 1.54, 0.083, 0.063, '#384d6d')
  }
  for (let j = 0; j < 2; j++) {
    const x = half - 1.3 - j * 1.1
    b(x, h + 1.197, -0.26, 0.98, 0.82, 1.34, steel)
    b(x, h + 1.62, -0.26, 1.14, 0.127, 1.519, white)
  }
  b(half - 1.23, h + 2.303, -1.6, 0.127, 3.08, 0.127, navy)
  b(half - 1.23, h + 3.83, -1.6, 0.251, 0.276, 0.251, '#ff4747')
  b(half - 1.59, h + 2.77, -1.6, 0.917, 0.115, 0.147, steel)
  b(-half + 1.8, h + 1.025, 0.19, 2.85, 0.55, 2.63, white)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++)
      b(
        -half + 0.92 + i * 0.87,
        h + 1.546,
        j - 0.45,
        0.95,
        0.68 + 0.42 * ((i + j) % 2),
        1.12,
        i % 2 ? '#3ab869' : '#82d542',
      )
}

export function moving(b: Box, bank: Bank, side: number, offset: number) {
  const [accent, dark, light, glow] = palette[side]
  const { cars, cfg } = bank
  const time = bank.time + offset
  const crossing = -((bay * cfg.cars) / 2 + 4.24) * 0.45
  for (let k = 0; k < 2; k++) {
    const t = (time + k * 3.7) % 8
    const z = 4.1 + Math.min(t, 8 - t) * 0.614
    person(b, crossing + (k ? -0.408 : 0.36), -0.034, z, 31 + k, 0.966, t < 4 ? 0 : Math.PI, Math.sin(t * 6))
  }
  const marked = bank.tracked?.rider.id
  function marker(x: number, y: number, z: number) {
    const bob = 0.061 * Math.sin(time * 5)
    for (let k = 0; k < 3; k++) {
      b(x, y + bob + k * 0.113, z, 0.24 + 0.221 * k, 0.139, 0.213, '#683908')
      b(x, y + 0.022 + bob + k * 0.113, z + 0.046, 0.167 + 0.208 * k, 0.115, 0.226, '#ffdd00')
    }
  }
  for (const p of bank.walkers.values()) {
    const t = 1 - offset * 10
    const x = p.x - p.dx * t,
      z = p.z - p.dz * t,
      y = p.floor * story + 0.225
    const speed = Math.hypot(p.dx, p.dz)
    const heading = speed < 0.008 ? 0 : (Math.round(Math.atan2(p.dx, p.dz) / (Math.PI / 2)) * Math.PI) / 2
    const swing = speed < 0.008 ? 0 : Math.sin((p.distance - t * speed) * 5.86)
    const bob = 0.039 * Math.abs(swing) + 0.011 * Math.sin(time * 2 + p.id)
    b(x + 0.05, y - 0.014, z, 0.57, 0.014, 0.441, '#798fa6')
    person(b, x, y + bob, z, p.id, 1.045, heading, swing, p.id === marked)
    if (p.id === marked) marker(x, y + 1.71, z)
  }
  // Office occupants walk between the window and the lobby, pausing at each end.
  for (let f = 2; f < cfg.floors; f += 3) {
    const u = (time + f * 5 + side * 2) % 14
    const z = -1.33 + Math.min(3.48, 1.22 * Math.min(u, 14 - u))
    const x = (bay * cfg.cars) / 2 + 0.608,
      y = f * story + 0.211
    const traveling = u < 2.85 || u > 11.15
    b(x, y - 0.01, z, 0.56, 0.014, 0.45, '#8298ad')
    person(
      b,
      x,
      y,
      z,
      54 + f + side,
      1,
      u > 11.15 ? Math.PI : traveling ? 0 : Math.PI / 2,
      traveling ? Math.sin(z * 6) : 0,
    )
  }
  cars.forEach((c, i) => {
    const x = shaft(i, cars.length),
      y = carPosition(c, offset) * story
    const doorTime = Math.max(0, c.doors - offset)
    const opening = Math.min(1, doorTime * 1.6, (3 - doorTime) * 1.6)
    const cable = cfg.floors * story - y - 2.5
    for (const a of [-1, 1]) b(x + a * 0.18, y + 2.5 + cable / 2, 0.57, 0.063, cable, 0.071, '#97acc1')
    b(x, y + 1.19, -0.151, 2.14, 2.29, 0.13, '#243858')
    b(x, y + 1.16, -0.07, 1.81, 1.89, 0.08, '#54759a')
    b(x, y + 0.116, 0.861, 2.15, 0.185, 1.974, trim)
    b(x, y + 1.838, 0.833, 1.79, 0.067, 1.73, glow)
    b(x, y + 0.901, 0.058, 1.86, 0.063, 0.095, white)
    for (const a of [-1, 1]) b(x + a * 0.997, y + 1.12, 0.769, 0.17, 2.25, 1.89, dark)
    const inside = c.inside.filter((r) => !bank.walkers.has(r.id))
    inside.forEach((r, j) => {
      const pos = (j % 3 === 0 ? 0 : j % 3 === 1 ? -1 : 1) * 0.547
      person(b, x + pos, y + 0.224, 1.366 - Math.floor(j / 3) * 0.403, r.id, 0.89, 0, 0, r.id === marked)
      if (r.id === marked) marker(x, y + 2.045, 2.138)
    })
    for (const a of [-1, 1]) {
      const w = 0.824 - 0.705 * opening,
        dx = x + a * (0.846 - w / 2)
      b(dx, y + 0.553, 1.797, w, 0.677, 0.135, accent)
      b(dx, y + 1.839, 1.797, w, 0.33, 0.135, accent)
      for (const d of [-1, 1]) b(dx + d * w * 0.43, y + 1.278, 1.797, w * 0.142, 0.806, 0.135, accent)
      b(dx, y + 1.636, 1.861, w * 0.78, 0.08, 0.04, '#7bcff4')
      if (!inside.length) b(dx, y + 1.28, 1.745, w * 0.81, 0.712, 0.035, '#458cbd')
      b(x + a * 0.963, y + 1.113, 1.726, 0.198, 2.02, 0.205, light)
    }
    b(x, y + 0.137, 1.634, 2.18, 0.172, 0.687, dark)
    b(x, y + 0.254, 1.899, 2.1, 0.07, 0.12, light)
    b(x, y + 2.122, 1.63, 2.18, 0.408, 0.519, accent)
    b(x, y + 2.148, 1.909, 0.871, 0.287, 0.081, navy)
    if (c.doors || !c.direction) b(x, y + 2.149, 1.961, 0.565, 0.105, 0.027, c.doors ? '#6affa4' : glow)
    else
      for (let k = -1; k <= 1; k++)
        b(x + 0.145 * k, y + 2.145 + (k ? -0.05 : 0.05) * c.direction, 1.965, 0.15, 0.096, 0.04, glow)
    b(x, y + 2.377, 0.858, 2.23, 0.131, 2.07, light)
    b(x, y + 2.499, 0.734, 1.43, 0.114, 1.18, steel)
  })
}
