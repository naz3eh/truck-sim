import * as THREE from "three"
import { PaintedParts } from "./cabTrim"
import { weatherMap } from "./weatherMap"

const steel = 0x777675
const iron = 0x242324
const alloy = 0xbfb8a6
const ochre = 0xeaa22f

function freight(parts: PaintedParts) {
  // Ladder frame, differential, tank straps and rear underride guard.
  parts.box(2.38,.16,.18,iron,0,.48,2.6)
  parts.add(new THREE.SphereGeometry(.24,10,6),iron,0,.48,2.6)
  parts.box(2.65,.19,.14,iron,0,.47,4.17)
  parts.box(2.83,.13,.16,steel,0,.83,4.22)
  parts.box(.62,.175,.024,ochre,0,.83,4.311)
  for (const side of [-1,1]) {
    parts.box(.18,.26,8.12,iron,side*.66,.72,-.13)
    parts.box(.16,.44,.12,steel,side*.66,.68,4.08)
    parts.box(.9,.065,.015,0xe7dcc2,side*.74,.48,4.25)
    parts.box(.22,.075,.018,0xba2820,side*1.09,.48,4.26)
    parts.box(.118,2.54,.106,0x533229,side*1.335,2.19,4.24)
    parts.box(.036,2.42,.04,alloy,side*1.32,2.2,4.303)
    for (const y of [1.18,2.47,3.27]) {
      parts.box(.24,.089,.076,steel,side*1.27,y,4.32)
      parts.box(.044,.046,.022,alloy,side*1.22,y,4.364)
    }
    parts.box(.31,.12,.058,iron,side*1.12,3.38,4.26)
    parts.box(.24,.067,.022,0xe64517,side*1.12,3.38,4.30)
    parts.box(.07,.47,.28,iron,side*1.57,2.12,-5.19)
    parts.box(.36,.04,.04,alloy,side*1.43,2.27,-5.19)
    parts.box(.035,.74,1.4,0x192831,side*1.293,2.05,-4.58)
    parts.box(.044,.73,.052,iron,side*1.31,2.05,-4.97)
    for (let i=0;i<9;i++) {
      const z = -2.8 + i*.86
      parts.box(.066,2.64,.075,0x6c422a,side*1.416,2.18,z)
      parts.box(.026,.36,.055,0x34291e,side*1.448,3.61,z)
    }
    if (side===1) for (let i=0;i<9;i++) {
      for (const half of [-1,1]) {
        parts.add(new THREE.BoxGeometry(1.53,.028,.038).rotateZ(-half*.126),
          0x382c21,half*.74,3.85,-2.79+i*.86)
      }
    }
    for (const y of [1,2.64,3.46]) parts.box(.075,.076,7.15,steel,side*1.419,y,.65)
    for (let i=0;i<4;i++) {
      const strap = new THREE.BoxGeometry(.031,.89,.033)
      parts.add(strap.rotateZ(side*(i%2 ? -.52 : .52)),0x40301e,side*(.22+i*.31),3.17,4.276)
    }
  }
  parts.box(2.8,.072,.095,0x58351b,0,2.62,4.263)
  parts.box(2.7,.064,.084,steel,0,1.221,4.28)
  parts.box(2.52,.08,.41,0x553325,0,2.56,-5.55)
  parts.box(.061,.86,.045,iron,0,2.03,-5.564)
  parts.box(1.24,.46,.056,iron,0,1.18,-5.6)
}

