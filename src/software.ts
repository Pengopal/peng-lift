import { Color, Matrix4, Vector3, type InstancedMesh, type OrthographicCamera } from 'three'

// Orthographic depth-buffer fallback for browsers with hardware acceleration disabled.
// A box has at most three visible faces. Project just those parallelograms.
export class SoftwareView {
  ctx: CanvasRenderingContext2D
  image!: ImageData
  depth!: Float32Array
  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }
  resize(w: number, h: number) {
    this.ctx.canvas.width = w
    this.ctx.canvas.height = h
    this.image = this.ctx.createImageData(w, h)
    this.depth = new Float32Array(w * h)
  }
  clear() {
    this.image.data.fill(0)
    this.depth.fill(Infinity)
  }
  draw(objects: InstancedMesh[], cam: OrthographicCamera, x: number, y: number, w: number, h: number) {
    cam.updateMatrixWorld()
    const view = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const project = (a: number, b: number, c: number) => {
      const p = new Vector3(a, b, c).applyMatrix4(view)
      p.x = x + ((p.x + 1) * w) / 2
      p.y = this.image.height - y - ((p.y + 1) * h) / 2
      return p
    }
    const m = new Matrix4(),
      color = new Color()
    const fromY = Math.floor(this.image.height - y - h),
      toY = Math.floor(this.image.height - y)
    const pixels = this.image.data
    const face = (a: Vector3, b: Vector3, c: Vector3, shade: number) => {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        ex = c.x - a.x,
        ey = c.y - a.y
      const det = dx * ey - dy * ex
      if (Math.abs(det) < 0.0001) return
      const left = Math.max(Math.floor(x), Math.floor(a.x + Math.min(0, dx) + Math.min(0, ex)))
      const right = Math.min(Math.floor(x + w), Math.ceil(a.x + Math.max(0, dx) + Math.max(0, ex)))
      const top = Math.max(fromY, Math.floor(a.y + Math.min(0, dy) + Math.min(0, ey)))
      const bottom = Math.min(toY, Math.ceil(a.y + Math.max(0, dy) + Math.max(0, ey)))
      const rgb = color.clone().multiplyScalar(shade).getHex()
      for (let sy = top; sy < bottom; sy++)
        for (let sx = left; sx < right; sx++) {
          const u = ((sx + 0.5 - a.x) * ey - (sy + 0.5 - a.y) * ex) / det
          if (u < 0 || u > 1) continue
          const v = ((sy + 0.5 - a.y) * dx - (sx + 0.5 - a.x) * dy) / det
          if (v < 0 || v > 1) continue
          const z = a.z + u * (b.z - a.z) + v * (c.z - a.z)
          const k = sy * this.image.width + sx
          if (z >= this.depth[k]) continue
          this.depth[k] = z
          pixels[4 * k] = rgb >> 16
          pixels[4 * k + 1] = (rgb >> 8) & 255
          pixels[4 * k + 2] = rgb & 255
          pixels[4 * k + 3] = 255
        }
    }
    for (const mesh of objects)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m)
        mesh.getColorAt(i, color)
        const e = m.elements
        const a = (e[0] / 2) * (cam.position.x < 0 ? -1 : 1),
          b = e[5] / 2,
          c = e[10] / 2
        const corner = project(e[12] + a, e[13] + b, e[14] + c)
        const l = project(e[12] - a, e[13] + b, e[14] + c)
        const d = project(e[12] + a, e[13] - b, e[14] + c)
        const r = project(e[12] + a, e[13] + b, e[14] - c)
        face(corner, l, d, 0.94)
        face(corner, r, d, 0.59)
        face(corner, l, r, 1.31)
      }
  }
  present() {
    this.ctx.putImageData(this.image, 0, 0)
  }
}
