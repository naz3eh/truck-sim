import { sceneryRandom } from "./preset"
import * as THREE from "three"
import { hash2 } from "@/sim/random"
import type { RoadPath } from "@/sim/road"
import { livestock } from "./roadsideModels"
import { terrainOffset } from "./terrainHeight"

function yawFromTangent(tx: number, tz: number): number {
  return Math.atan2(-tx, -tz)
}

function makeBirdGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    -0.55, 0, 0, 0, 0.08, 0.1, 0, 0, 0,
    0, 0.08, 0.1, 0.55, 0, 0, 0, 0, 0,
  ], 3))
  geometry.computeVertexNormals()
  return geometry
}

interface AnimalSlot {
  s: number
  lateral: number
  type: number
  phase: number
  walking: boolean
}

export class AmbientLife {
  readonly group = new THREE.Group()
  private readonly road: RoadPath
  readonly birds: THREE.InstancedMesh
  private readonly birdData: Array<{ active: boolean; x: number; y: number; z: number; vx: number; phase: number }> = []
  private nextFlockAt = 8
  private elapsed = 0
  private readonly plane = new THREE.Group()
  private readonly contrail: THREE.Mesh
  private nextPlaneAt = 28
  private planeActive = false
  private readonly cowBodies: THREE.InstancedMesh
  private readonly goats = livestock(true)
  private readonly dogBodies: THREE.InstancedMesh
  private readonly peopleBodies: THREE.InstancedMesh
  private readonly legs: THREE.InstancedMesh
  private readonly animalSlots: AnimalSlot[] = []
  private animalCount = 12
  private readonly dummy = new THREE.Object3D()
  private animalsEnabled = true
  private birdsEnabled = true
  private planeEnabled = true

