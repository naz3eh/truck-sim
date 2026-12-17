// Render the prepared CC0 source meshes offline. No source geometry is shipped.
import { chromium } from "playwright"
import { readFile, writeFile } from "node:fs/promises"

const browser = await chromium.launch({ args: ["--use-angle=metal"] })
try {
  for (const name of ["island_tree_01", "island_tree_02"]) {
    const page = await browser.newPage()
    await page.route("http://local.test/**", async route => {
      const file = new URL(route.request().url()).pathname.slice(1)
      if (!file) return route.fulfill({contentType:"text/html",body:
        '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'})
      if (!file.startsWith("node_modules/three/") && !file.startsWith("model-src/"+name+"/")) return route.abort()
      return route.fulfill({ body: await readFile(file), contentType: file.endsWith(".js") ? "text/javascript" : "application/octet-stream" })
    })
    await page.goto("http://local.test/")
    const data = await page.evaluate(async id => {
      const T = await import("three")
      const { GLTFLoader } = await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js")
      const { scene } = await new GLTFLoader().loadAsync("/model-src/"+id+"/"+id+".prepared.gltf")
      scene.traverse(obj => {
        if (!obj.isMesh) return
        obj.material.side = T.DoubleSide
        obj.material.transparent = false
        obj.material.alphaTest = .4
        obj.receiveShadow = obj.castShadow = true
      })
      const renderer = new T.WebGLRenderer({alpha:true, antialias:true})
      renderer.setSize(1024,1024)
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      const box = new T.Box3().setFromObject(scene)
      const c = box.getCenter(new T.Vector3())
      const size = box.getSize(new T.Vector3())
      const r = Math.max(size.x,size.z,size.y)*.54
      const light = new T.DirectionalLight(0xfff4df, 2.2)
      light.position.copy(c).add(new T.Vector3(r,3*r,r))
      light.target.position.copy(c)
      light.castShadow = true
      light.shadow.mapSize.set(2048,2048)
      Object.assign(light.shadow.camera,{left:-r,right:r,top:r,bottom:-r,far:6*r})
      light.shadow.camera.updateProjectionMatrix()
      light.shadow.normalBias = .01
      scene.add(light,light.target,new T.HemisphereLight(0xe5f3ff,0xb4ad91,2.1))
      const camera = new T.OrthographicCamera(-r,r,r,-r,.01,8*r)
      const atlas = document.createElement("canvas")
      atlas.width = atlas.height = 1536
      const pen = atlas.getContext("2d")
      for (let i=0;i<4;i++) {
        const a=i*Math.PI/4
        camera.position.set(c.x+Math.sin(a)*4*r,box.min.y+r,c.z+Math.cos(a)*4*r)
        camera.lookAt(c.x,box.min.y+r,c.z)
        renderer.render(scene,camera)
        pen.drawImage(renderer.domElement,i%2*768,Math.floor(i/2)*768,768,768)
      }
      return atlas.toDataURL("image/webp",.88).split(",")[1]
    }, name)
    await writeFile("public/textures/"+name+".webp",Buffer.from(data,"base64"))
    console.log(name, data.length)
    await page.close()
  }
} finally { await browser.close() }
