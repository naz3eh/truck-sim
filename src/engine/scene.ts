import * as THREE from "three"
import { HDRLoader } from "three/addons/loaders/HDRLoader.js"

export function createScene(): THREE.Scene {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03050c)
  scene.fog = new THREE.FogExp2(0x1a2147, 0.0085)
  return scene
}

export function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const environmentScene = new THREE.Scene()
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(12, 6, 12),
    new THREE.MeshBasicMaterial({ color: 0x18213f, side: THREE.BackSide })
  )
  environmentScene.add(room)
  const warm = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 0.1), new THREE.MeshBasicMaterial({ color: 0xff9c45 }))
  warm.position.set(0, 1.8, -5.8)
  environmentScene.add(warm)
  const cool = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 0.1), new THREE.MeshBasicMaterial({ color: 0x516a9f }))
  cool.position.set(-3, 2.3, 5.8)
  cool.rotation.y = Math.PI
  environmentScene.add(cool)
  const low = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 0.1), new THREE.MeshBasicMaterial({ color: 0xffb347 }))
  low.position.set(4, 0.8, 0)
  low.rotation.y = -Math.PI / 2
  environmentScene.add(low)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const texture = pmrem.fromScene(environmentScene, 0.08).texture
  pmrem.dispose()
  return texture
}

export interface HdriEnvironment {
  texture: THREE.Texture
  pmrem: THREE.Texture
  sunDirection: THREE.Vector3
}

export function brightestEquirectDirection(texture: THREE.Texture): THREE.Vector3 {
  const image = texture.image as { data?: ArrayLike<number>; width?: number; height?: number }
  const width = image.width ?? 1
  const height = image.height ?? 1
  const data = image.data
  if (!data) return new THREE.Vector3(0.35, 0.75, -0.4).normalize()
  let best = -1
  let bestX = Math.floor(width * 0.62)
  let bestY = Math.floor(height * 0.28)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4
      const luminance = Number(data[offset]) * 0.2126 + Number(data[offset + 1]) * 0.7152 + Number(data[offset + 2]) * 0.0722
      if (luminance > best) {
        best = luminance
        bestX = x
        bestY = y
      }
    }
  }
  const u = (bestX + 0.5) / width
  const v = (bestY + 0.5) / height
  const phi = (u - 0.5) * Math.PI * 2
  const theta = (0.5 - v) * Math.PI
  const horizontal = Math.cos(theta)
  const direction = new THREE.Vector3(horizontal * Math.cos(phi), Math.sin(theta), horizontal * Math.sin(phi))
  if (direction.y < 0.12) direction.y = Math.max(0.12, Math.abs(direction.y))
  return direction.normalize()
}

export function loadHdriEnvironment(renderer: THREE.WebGLRenderer | null, onReady: (environment: HdriEnvironment) => void): void {
  new HDRLoader().load("/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr", (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping
    if (!renderer) {
      onReady({ texture, pmrem: texture, sunDirection: brightestEquirectDirection(texture) })
      return
    }
    const pmremGenerator = new THREE.PMREMGenerator(renderer)
    const pmrem = pmremGenerator.fromEquirectangular(texture).texture
    pmremGenerator.dispose()
    onReady({ texture, pmrem, sunDirection: brightestEquirectDirection(texture) })
  }, undefined, () => undefined)
}
