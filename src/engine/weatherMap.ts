import * as THREE from "three"

// Neutral texel keeps the same shaders and bindings on WebGL-only devices.
export const weatherMap = new THREE.DataTexture(new Uint8Array([0,128,128,128]),1,1)
weatherMap.wrapS = weatherMap.wrapT = THREE.RepeatWrapping
weatherMap.magFilter = THREE.LinearFilter
weatherMap.minFilter = THREE.LinearMipmapLinearFilter
weatherMap.generateMipmaps = true
weatherMap.needsUpdate = true
