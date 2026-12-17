import { weatherMap } from "./weatherMap"
declare const GPUBufferUsage: { STORAGE: number; COPY_SRC: number; COPY_DST: number; MAP_READ: number }
declare const GPUMapMode: { READ: number }

// One tileable field for sky, ground illumination and material wear. Precompute
// the expensive samples once so there is no WebGPU/WebGL transfer in the frame loop.
const shader = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> pixels: array<u32>;

fn hash(p: vec2u) -> f32 {
  var h = (p.x * 0x8da6b343u) ^ (p.y * 0xd8163841u);
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return f32(h ^ (h >> 16u)) / 4294967296.;
}

fn noise(uv: vec2f, period: u32) -> f32 {
  let p = fract(uv) * f32(period);
  let q = vec2u(floor(p));
  let mask = vec2u(period - 1u);
  let f = smoothstep(vec2f(0.),vec2f(1.),fract(p));
  let a = mix(hash(q & mask),hash((q+vec2u(1,0)) & mask),f.x);
  let b = mix(hash((q+vec2u(0,1)) & mask),hash((q+vec2u(1,1)) & mask),f.x);
  return mix(a,b,f.y);
}

fn density(uv: vec2f) -> f32 {
  var sum = 0.;
  var weight = .48;
  for (var i = 0u; i < 6u; i++) {
    sum += weight * noise(uv, 4u << i);
    weight *= .54;
  }
  return sum;
}

@compute @workgroup_size(8,8)
fn bake(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + .5) / 512.;
  let mass = density(uv);
  // Approximate optical depth along an oblique path through a thinning layer.
  var depth = 0.;
  for (var i = 1; i <= 6; i++) {
    let d = f32(i);
    depth += max(0.,density(uv + vec2f(.008,-.005)*d) - .36 - d*.018);
  }
  let light = exp(-depth * 1.7);
  let grit = .58*noise(uv,128u) + .42*hash(id.xy);
  let stains = .5*noise(uv,16u) + .3*noise(uv,32u) + .2*noise(uv,64u);
  pixels[id.y*512u + id.x] = pack4x8unorm(vec4f(smoothstep(.31,.72,mass),light,grit,stains));
}`

async function bake() {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter || adapter.info?.isFallbackAdapter) return false
  const device = await adapter.requestDevice()
  try {
    const pipeline = await device.createComputePipelineAsync({
      layout: "auto", compute: { module: device.createShaderModule({ code: shader }), entryPoint: "bake" },
    })
    const size = 512 * 512 * 4
    const output = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
    const read = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: output } }],
    }))
    pass.dispatchWorkgroups(64,64)
    pass.end()
    encoder.copyBufferToBuffer(output,0,read,0,size)
    device.queue.submit([encoder.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const data = new Uint8Array(read.getMappedRange()).slice()
    read.unmap()
    if (!data.some(Boolean)) return false
    weatherMap.dispose()
    weatherMap.image = { data, width: 512, height: 512 }
    weatherMap.needsUpdate = true
    return true
  } finally {
    device.destroy()
  }
}

let pending: Promise<boolean> | undefined
export function prepareWeather() {
  return pending ??= bake().catch(error => {
    console.warn("WebGPU weather unavailable, keeping the base textures", error)
    return false
  })
}
