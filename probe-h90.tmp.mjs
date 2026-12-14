import { chromium } from '@playwright/test'
const quality=process.argv[2]||'high'
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const messages=[];const errors=[]
page.on('console',m=>{messages.push([m.type(),m.text()]); if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>errors.push('PAGE '+e.message))
await page.goto(`http://localhost:4283/?quality=${quality}`,{waitUntil:'domcontentloaded'})
await page.getByRole('button',{name:'Start without music'}).click()
await page.waitForTimeout(12000)
const debug=await page.evaluate(()=>({passes:window.__H90__?.postPasses,pixelRatio:window.__H90__?.pixelRatio,propsLoaded:window.__H90__?.propsLoaded,propsFailed:window.__H90__?.propsFailed,particleCount:window.__H90__?.particleCount,fov:window.__H90__?.cameraFov,info:window.__H90__?.rendererInfo,time:window.__H90__?.timeOfDay}))
console.log(JSON.stringify({quality,debug,errors,messages:messages.slice(0,30)},null,2))
await page.screenshot({path:`/tmp/h90-${quality}.png`})
await browser.close()
