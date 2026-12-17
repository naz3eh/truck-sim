import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { RoadTrees } from "./trees"
import { route } from "./routes"

// Intersect orthographic captures of the same tree. The four planes share a
// trunk axis, retain parallax at the shoulder and stay in one instanced draw.
function crown(size: number, views: number) {
  const slices = Array.from({ length: views }, (_, i) => {
    const slice = new THREE.PlaneGeometry(size, size)
    const uv = slice.attributes.uv
    const frame = i * 4 / views
    for (let j=0; j<uv.count; j++) {
      uv.setXY(j, (frame%2+.004+uv.getX(j)*.992)/2, (1-Math.floor(frame/2)+.004+uv.getY(j)*.992)/2)
    }
    return slice.translate(0,size*.485,0).rotateY(i*Math.PI/views)
  })
  return mergeGeometries(slices)
}

export function loadCanopies(trees: RoadTrees) {
  const loader = new THREE.TextureLoader()
  for (const id of [1,2]) {
    if (id === 2 && route.terrain !== "ghats") continue
    loader.load(`/textures/island_tree_0${id}.webp`, map => {
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      const material = new THREE.MeshLambertMaterial({
        map, side: THREE.DoubleSide, alphaTest: .32, color: 0xeeffce,
      })
      material.color.multiplyScalar(2.65)
      const replace = (mesh: THREE.InstancedMesh, size: number, views = 4) => {
        mesh.geometry.dispose()
        mesh.geometry = crown(size, views)
        mesh.material = material
        mesh.userData.skipGtao = true
      }
      if (id === 1) {
        replace(trees.neem,10)
        replace(trees.far,10,2)
      } else {
        replace(trees.painted,12)
        replace(trees.banyan,15)
      }
    })
  }
}
