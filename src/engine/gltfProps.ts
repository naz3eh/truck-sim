import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { applySway } from "./wind"

export interface InstancedPropSet {
  group: THREE.Group
  maxCount: number
  setInstance: (index: number, x: number, y: number, z: number, yaw: number, scale?: number) => void
  setCount: (count: number) => void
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

function dequantizedAttribute(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const itemSize = attribute.itemSize
  const array = new Float32Array(attribute.count * itemSize)
  for (let index = 0; index < attribute.count; index += 1) {
    array[index * itemSize] = attribute.getX(index)
    if (itemSize > 1) array[index * itemSize + 1] = attribute.getY(index)
    if (itemSize > 2) array[index * itemSize + 2] = attribute.getZ(index)
    if (itemSize > 3) array[index * itemSize + 3] = attribute.getW(index)
  }
  return new THREE.BufferAttribute(array, itemSize)
}

function bakeGeometry(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const baked = new THREE.BufferGeometry()
  if (geometry.index) baked.setIndex(geometry.index.clone())
  for (const name of Object.keys(geometry.attributes)) {
    baked.setAttribute(name, dequantizedAttribute(geometry.attributes[name]))
  }
  for (const group of geometry.groups) baked.addGroup(group.start, group.count, group.materialIndex)
  baked.applyMatrix4(matrix)
  return baked
}

export function buildInstances(scene: THREE.Object3D, maxCount: number, origin = new THREE.Vector3()): InstancedPropSet {
  scene.updateMatrixWorld(true)
  const group = new THREE.Group()
  const records: MeshRecord[] = []
  const dummy = new THREE.Object3D()
  const zero = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001)
  const originMatrix = new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z)
  const buckets = new Map<string, { material: THREE.Material | THREE.Material[]; geometries: THREE.BufferGeometry[]; shared: boolean }>()
  const instanceMatrix = new THREE.Matrix4()
  const worldMatrix = new THREE.Matrix4()

  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const material = object.material
    if (!Array.isArray(material) && material.transparent && /leaf|leaves|grass|shrub/i.test(material.name)) {
      material.alphaTest = Math.max(material.alphaTest, 0.32)
      material.transparent = false
      material.opacity = 1
      material.depthWrite = true
    }
    const key = Array.isArray(material) ? `array_${object.uuid}` : material.uuid
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { material, geometries: [], shared: !Array.isArray(material) }
      buckets.set(key, bucket)
    }
    const instanceCount = object instanceof THREE.InstancedMesh ? object.count : 1
    for (let index = 0; index < instanceCount; index += 1) {
      if (object instanceof THREE.InstancedMesh) {
        object.getMatrixAt(index, instanceMatrix)
        worldMatrix.copy(originMatrix).multiply(object.matrixWorld).multiply(instanceMatrix)
      } else {
        worldMatrix.copy(originMatrix).multiply(object.matrixWorld)
      }
      bucket.geometries.push(bakeGeometry(object.geometry, worldMatrix))
    }
  })

  for (const bucket of buckets.values()) {
    const geometry = bucket.shared && bucket.geometries.length > 1 ? mergeGeometries(bucket.geometries, false) : bucket.geometries[0]
    if (!geometry) continue
    if (!bucket.shared) for (const extra of bucket.geometries.slice(1)) extra.dispose()
    if (bucket.shared) for (const part of bucket.geometries) if (part !== geometry) part.dispose()
    const mesh = new THREE.InstancedMesh(geometry, bucket.material, maxCount)
    mesh.userData.h90GlbProp = true
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    for (let i = 0; i < maxCount; i += 1) mesh.setMatrixAt(i, zero)
    mesh.instanceMatrix.needsUpdate = true
    applySway(mesh.material)
    records.push({ mesh, localMatrix: new THREE.Matrix4() })
    group.add(mesh)
  }

  const scratch = new THREE.Matrix4()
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
        scratch.copy(dummy.matrix).multiply(record.localMatrix)
        record.mesh.setMatrixAt(index, scratch)
        record.mesh.instanceMatrix.needsUpdate = true
      }
    },
    setCount(count) {
      const active = Math.max(0, Math.min(maxCount, Math.floor(count)))
      for (const record of records) record.mesh.count = active
    },
    clear() {
      for (const record of records) {
        for (let i = 0; i < maxCount; i += 1) record.mesh.setMatrixAt(i, zero)
        record.mesh.instanceMatrix.needsUpdate = true
        record.mesh.count = 0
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
