import {
  BoxGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { architecture, moving, story, type Box } from './model'
import type { Bank } from './simulation'
import { SoftwareView } from './software'

function skyline(canvas: HTMLCanvasElement, width: number, height: number) {
  const ctx = canvas.getContext('2d')!
  canvas.width = width * 2
  canvas.height = height * 2
  ctx.scale(2, 2)
  let seed = 292
  const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  const unit = Math.min(width / 1340, height / 715)
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function cloud(x: number, y: number, s: number) {
    const u = s * unit
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(u, u)
    for (const [l, t, w, h] of [
      [0, 0, 108, 19],
      [18, -14, 70, 17],
      [34, -26, 36, 16],
      [108, 10, 15, 9],
      [-15, 10, 15, 9],
    ]) {
      rect(l, t, w, h + 6, '#e7f6ff')
      rect(l - 3, t - 2, w, h + 2, '#ffffff')
    }
    rect(69, -13, 15, 6, '#f6fbff')
    rect(79, 14, 22, 10, '#e7f6ff')
    ctx.restore()
  }
  ctx.globalAlpha = 0.72
  for (const [x, y, s] of [
    [-0.013, 0.192, 1.32],
    [0.446, 0.31, 0.945],
    [0.903, 0.244, 1.46],
    [0.519, 0.275, 0.48],
    [0.088, 0.421, 0.58],
    [0.949, 0.409, 0.61],
    [0.527, 0.49, 0.57],
    [-0.035, 0.594, 0.94],
    [0.789, 0.506, 0.784],
  ])
    cloud(x * width, y * height, s)
  for (let layer = 0; layer < 3; layer++) {
    let x = -20
    ctx.globalAlpha = [0.24, 0.35, 0.49][layer]
    while (x < width) {
      const w = (34 + random() * 72) * unit,
        h = (80 + random() * 150 + (2 - layer) * 69) * unit,
        y = height - h
      const color = ['#97c4ed', '#94bfe9', '#90b6df'][layer]
      if (random() > 0.5) {
        rect(x + w * 0.19, y - 12 * unit, w * 0.57, 14 * unit, color)
        rect(x + w * 0.4, y - 26 * unit, 2 * unit, 22 * unit, color)
      }
      rect(x, y, w, h, color)
      rect(x + w * 0.73, y, w * 0.27, h, '#78a8d8')
      const gap = (8 + random() * 7) * unit
      for (let i = x + 6 * unit; i < x + w * 0.73 - 4 * unit; i += gap)
        for (let j = y + 9 * unit; j < height; j += gap * 1.38) {
          if (random() > 0.14) rect(i, j, gap * 0.51, gap * 0.75, '#d2edff')
        }
      x += w + random() * 19 * unit
    }
  }
  ctx.globalAlpha = 1
  const haze = ctx.createLinearGradient(0, height * 0.55, 0, height)
  haze.addColorStop(0, '#e3f4ff00')
  haze.addColorStop(1, '#e8f6ffbf')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, width, height)
}

const geometry = new BoxGeometry()
const shades: number[] = []
const normals = geometry.getAttribute('normal')
for (let i = 0; i < normals.count; i++) {
  const y = normals.getY(i),
    x = normals.getX(i)
  const shade =
    y === 1
      ? [1.34, 1.35, 1.36]
      : x === 1
        ? [0.44, 0.57, 0.71]
        : y === -1
          ? [0.32, 0.41, 0.56]
          : [0.94, 0.98, 1]
  const ao = geometry.getAttribute('position').getY(i) < 0 ? 0.84 : 1
  shades.push(...shade.map((n) => n * ao))
}
geometry.setAttribute('color', new Float32BufferAttribute(shades, 3))
const material = new MeshBasicMaterial({ vertexColors: true })
class Blocks extends InstancedMesh {
  matrixBuffer = new Matrix4()
  tint = new Color()
  constructor() {
    super(geometry, material, 8500)
    this.count = 0
    this.frustumCulled = false
  }
  put: Box = (x, y, z, w, h, d, color) => {
    this.setMatrixAt(this.count, this.matrixBuffer.makeScale(w, h, d).setPosition(x, y, z))
    this.setColorAt(this.count++, this.tint.set(color))
  }
  refresh() {
    this.instanceMatrix.needsUpdate = true
    if (this.instanceColor) this.instanceColor.needsUpdate = true
  }
}

