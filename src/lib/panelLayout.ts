/**
 * Where each hologram panel floats (shard reader spec V6e; mockup content-archive-holo-v7.html).
 * `x` and `y` are shares of the stage's width and height as seen on screen, `z` is depth in px
 * (deeper panels look smaller through the stage's perspective), `dim` is how much opacity a
 * panel loses (0 front, 1 hidden), and `blur` is in px.
 */
export interface PanelPose {
  x: number
  y: number
  z: number
  rotY: number
  dim: number
  blur: number
}

const FRONT: PanelPose = { x: 0, y: 0, z: 0, rotY: 0, dim: 0, blur: 0 }

/*
 * Rings around the front panel, nearest first, for the right-hand side (the left mirrors them).
 * Offsets and depths give the mockup's on-screen places and sizes (about 0.36, 0.29 and 0.25 of
 * the front panel) through a 1400px perspective.
 */
const RINGS: PanelPose[] = [
  { x: 0.376, y: -0.043, z: -2500, rotY: -20, dim: 0.3, blur: 0.8 },
  { x: 0.338, y: 0.268, z: -3411, rotY: -26, dim: 0.45, blur: 1.2 },
  { x: 0.296, y: -0.31, z: -4310, rotY: -16, dim: 0.55, blur: 1.6 },
]
/** The panel straight across from the front one, when the count is even: top center, farthest back. */
const OPPOSITE: PanelPose = { x: 0, y: -0.377, z: -6250, rotY: 0, dim: 0.65, blur: 2 }

/** Phones: a shallow card stack. The next two peek behind; the previous one waits off to the left. */
const STACK: PanelPose[] = [
  { x: 0.03, y: -0.02, z: -50, rotY: 0, dim: 0.5, blur: 0 },
  { x: 0.06, y: -0.04, z: -100, rotY: 0, dim: 0.78, blur: 0 },
]
const STACK_PREVIOUS: PanelPose = { x: -1.08, y: 0, z: -20, rotY: 14, dim: 1, blur: 0 }
const STACK_HIDDEN: PanelPose = { ...STACK[1], dim: 1 }

/** The pose of panel `index` when panel `front` is at the front, going round (wrap-around). */
export function panelPose(index: number, front: number, count: number, phone = false): PanelPose {
  const ahead = (((index - front) % count) + count) % count
  if (ahead === 0) return { ...FRONT }
  const behind = count - ahead
  if (phone) {
    if (ahead <= STACK.length) return { ...STACK[ahead - 1] }
    return behind === 1 ? { ...STACK_PREVIOUS } : { ...STACK_HIDDEN }
  }
  if (ahead === behind) return { ...OPPOSITE }
  const ring = RINGS[Math.min(ahead, behind, RINGS.length) - 1]
  return ahead < behind ? { ...ring } : { ...ring, x: -ring.x, rotY: -ring.rotY }
}

const px = (n: number) => Math.round(n * 10) / 10

/**
 * The CSS transform for a pose on a `width` × `height` stage. The offsets are divided by the
 * perspective's shrink, so a panel lands at its share of the stage however deep it sits.
 */
export function poseTransform(pose: PanelPose, width: number, height: number, perspective = 1400): string {
  const shrink = perspective / (perspective - pose.z)
  return `translate3d(${px((pose.x * width) / shrink)}px, ${px((pose.y * height) / shrink)}px, ${pose.z}px) rotateY(${pose.rotY}deg)`
}
