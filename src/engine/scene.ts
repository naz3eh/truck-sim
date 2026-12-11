import * as THREE from "three"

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
