import ids from '../assets/meihua/tiles.json'
import { type View, tileSize, tileKeys } from './projection'
import { canvas } from './pixel'

const available = new Set(ids)
declare global {
  interface Window {
    campusImages?: Record<string, string>
  }
}
export function nearbyTiles(view: View, left: number, top: number, w: number, h: number) {
  return tileKeys(view, left, top, w, h).filter((key) => available.has(key))
}

// A file:// page cannot upload local WebP files to WebGL or read back its height canvas.
// For that launch mode only, the build also supplies embedded images in a separate local script.
let offline: Promise<Record<string, string>> | undefined
function localFiles() {
  return (offline ??= new Promise<Record<string, string>>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = './campus-local.js'
    script.onload = () =>
      window.campusImages ? resolve(window.campusImages) : reject(new Error('离线地图缺失'))
    script.onerror = () => reject(new Error('请先运行 npm run build 生成离线地图'))
    document.head.append(script)
  }))
}
export async function decode(key: string) {
  const image = new Image()
  image.decoding = 'async'
  image.src = location.protocol === 'file:' ? (await localFiles())[key] : './assets/meihua/' + key + '.webp'
  await image.decode()
  return image
}

export async function loadMap(view: View) {
  const [map, depth] = await Promise.all([decode(view.prefix + 'overview'), decode(view.prefix + 'heights')])
  const overview = canvas(map.width, map.height)
  overview.drawImage(map, 0, 0)
  const z = canvas(depth.width, depth.height)
  z.drawImage(depth, 0, 0)
  const rgba = z.getImageData(0, 0, depth.width, depth.height).data
  const heights = new Uint8Array(depth.width * depth.height)
  for (let i = 0; i < heights.length; i++) heights[i] = rgba[4 * i]
  const stride = depth.width
  z.canvas.width = z.canvas.height = 1
  return { view, overview: overview.canvas, heights, stride, scale: (view.cols * tileSize) / map.width }
}
