import * as THREE from "three"

export const swayTimeUniform = { value: 0 }
export const swayStrengthUniform = { value: 1 }

export function applySway(material: THREE.Material | THREE.Material[]): void {
  const materials = Array.isArray(material) ? material : [material]
  for (const item of materials) {
    if (item.userData.swayPatched) continue
    item.userData.swayPatched = true
    item.onBeforeCompile = (shader) => {
      shader.uniforms.uSwayTime = swayTimeUniform
      shader.uniforms.uSwayStrength = swayStrengthUniform
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        `#include <common>
        uniform float uSwayTime;
        uniform float uSwayStrength;`
      )
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 swayWorldBase = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 swayWorldBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float swayHeight = clamp(position.y / 5.0, 0.0, 1.0);
        float swayWave = sin(uSwayTime * 1.35 + swayWorldBase.x * 0.13 + swayWorldBase.z * 0.07);
        transformed.x += swayWave * swayHeight * swayHeight * 0.12 * uSwayStrength;
        transformed.z += cos(uSwayTime * 1.1 + swayWorldBase.z * 0.11) * swayHeight * 0.05 * uSwayStrength;`
      )
    }
    item.needsUpdate = true
  }
}

export function setSwayEnabled(enabled: boolean): void {
  swayStrengthUniform.value = enabled ? 1 : 0
}

export function updateSwayTime(time: number): void {
  swayTimeUniform.value = time
}