export class View {
  renderer?: WebGLRenderer
  software?: SoftwareView
  canvas: HTMLCanvasElement
  camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  towers = [0, 1].map(() => {
    const scene = new Scene(),
      fixed = new Blocks(),
      active = new Blocks()
    scene.add(fixed, active)
    return { scene, fixed, active }
  })
  yaw = 0.422
  pitch = 0.204
  pan = 0
  zoom = 1
  width = 0
  height = 0
  cache = ''
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) {
      this.software = new SoftwareView(canvas)
      return
    }
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    this.renderer.autoClear = false
    this.renderer.setPixelRatio(Math.min(2, Math.max(devicePixelRatio, 1.35)))
  }
  reset() {
    this.yaw = 0.422
    this.pitch = 0.204
    this.zoom = 1
    this.pan = 0
  }
  draw(banks: Bank[], offset: number) {
    const canvas = this.canvas
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return
    if (width !== this.width || height !== this.height) {
      this.renderer?.setSize(width, height, false)
      this.software?.resize(width, height)
      skyline(document.querySelector('#sky')!, width, height)
      this.width = width
      this.height = height
    }
    const { floors, cars } = banks[0].cfg
    const key = floors + '-' + cars
    const stacked = width < 700
    const w = stacked ? width : width / 2,
      h = stacked ? height / 2 : height
    const top = stacked ? 57 : innerHeight <= 750 ? 81 : Math.min(114, innerHeight * 0.03 + 71)
    const worldHeight = floors * story + 7.6
    const scale = Math.min((h - top - 8) / worldHeight, (w - 12) / (cars * 2.56 + 18.5)) * this.zoom
    const center =
      (floors * story) / 2 +
      0.02 +
      top / 2 / scale +
      this.pan * worldHeight * 0.5 * Math.max(0, 1 - 1 / this.zoom)
    canvas.parentElement!.classList.toggle(
      'closeup',
      this.zoom > 1 || this.pitch > 0.35 || Math.abs(this.yaw) > 0.65,
    )
    const camera = this.camera
    camera.left = -w / scale / 2
    camera.right = -camera.left
    camera.top = h / scale / 2
    camera.bottom = -camera.top
    camera.position.set(75 * Math.sin(this.yaw), center + 75 * Math.tan(this.pitch), 75 * Math.cos(this.yaw))
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const point = new Vector3()
    for (const button of document.querySelectorAll<HTMLElement>('.landing-call')) {
      const i = Number(button.dataset.side)
      const spacing = story * scale * Math.cos(this.pitch)
      button.style.height = Math.floor(spacing * 0.93) + 'px'
      button.style.width = Math.max(30, scale * 1.35) + 'px'
      point.set(-cars * 1.28 - 4.05, Number(button.dataset.value) * story + 1.46, 2.156).project(camera)
      button.style.left = (w * (point.x + 1)) / 2 + (stacked ? 0 : i * w) + 'px'
      button.style.top = (h * (1 - point.y)) / 2 + (stacked ? i * h : 0) + 'px'
      button.hidden =
        point.y > 1 - (top * 2) / h || point.y < -0.97 || point.x < -0.85 || Math.abs(this.yaw) > 0.92
    }
    const r = this.renderer
    r?.setScissorTest(false)
    r?.clear()
    r?.setScissorTest(true)
    this.software?.clear()
    banks.forEach((bank, i) => {
      const { scene, fixed, active } = this.towers[i]
      if (key !== this.cache) {
        fixed.count = 0
        architecture(fixed.put, bank.cfg, i)
        fixed.refresh()
      }
      active.count = 0
      moving(active.put, bank, i, offset)
      active.refresh()
      const x = stacked ? 0 : w * i,
        y = stacked ? h * (1 - i) : 0
      r?.setViewport(x, y, w, h)
      r?.setScissor(x, y, w, h)
      r?.render(scene, camera)
      this.software?.draw([fixed, active], camera, x, y, w, h)
    })
    this.software?.present()
    this.cache = key
  }
}