function trim(role: string) {
  const parts = new PaintedParts()
  if (role === "bus") {
    for (const side of [-1,1]) {
      parts.box(.04,.05,10.5,alloy,side*1.29,1.33,0)
      parts.box(.06,.05,10.4,iron,side*1.29,.6,0)
      for (let i=0;i<9;i++) parts.box(.05,.79,.06,iron,side*1.29,2.1,i-4)
      parts.box(.052,2.2,.046,steel,.82+side*.24,1.95,5.51)
    }
    for (let i=0;i<8;i++) parts.box(.46,.03,.038,steel,.82,1+i*.27,5.53)
    parts.box(2.36,.65,.048,0x253446,0,2.11,5.426)
    parts.box(2.42,.15,.13,iron,0,.51,5.39)
  } else if (role === "car") {
    parts.box(1.7,.11,.12,iron,0,.48,2.02)
    parts.box(.46,.125,.025,0xf2e4c5,0,.695,2.063)
    parts.box(1.22,.15,.1,iron,0,.6,-2.058)
    for (const side of [-1,1]) {
      parts.box(.032,.06,3.7,iron,side*.914,.66,0)
      parts.box(.03,.05,.19,alloy,side*.916,.87,.14)
    }
  } else freight(parts)
  const mesh = parts.mesh()
  if (role === "freight") {
    // Reserve the left edge of the atlas as white for unlabelled fittings.
    const canvas = document.createElement("canvas")
    canvas.width = 512
    canvas.height = 128
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = "#fff"
    ctx.fillRect(0,0,512,128)
    ctx.fillStyle = "#151410"
    ctx.font = "bold 84px monospace"
    ctx.textAlign = "center"
    ctx.fillText("H90 1996",288,96,416)
    const { position, uv } = mesh.geometry.attributes
    for (let i=0;i<position.count;i++) {
      const x=position.getX(i), y=position.getY(i)
      if (Math.abs(x)<.32 && Math.abs(y-.83)<.09 && position.getZ(i)>4.32) {
        uv.setXY(i,.5625+x/.62*.875,.5+(y-.83)/.175)
      } else uv.setXY(i,.04,.5)
    }
    mesh.material.map = new THREE.CanvasTexture(canvas)
    mesh.material.map.colorSpace = THREE.SRGBColorSpace
  }
  mesh.material.metalness = .36
  mesh.material.roughness = .48
  mesh.receiveShadow = true
  return mesh
}

// One shared tensioned cover. Outer rows turn down over the load, and
// every fourth longitudinal row sits under a lashing on the side rails.
function cargoCover() {
  const cloth = new THREE.PlaneGeometry(1,1,18,36)
  const { position, uv } = cloth.attributes
  const colors = []
  for (let i=0; i<position.count; i++) {
    const col = Math.abs(i%19-9)
    const row = Math.floor(i/19)-18
    const x = Math.sign(i%19-9)*Math.min(1.47,col*.181)
    const z = Math.sign(row)*Math.min(3.64,Math.abs(row)*.215)
    const hem = col===9 || Math.abs(row)===18
    const tension = Math.sin(row*Math.PI/4)**2
    const pleat = Math.sin(17*x+3*z)*Math.cos(9*z-x)
    const y = hem ? -.19+.037*pleat : .12+.18*(1-(x/1.46)**2)+tension*(.058+.027*pleat)
    position.setXYZ(i,x,y,z)
    uv.setXY(i,(i%19)/6,-row/6)
    const shade = hem ? .51 : .76+.22*tension+.06*pleat
    colors.push(shade,shade,shade)
  }
  cloth.setAttribute("color",new THREE.Float32BufferAttribute(colors,3))
  cloth.computeVertexNormals()
  return cloth
}

// Shared geometry and material, only drawn with the existing close vehicle LOD.
export function fitCoachwork(vehicles: THREE.Group[], detailed=true) {
  const cover = cargoCover()
  const fabric = new THREE.MeshStandardMaterial({color:0x736942, vertexColors:true, roughness:.89})
  if (detailed) new THREE.TextureLoader().load("/textures/weave.webp", map=>{
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.anisotropy = 4
    fabric.normalScale.setScalar(.48)
    fabric.normalMap = map
    fabric.needsUpdate = true
  })
  const models = new Map<string, THREE.Mesh>()
  for (const vehicle of vehicles) {
    const role = vehicle.userData.role
    const type = role === "car" || role === "bus" ? role : "freight"
    if (!models.has(type)) models.set(type,trim(type))
    vehicle.add(models.get(type)!.clone())
    if (type !== "freight") continue
    const tarp = vehicle.getObjectByName("tarpaulin")
    if (tarp instanceof THREE.Mesh) {
      tarp.geometry = cover
      tarp.material = fabric
    }
    for (const part of vehicle.children) {
      if (!(part instanceof THREE.Mesh) || !part.material.map || part.material.transparent) continue
      const material: THREE.MeshStandardMaterial = part.material
      material.onBeforeCompile = shader => {
        shader.uniforms.patina = { value: weatherMap }
        shader.fragmentShader = "uniform sampler2D patina;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          vec4 grit = texture2D(patina, vMapUv * vec2(2.,.64));
          float mud = pow(1.-clamp(vMapUv.y,0.,1.),4.)*(.18+.32*grit.a);
          diffuseColor.rgb = mix(diffuseColor.rgb*(.88+.24*grit.b),vec3(.128,.077,.035),mud);
        `)
      }
      material.needsUpdate = true
    }
  }
}
