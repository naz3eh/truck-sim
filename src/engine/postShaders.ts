export const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    strength: { value: 0 },
    cabMask: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float strength;
    uniform float cabMask;
    varying vec2 vUv;
    void main() {
      vec2 centre = vec2(0.5, 0.52);
      vec2 direction = vUv - centre;
      float radius = length(direction);
      float radial = smoothstep(0.25, 0.72, radius);
      float lowerMask = cabMask > 0.5 && vUv.y < 0.34 ? 1.0 / 3.0 : 1.0;
      vec2 offset = normalize(direction + vec2(0.00001)) * strength * radial * lowerMask;
      vec4 colour = texture2D(tDiffuse, vUv) * 0.24;
      colour += texture2D(tDiffuse, vUv - offset * 0.14) * 0.14;
      colour += texture2D(tDiffuse, vUv - offset * 0.28) * 0.12;
      colour += texture2D(tDiffuse, vUv - offset * 0.42) * 0.11;
      colour += texture2D(tDiffuse, vUv - offset * 0.56) * 0.11;
      colour += texture2D(tDiffuse, vUv - offset * 0.70) * 0.1;
      colour += texture2D(tDiffuse, vUv - offset * 0.84) * 0.09;
      colour += texture2D(tDiffuse, vUv - offset) * 0.09;
      gl_FragColor = colour;
    }
  `,
}

export const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.16 },
    grain: { value: 0.012 },
    wet: { value: 0 },
    seed: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float vignette;
    uniform float grain;
    uniform float wet;
    uniform float seed;
    varying vec2 vUv;
    float random(vec2 value) {
      return fract(sin(dot(value, vec2(12.9898, 78.233)) + seed) * 43758.5453);
    }
    void main() {
      vec2 centred = vUv - 0.5;
      float radius = length(centred);
      // Bounded local contrast keeps lane paint and distant signs crisp.
      vec2 px = 1.0 / vec2(textureSize(tDiffuse, 0));
      vec3 colour = texture2D(tDiffuse, vUv).rgb;
      vec3 surround = (texture2D(tDiffuse, vUv + vec2(px.x,0.)).rgb
                     + texture2D(tDiffuse, vUv - vec2(px.x,0.)).rgb
                     + texture2D(tDiffuse, vUv + vec2(0.,px.y)).rgb
                     + texture2D(tDiffuse, vUv - vec2(0.,px.y)).rgb) * .25;
      colour += clamp((colour - surround) * .24, -.025, .025);
      float shade = smoothstep(0.34, 0.78, radius);
      colour *= 1.0 - vignette * shade;
      float luminance = dot(colour, vec3(0.2126, 0.7152, 0.0722));
      vec3 cloudy = mix(colour,vec3(luminance),.23)*vec3(.91,.98,1.03);
      colour = mix(colour,cloudy,wet);
      float midTone = 1.0 - abs(luminance * 2.0 - 1.0);
      colour += (random(vUv * 913.0) - 0.5) * grain * (0.35 + midTone);
      gl_FragColor = vec4(colour, 1.0);
    }
  `,
}
