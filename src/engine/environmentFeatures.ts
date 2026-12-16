import { route, lengthMetres } from "./routes"
import * as THREE from "three"
import type { RoadPath } from "@/sim/road"

function yawFromTangent(tx: number, tz: number): number {
  return Math.atan2(-tx, -tz)
}

function makeRippleNormal(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const image = ctx.createImageData(128, 128)
    for (let y = 0; y < 128; y += 1) {
      for (let x = 0; x < 128; x += 1) {
        const wave = Math.sin((x + y * 0.7) * 0.32) + Math.sin((x * 0.4 - y) * 0.21)
        const index = (y * 128 + x) * 4
        image.data[index] = 128 + wave * 18
        image.data[index + 1] = 128 + Math.cos((x - y) * 0.27) * 18
        image.data[index + 2] = 255
        image.data[index + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(4, 6)
  return texture
}

function concreteMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x8a8880, roughness: 0.82, metalness: 0.02 })
}

export class EnvironmentFeatures {
  readonly group = new THREE.Group()
  private readonly road: RoadPath
  private readonly riverGroups: THREE.Group[] = []
  private readonly waterMeshes: THREE.Mesh[] = []
  private readonly flyovers: THREE.Group[] = []
  private readonly waterNormal = makeRippleNormal()
  private waterEnabled = true

  constructor(road: RoadPath) {
    this.road = road
    const waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x234b59,
      roughness: 0.12,
      metalness: 0,
      normalMap: this.waterNormal,
      normalScale: new THREE.Vector2(0.07, 0.07),
      transparent: true,
      opacity: 0.84,
    })
    for (let i = 0; i < 2; i += 1) {
      const group = new THREE.Group()
      const water = new THREE.Mesh(new THREE.PlaneGeometry(92, 132, 1, 1), waterMaterial)
      water.rotation.x = -Math.PI / 2
      water.receiveShadow = true
      group.add(water)
      const concrete = concreteMaterial()
      for (const x of [-5.8, 5.8]) {
        for (const z of [-23, 23]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 4.3, 12), concrete)
          pillar.position.set(x, 1.65, z)
          pillar.castShadow = true
          pillar.receiveShadow = true
          group.add(pillar)
        }
      }
      this.riverGroups.push(group)
      this.waterMeshes.push(water)
      this.group.add(group)
    }

    for (let i = 0; i < 3; i += 1) {
      const group = new THREE.Group()
      const concrete = concreteMaterial()
      const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.75, 18), concrete)
      deck.position.y = 7.4
      deck.castShadow = true
      deck.receiveShadow = true
      group.add(deck)
      for (const x of [-6.3, 6.3]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 18), concrete)
        rail.position.set(x, 8.1, 0)
        rail.castShadow = true
        group.add(rail)
        for (const z of [-5.5, 5.5]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 7.2, 12), concrete)
          pillar.position.set(x * 1.15, 3.55, z)
          pillar.castShadow = true
          pillar.receiveShadow = true
          group.add(pillar)
        }
      }
      this.flyovers.push(group)
      this.group.add(group)
    }
  }

  setWaterEnabled(enabled: boolean): void {
    this.waterEnabled = enabled
  }

  private placeRoadAligned(group: THREE.Group, s: number, lateral: number, yOffset: number): void {
    const sample = this.road.sample(s)
    const normalX = -sample.tangentZ
    const normalZ = sample.tangentX
    group.position.set(sample.x + normalX * lateral, sample.y + yOffset, sample.z + normalZ * lateral)
    group.rotation.set(0, yawFromTangent(sample.tangentX, sample.tangentZ), 0)
  }

  update(playerS: number, dt: number): void {
    const riverSpacing = 3000
    const firstRiver = Math.floor((playerS - 500) / riverSpacing) * riverSpacing
    for (let i = 0; i < this.riverGroups.length; i += 1) {
      const s = firstRiver + i * riverSpacing
      const group = this.riverGroups[i]
      this.placeRoadAligned(group, s, 0, -3.85)
      group.visible = this.waterEnabled && s > 0 && s > playerS - 180 && s < playerS + 1100
    }
    if (this.waterEnabled) {
      this.waterNormal.offset.x += dt * 0.018
      this.waterNormal.offset.y += dt * 0.031
    }

    const flySpacing = 1800
    const firstFlyover = Math.floor((playerS - 500) / flySpacing) * flySpacing + 900
    for (let i = 0; i < this.flyovers.length; i += 1) {
      const s = firstFlyover + i * flySpacing
      const group = this.flyovers[i]
      this.placeRoadAligned(group, s, 0, 0)
      group.visible = this.hasFlyover(s) && s > playerS - 120 && s < playerS + 1000
    }
  }

  private hasFlyover(s: number) {
    const end = lengthMetres(route)
    return Math.abs(s-end/2)>170 && s < end-180
  }

  flyoverAmount(playerS: number, lateral: number): number {
    if (Math.abs(lateral) > 7) return 0
    const spacing = 1800
    const shifted = playerS - 900
    const nearest = Math.round(shifted / spacing) * spacing + 900
    const distance = Math.abs(playerS - nearest)
    if (!this.hasFlyover(nearest) || distance > 11) return 0
    return 1 - Math.max(0, distance - 7) / 4
  }
}