  constructor(road: RoadPath) {
    this.road = road
    this.birds = new THREE.InstancedMesh(makeBirdGeometry(), new THREE.MeshBasicMaterial({ color: 0x17191d, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }), 16)
    this.birds.frustumCulled = false
    this.group.add(this.birds)
    for (let i = 0; i < 16; i += 1) this.birdData.push({ active: false, x: 0, y: -1000, z: 0, vx: 0, phase: 0 })

    const planeMaterial = new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.38, metalness: 0.35 })
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 10, 10), planeMaterial)
    fuselage.rotation.z = Math.PI / 2
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 11), planeMaterial)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 4), planeMaterial)
    tail.position.x = 4.5
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.12), planeMaterial)
    fin.position.set(4.4, 1.0, 0)
    this.plane.add(fuselage, wing, tail, fin)
    const navMaterial = new THREE.MeshBasicMaterial({ color: 0xff3333 })
    const navLeft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), navMaterial)
    navLeft.position.set(0, 0, -5.5)
    const navRight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), new THREE.MeshBasicMaterial({ color: 0x33ff66 }))
    navRight.position.set(0, 0, 5.5)
    this.plane.add(navLeft, navRight)
    this.contrail = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 1.1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    )
    this.contrail.position.x = 66
    this.plane.add(this.contrail)
    this.plane.visible = false
    this.group.add(this.plane)

    this.cowBodies = livestock()
    this.group.add(this.goats)
    this.dogBodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.62, 3, 8), new THREE.MeshStandardMaterial({ color: 0x5b4733, roughness: 0.9 }), 6)
    this.peopleBodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.24, 1.05, 3, 8), new THREE.MeshStandardMaterial({ color: 0x315a78, roughness: 0.82 }), 6)
    this.legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.52, 0.07), new THREE.MeshStandardMaterial({ color: 0x2a211a, roughness: 0.9 }), 48)
    for (const mesh of [this.cowBodies, this.dogBodies, this.peopleBodies, this.legs]) {
      mesh.castShadow = true
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
  }

  setSwitches(animals: number, birds: boolean, plane: boolean): void {
    this.animalCount = animals
    this.animalsEnabled = animals > 0
    this.birdsEnabled = birds
    this.planeEnabled = plane
  }

  private spawnFlock(playerS: number): void {
    const count = 5 + Math.floor(sceneryRandom() * 5)
    const sample = this.road.sample(playerS + 180 + sceneryRandom() * 120)
    const height = sample.y + 40 + sceneryRandom() * 50
    const direction = sceneryRandom() < 0.5 ? -1 : 1
    for (let i = 0; i < count; i += 1) {
      const bird = this.birdData[i]
      bird.active = true
      bird.x = sample.x - direction * (75 + sceneryRandom() * 30)
      bird.y = height + (sceneryRandom() - 0.5) * 9
      bird.z = sample.z + (sceneryRandom() - 0.5) * 70
      bird.vx = direction * (9 + sceneryRandom() * 5)
      bird.phase = sceneryRandom() * Math.PI * 2
    }
  }

  private spawnPlane(playerS: number): void {
    const sample = this.road.sample(playerS + 420)
    this.plane.position.set(sample.x - 260, sample.y + 350, sample.z - 80)
    this.plane.rotation.set(0, 0.04, 0)
    this.planeActive = true
    this.plane.visible = true
  }

  private updateBirds(dt: number, playerS: number, visibility: number): void {
    if (this.birdsEnabled && visibility > 0.05 && this.elapsed >= this.nextFlockAt) {
      this.spawnFlock(playerS)
      this.nextFlockAt = this.elapsed + 20 + sceneryRandom() * 20
    }
    for (let i = 0; i < 16; i += 1) {
      const bird = this.birdData[i]
      if (bird.active) {
        bird.x += bird.vx * dt
        bird.y += Math.sin(this.elapsed * 1.7 + bird.phase) * dt * 1.2
        if (Math.abs(bird.x) > 180) bird.active = false
      }
      const flap = bird.active ? 0.72 + Math.sin(this.elapsed * 11 + bird.phase) * 0.32 : 0.0001
      this.dummy.position.set(bird.x, bird.active ? bird.y : -1000, bird.z)
      this.dummy.rotation.set(0, bird.vx > 0 ? Math.PI / 2 : -Math.PI / 2, 0)
      this.dummy.scale.set(1.4, flap, 1.4)
      this.dummy.updateMatrix()
      this.birds.setMatrixAt(i, this.dummy.matrix)
    }
    this.birds.instanceMatrix.needsUpdate = true
    ;(this.birds.material as THREE.MeshBasicMaterial).opacity = 0.72 * visibility
    this.birds.visible = this.birdsEnabled && visibility > 0.03
  }

  private updatePlane(dt: number, playerS: number, dayVisibility: number, nightBlend: number): void {
    if (this.planeEnabled && this.elapsed >= this.nextPlaneAt) {
      this.spawnPlane(playerS)
      this.nextPlaneAt = this.elapsed + 60 + sceneryRandom() * 30
    }
    if (this.planeActive) {
      this.plane.position.x += 72 * dt
      if (this.plane.position.x > 280) {
        this.planeActive = false
        this.plane.visible = false
      }
    }
    ;(this.contrail.material as THREE.MeshBasicMaterial).opacity = 0.3 * dayVisibility
    this.plane.traverse((object) => {
      if (object instanceof THREE.Mesh && object.geometry instanceof THREE.SphereGeometry) object.visible = nightBlend > 0.25 && Math.floor(this.elapsed * 2) % 2 === 0
    })
  }

  private ensureAnimalSlots(playerS: number): void {
    const baseSlot = Math.floor((playerS - 400) / 850)
    while (this.animalSlots.length < 8) {
      const index = this.animalSlots.length
      const slot = baseSlot + index
      this.animalSlots.push({
        s: slot * 850 + hash2(slot, 201) * 260,
        lateral: hash2(slot, 202) < 0.5 ? -10.5 - hash2(slot, 203) * 5 : 21 + hash2(slot, 204) * 5,
        type: slot % 3,
        phase: hash2(slot, 205) * Math.PI * 2,
        walking: hash2(slot, 206) < 0.45,
      })
    }
    while (this.animalSlots.length > 0 && this.animalSlots[0].s < playerS - 180) this.animalSlots.shift()
    while (this.animalSlots.length > 0 && this.animalSlots[this.animalSlots.length - 1].s < playerS + 900) {
      const slot = Math.floor(this.animalSlots[this.animalSlots.length - 1].s / 850) + 1
      this.animalSlots.push({
        s: slot * 850 + hash2(slot, 201) * 260,
        lateral: hash2(slot, 202) < 0.5 ? -10.5 - hash2(slot, 203) * 5 : 21 + hash2(slot, 204) * 5,
        type: slot % 3,
        phase: hash2(slot, 205) * Math.PI * 2,
        walking: hash2(slot, 206) < 0.45,
      })
    }
  }

  private placeAnimals(playerS: number): void {
    const herd = Math.floor((playerS + 4200) / 5000) * 5000 + 275
    this.goats.count = this.animalsEnabled && Math.abs(herd - playerS) < 400 ? 5 : 0
    for (let i = 0; i < this.goats.count; i++) {
      const s = herd + i * 1.7, x = -10 - i % 3
      const r = this.road.sample(s)
      this.dummy.position.set(r.x - x * r.tangentZ, r.y + terrainOffset(s, x), r.z + x * r.tangentX)
      this.dummy.rotation.set(0, i * 2, 0)
      this.dummy.scale.setScalar(0.55)
      this.dummy.updateMatrix()
      this.goats.setMatrixAt(i, this.dummy.matrix)
    }
    this.goats.instanceMatrix.needsUpdate = true
    let cow = 0
    let dog = 0
    let person = 0
    let legIndex = 0
    const count = Math.min(this.animalCount, this.animalSlots.length)
    for (let i = 0; i < count; i += 1) {
      const slot = this.animalSlots[i]
      const walk = slot.walking ? Math.sin(this.elapsed * 0.32 + slot.phase) * 4 : 0
      const sample = this.road.sample(slot.s + walk)
      const normalX = -sample.tangentZ
      const normalZ = sample.tangentX
      const x = sample.x + normalX * slot.lateral
      const z = sample.z + normalZ * slot.lateral
      const yaw = yawFromTangent(sample.tangentX, sample.tangentZ) + (slot.lateral < 0 ? Math.PI / 2 : -Math.PI / 2)
      const stride = slot.walking ? Math.sin(this.elapsed * (slot.type === 1 ? 6 : 3) + slot.phase) * 0.25 : 0
      const bodyY = sample.y + (slot.type === 0 ? terrainOffset(slot.s + walk, slot.lateral) : slot.type === 1 ? 0.42 : 0.98)
      this.dummy.position.set(x, bodyY, z)
      this.dummy.rotation.set(0, yaw, slot.type === 1 ? Math.PI / 2 : 0)
      this.dummy.scale.setScalar(slot.type === 0 ? 1 : slot.type === 1 ? 0.72 : 1)
      this.dummy.updateMatrix()
      if (slot.type === 0) {
        if (cow < 3) this.cowBodies.setMatrixAt(cow++, this.dummy.matrix)
        continue
      }
      if (slot.type === 1 && dog < 6) this.dogBodies.setMatrixAt(dog++, this.dummy.matrix)
      else if (slot.type === 2 && person < 6) this.peopleBodies.setMatrixAt(person++, this.dummy.matrix)
      const legCount = slot.type === 2 ? 2 : 4
      for (let leg = 0; leg < legCount && legIndex < 48; leg += 1) {
        const side = leg % 2 === 0 ? -1 : 1
        const end = leg < 2 ? -0.32 : 0.32
        const lx = x + Math.cos(yaw) * side * 0.18 + Math.sin(yaw) * end
        const lz = z - Math.sin(yaw) * side * 0.18 + Math.cos(yaw) * end
        this.dummy.position.set(lx, sample.y + 0.28, lz)
        this.dummy.rotation.set(stride * (leg % 2 === 0 ? 1 : -1), yaw, 0)
        this.dummy.scale.setScalar(slot.type === 1 ? 0.65 : 1)
        this.dummy.updateMatrix()
        this.legs.setMatrixAt(legIndex++, this.dummy.matrix)
      }
    }
    for (const [mesh, used] of [[this.cowBodies, cow], [this.dogBodies, dog], [this.peopleBodies, person]] as const) {
      mesh.count = used
      mesh.instanceMatrix.needsUpdate = true
      mesh.visible = this.animalsEnabled
    }
    for (let i = legIndex; i < 48; i += 1) {
      this.dummy.position.set(0, -1000, 0)
      this.dummy.scale.setScalar(0.0001)
      this.dummy.updateMatrix()
      this.legs.setMatrixAt(i, this.dummy.matrix)
    }
    this.legs.instanceMatrix.needsUpdate = true
    this.legs.visible = this.animalsEnabled
  }

  update(dt: number, playerS: number, dayBlend: number, goldenBlend: number, nightBlend: number): void {
    this.elapsed += dt
    const skyVisibility = Math.min(1, dayBlend + goldenBlend * 0.75)
    this.updateBirds(dt, playerS, skyVisibility)
    this.updatePlane(dt, playerS, dayBlend, nightBlend)
    this.ensureAnimalSlots(playerS)
    this.placeAnimals(playerS)
  }
}
