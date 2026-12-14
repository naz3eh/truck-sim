import * as THREE from "three"
import { applySway } from "./wind"

export interface InstancedPropSet {
  group: THREE.Group
  maxCount: number
  setInstance: (index: number, x: number, y: number, z: number, yaw: number, scale?: number) => void
  clear: () => void
}

interface MeshRecord {
  mesh: THREE.InstancedMesh
  localMatrix: THREE.Matrix4
}

export async function loadPropSet(url: string): Promise<THREE.Group | null> {
  try {
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js")
    return await new Promise<THREE.Group | null>((resolve) => {
      const loader = new GLTFLoader()
      loader.register((parser) => {
        parser.textureLoader = new THREE.TextureLoader(parser.options.manager)
        return { name: "H90CSPTextureLoader" }
      })
      loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        () => resolve(null)
      )
    })
  } catch {
    return null
  }
}

export function buildInstances(scene: THREE.Object3D, maxCount: number, origin = new THREE.Vector3()): InstancedPropSet {
  scene.updateMatrixWorld(true)
  const group = new THREE.Group()
  const records: MeshRecord[] = []
  const dummy = new THREE.Object3D()
  const zero = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001)
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const material = object.material
    applySway(material)
    const mesh = new THREE.InstancedMesh(object.geometry, material, maxCount)
    mesh.userData.h90GlbProp = true
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    for (let i = 0; i < maxCount; i += 1) mesh.setMatrixAt(i, zero)
    mesh.instanceMatrix.needsUpdate = true
    const localMatrix = object.matrixWorld.clone()
    const originMatrix = new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z)
    localMatrix.premultiply(originMatrix)
    records.push({ mesh, localMatrix })
    group.add(mesh)
  })

  const instanceMatrix = new THREE.Matrix4()
  return {
    group,
    maxCount,
    setInstance(index, x, y, z, yaw, scale = 1) {
      if (index < 0 || index >= maxCount) return
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      for (const record of records) {
        instanceMatrix.copy(dummy.matrix).multiply(record.localMatrix)
        record.mesh.setMatrixAt(index, instanceMatrix)
        record.mesh.instanceMatrix.needsUpdate = true
      }
    },
    clear() {
      for (const record of records) {
        for (let i = 0; i < maxCount; i += 1) record.mesh.setMatrixAt(i, zero)
        record.mesh.instanceMatrix.needsUpdate = true
      }
    },
  }
}

export function extractNodesByPrefix(scene: THREE.Group, prefix: string): THREE.Group {
  const result = new THREE.Group()
  const children = [...scene.children]
  for (const child of children) {
    if (child.name.startsWith(prefix)) result.add(child)
  }
  return result
}

export function findNode(scene: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null
  scene.traverse((object) => {
    if (!found && object.name === name) found = object
  })
  return found
}
