// Run after npm run build. Keep other browser tests idle during sampling.
import { chromium } from "playwright"
import { preview } from "vite"

const server = await preview({ preview: { host: "localhost", port: 4297 } })
let browser
try {
  browser = await chromium.launch({ args: process.platform === "darwin" ? ["--use-angle=metal"] : [] })
  for (const [name, query] of [
    ["rainy cab", ""],
    ["wet chase", "capture=1&captureSpeed=27"],
    ["dry golden", "time=golden&rain=0"],
  ]) {
    const page = await browser.newPage({ viewport: {width:1600,height:900}, deviceScaleFactor:1.5 })
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    page.on("console", message => { if (message.type()==="error") errors.push(message.text()) })
    await page.goto(server.resolvedUrls.local[0] + "?clean=1&quality=high&" + query)
    await page.getByText("Start without music").click()
    if (name === "wet chase") await page.keyboard.press("KeyC")
    await page.waitForTimeout(4200)
    await page.keyboard.down("ArrowUp")
    const stats = await page.evaluate(async () => {
      const frames = []
      await new Promise(resolve => requestAnimationFrame(function sample(now) {
        frames.push(now)
        if (now - frames[0] < 10000) requestAnimationFrame(sample)
        else resolve()
      }))
      const intervals = frames.slice(1).map((end,i) => end-frames[i]).sort((a,b)=>a-b)
      const canvas = document.querySelector("canvas.game-canvas")
      return {
        renderer:canvas.dataset.renderer, width:canvas.width, height:canvas.height,
        fps:1000*intervals.length/(frames.at(-1)-frames[0]),
        p95ms:intervals[Math.floor(.95*intervals.length)],
        over24ms:intervals.filter(ms=>ms>24).length,
      }
    })
    console.log(name, stats)
    await page.close()
    if (errors.length) throw new Error(errors.join("\n"))
  }
} finally {
  await browser?.close()
  server.httpServer.close()
}
