import * as THREE from "three"

// A hand follows the rim until it reaches its travel limit. Stagger the
// return strokes so the other hand remains planted during a long turn.
export function gripPose(turn: number, side: number) {
  const direction = Math.sign(turn)
  const phase = Math.abs(turn) + (side === direction ? .18 : -.24)
  const cycle = Math.max(0, Math.floor(phase / .84))
  const t = THREE.MathUtils.smoothstep(phase - cycle * .84, .5, .84)
  return {
    rotation: turn - direction * .84 * (cycle + t),
    lift: .048 * Math.sin(t * Math.PI),
  }
}

// Cross sections in millimetres along the hand. The first axis follows
// the rim, the second points outwards and the third faces the driver.
type Section = [number, number, number, number, number, number?]

export function driverHands(wheel: THREE.Group) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const joints: number[] = [], weights: number[] = []
  const bones = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()]
  const zAxis = new THREE.Vector3(0, 0, 1)
  const skin = 0x83452c
  for (const side of [-1, 1]) {
    const joint = side < 0 ? 1 : 2
    const angle = -side * .82
    const transform = (x: number, y: number, z: number) =>
      new THREE.Vector3(side*x, 250+y, z).applyAxisAngle(zAxis, angle).multiplyScalar(.001)

    function loft(sections: Section[], tint: number, segments = 12) {
      const centers = sections.map(([x,y,z]) => new THREE.Vector3(x,y,z))
      const color = new THREE.Color(tint)
      for (let i=0; i<sections.length; i++) {
        const tangent = centers[Math.min(i+1,centers.length-1)].clone().sub(centers[Math.max(i-1,0)]).normalize()
        const across = new THREE.Vector3(1,0,0)
        across.addScaledVector(tangent,-tangent.x).normalize()
        const normal = tangent.clone().cross(across)
        const [,,,width,depth,follow=1] = sections[i]
        const start = positions.length/3
        for (let k=0;k<segments;k++) {
          const a = k*2*Math.PI/segments
          const p = centers[i].clone().addScaledVector(across,width*Math.cos(a)).addScaledVector(normal,depth*Math.sin(a))
          const point = transform(p.x,p.y,p.z)
          positions.push(point.x,point.y,point.z)
          const occlusion = THREE.MathUtils.smoothstep(Math.hypot(p.y,p.z),19,47)
          const fold = tint===0x344b5c ? .085*Math.sin(6*a+i*1.7) : 0
          const tendon = tint===skin && width>33 ? .065*Math.sin(11*a+i*.3) : 0
          const shade = .51+.44*occlusion+.025*Math.sin(5*a+i)+fold+tendon
          colors.push(color.r*shade,color.g*shade,color.b*shade)
          joints.push(joint,0,0,0)
          weights.push(follow,1-follow,0,0)
          if (!i) continue
          const u=start+k, v=start+(k+1)%segments
          const [l,r] = side===1 ? [u,v] : [v,u]
          indices.push(l-segments,r-segments,l,r-segments,r,l)
        }
      }
    }

    // Shirt sleeve and turned cuff blend into the fixed elbow.
    loft([[690,-636,425,83,79,0],[483,-425,330,76,72,0],
      [315,-273,264,70,65,.14],[236,-213,215,67,64,.26],
      [206,-199,206,65,58,.32],[190,-194,201,72,65,.36],
      [176,-185,190,61,60,.42],[147,-164,173,59,54,.51],
      [137,-159,169,63,58,.54],[126,-151,159,55,55,.58],
      [111,-140,148,60,58,.64],[104,-131,139,53,51,.69],[82,-108,119,51,49,.79]],0x344b5c,18)
    loft([[95,-124,132,54,53,.72],[84,-111,121,53,51,.78],[80,-106,118,52,50,.8],
      [79,-105,117,35,33,.8]],0x58768b,18)
    loft([[87,-115,127,45,42,.76],[61,-86,98,39,35,.88],[39,-62,77,35,29,.97],
      [30,-50,67,34,27],[19,-38,56,37,25],[10,-23,47,44,24],
      [4,-7,40,47,21],[1,8,36,46,18],[0,18,32,39,12],[0,23,29,26,5]],skin,24)
    if (side > 0) {
      for (let i=0;i<3;i++) {
        const band: Section[] = []
        for (const t of [-1,0,1]) {
          const d = i*4 + t*1.9
          band.push([43+d,-66-d,81+d,38-t*t,32-t*t,.95])
        }
        loft(band, i===1 ? 0xdd8b26 : 0x921e1a,20)
      }
    }
    for (let f=0;f<4;f++) {
      const x = (f-1.5)*22
      const r = [11.7,12,11.3,9.6][f]
      const offset = [0,2,0,-5][f]
      const bend = -x*x/500
      loft([[x,1+bend,38,r,r],[x,13+bend,34+offset,r*1.06,r*1.19],
        [x,21+bend,28+offset,r,r*1.08],[x,28+bend,16,r*.94,r*.93],
        [x,31+bend,6,r,r],[x,30+bend,-4,r*.92,r*.91],
        [x,24+bend,-18,r*.91,r*.91],[x,14+bend,-26,r*.9,r*.9],
        [x,1+bend,-30,r*.82,r*.79],[x,-6+bend,-28,1,1]],skin)
    }
    loft([[-7,-30,44,22,19],[-21,-29,38,20,18],[-35,-27,29,16,15],
      [-46,-22,22,14,14],[-54,-11,21,12,12],[-59,-1,24,11,11],
      [-61,5,25,8,8],[-61,8,25,1,1]],0x955337)
    loft([[-56,-11,32,4,1],[-58,-8,34,7,1.4],[-60,1,34,6,1.6],[-61,3,33,3,1]],0xc57a5e)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3))
  geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(joints,4))
  geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const hands = new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.71}))
  hands.add(...bones)
  hands.bind(new THREE.Skeleton(bones))
  hands.position.copy(wheel.position)
  hands.rotation.x = wheel.rotation.x
  hands.frustumCulled = false
  hands.userData.mirrorHidden = true
  wheel.parent!.add(hands)
  return () => {
    for (let i=1;i<=2;i++) {
      const pose = gripPose(wheel.rotation.z, i===1 ? -1 : 1)
      bones[i].rotation.z = pose.rotation
      bones[i].position.z = pose.lift
    }
  }
}
