import { KANNADA_TRACKS, MARATHI_TRACKS } from "../../src/radio/playlists.ts"
import { TRACKS } from "../../src/radio/tracks.ts"
import { readFileSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

interface DebugSnapshot {
  routeId: string
  remainingKm: number
  routeProgress: number
  arrived: boolean
  elapsedTripSeconds: number
  teleportToKm(km:number): void
  speedKmh: number
  distance: number
  lateralOffset: number
  headingOffset: number
  laneAssist: boolean
  timeOfDay: string
  indicator: string
  cruiseTarget: number
  rainDropCount: number
  wiperAngle: number
  mirrorFrames: { left: number; right: number }
  radioVideoId: string
  radioState: { status: string }
  hornType: string
  hornChanges: number
  hornIds: string[]
  hornSources: number
  postPasses: string[]
  pixelRatio: number
  propsLoaded: number
  propsFailed: number
  particleCount: number
  cameraFov: number
  photoMode: boolean
  teleportLateral(x: number): void
  advance(metres: number): { distance: number; steps: number }
  setThrottle(active: boolean): void
}

function debug(page: Page): Promise<DebugSnapshot> {
  return page.evaluate(() => (window as unknown as { __H90__: DebugSnapshot }).__H90__)
}

const youtubeStub = `
class FakePlayer {
  constructor(element, options) {
    this.options = options
    window.failUpload = () => options.events.onError({data: 101})
    window.uploads = []
    this.videoId = ""
    const iframe = document.createElement("iframe")
    iframe.width = String(options.width)
    iframe.height = String(options.height)
    iframe.title = "Fake YouTube player"
    element.appendChild(iframe)
    setTimeout(() => options.events.onReady(), 20)
  }
  emit(data, delay) { setTimeout(() => this.options.events.onStateChange({ data }), delay) }
  loadVideoById(videoId) { window.uploads.push(videoId); this.videoId = videoId; this.emit(5, 10); this.emit(3, 30); this.emit(1, 60) }
  playVideo() { this.emit(1, 10) }
  pauseVideo() { this.emit(2, 10) }
  mute() {}
  unMute() {}
  setVolume(volume) { this.volume = volume }
  destroy() {}
}
window.YT = { Player: FakePlayer, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } }
if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady()
`

async function stubYouTube(page: Page): Promise<void> {
  await page.route("https://www.youtube.com/iframe_api", async (route) => {
    await route.fulfill({ contentType: "application/javascript", body: youtubeStub })
  })
}

async function startWithoutMusic(page: Page, url: string): Promise<void> {
  await page.goto(url)
  await page.getByRole("button", { name: "Start without music" }).click()
}

function watchConsole(page: Page): { errors: string[]; feedbackLoops: string[] } {
  const errors: string[] = []
  const feedbackLoops: string[] = []
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
    if (/feedback loop formed between framebuffer and active texture/i.test(message.text())) feedbackLoops.push(message.text())
  })
  return { errors, feedbackLoops }
}

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error
  })
})

test("start menu opens, controls expand, and the truck drives", async ({ page }) => {
  await page.goto("/?quality=low")
  await expect(page.getByTestId("start-panel")).toBeVisible()
  await expect(page.getByRole("button", { name: /start game/i })).toBeVisible()

  await page.getByRole("button", { name: "Controls" }).click()
  await expect(page.getByText("throttle and brake")).toBeVisible()

  await page.getByRole("button", { name: "Start without music" }).click()
  await expect(page.getByTestId("start-panel")).toBeHidden()
  await expect(page.getByLabel("Driver's view of an Indian highway")).toBeVisible()

  const before = (await debug(page)).distance
  await page.keyboard.down("ArrowUp")
  try {
    await expect.poll(async () => (await debug(page)).speedKmh, { timeout: 30000 }).toBeGreaterThan(1)
  } finally {
    await page.keyboard.up("ArrowUp")
  }
  const after = await debug(page)
  expect(after.distance).toBeGreaterThan(before)
})

test("steering keys move the nose and lateral offset in the correct directions", async ({ page }) => {
  const advance = (metres: number) => page.evaluate((value) => (window as unknown as { __H90__: DebugSnapshot }).__H90__.advance(value), metres)
  const cases = [
    { key: "ArrowRight", direction: 1 },
    { key: "KeyD", direction: 1 },
    { key: "ArrowLeft", direction: -1 },
    { key: "KeyA", direction: -1 },
  ] as const
  for (const item of cases) {
    await startWithoutMusic(page, "/?quality=low")
    await page.keyboard.down("ArrowUp")
    await advance(35)
    await page.keyboard.up("ArrowUp")
    const before = await debug(page)
    await page.keyboard.down(item.key)
    await advance(12)
    await page.keyboard.up(item.key)
    await page.waitForTimeout(350)
    const after = await debug(page)
    if (item.direction > 0) {
      expect(after.lateralOffset).toBeGreaterThan(before.lateralOffset)
      expect(after.headingOffset).toBeLessThan(0)
    } else {
      expect(after.lateralOffset).toBeLessThan(before.lateralOffset)
      expect(after.headingOffset).toBeGreaterThan(0)
    }
  }
})

test("time of day defaults to day and N cycles golden night day", async ({ page }) => {
  await startWithoutMusic(page, "/?quality=low")
  expect((await debug(page)).timeOfDay).toBe("day")
  await page.keyboard.press("KeyN")
  expect((await debug(page)).timeOfDay).toBe("golden")
  await page.keyboard.press("KeyN")
  expect((await debug(page)).timeOfDay).toBe("night")
  await page.keyboard.press("KeyN")
  expect((await debug(page)).timeOfDay).toBe("day")
})

test("rain, wipers, key hints, camera, and pause controls respond", async ({ page }) => {
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: "Start without music" }).click()

  await page.keyboard.press("KeyR")
  await expect.poll(async () => (await debug(page)).rainDropCount).toBeGreaterThan(0)
  await page.keyboard.press("KeyW")
  const firstAngle = (await debug(page)).wiperAngle
  await expect.poll(async () => (await debug(page)).wiperAngle, { timeout: 8000 }).not.toBe(firstAngle)

  await page.keyboard.press("Slash")
  await expect(page.getByTestId("key-hints")).toBeVisible()
  await page.keyboard.press("KeyC")
  await expect(page.getByLabel("Camera chase")).toBeVisible()
  await page.keyboard.press("KeyC")

  await page.keyboard.press("Escape")
  await expect(page.getByTestId("pause-screen")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("pause-screen")).toBeHidden()
})

test("radio plays in an offscreen player with a compact music popup", async ({ page }) => {
  await stubYouTube(page)
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: /start game/i }).click()
  await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")

  const shell = page.getByTestId("radio-player-shell")
  const popup = page.getByTestId("music-popup")
  await expect(popup).toBeVisible()
  const shellBox = await shell.boundingBox()
  const popupBox = await popup.boundingBox()
  expect(shellBox).not.toBeNull()
  expect(popupBox).not.toBeNull()
  expect((shellBox?.x ?? 0) + (shellBox?.width ?? 0)).toBeLessThan(0)
  expect(popupBox?.x ?? -1).toBeGreaterThanOrEqual(0)
  expect(popupBox?.width ?? 500).toBeLessThan(340)

  const firstVideo = (await debug(page)).radioVideoId
  await page.getByRole("button", { name: "Next song" }).click()
  await expect.poll(async () => (await debug(page)).radioVideoId).not.toBe(firstVideo)

  await page.getByRole("button", { name: "Hide music controls" }).click()
  const collapsed = page.getByRole("button", { name: "Show music controls" })
  await expect(collapsed).toBeVisible()
  await collapsed.click()
  await expect(popup).toBeVisible()
})

test("clean mode hides HUD chrome while keeping the scene and music popup", async ({ page }) => {
  await stubYouTube(page)
  await page.goto("/?quality=low&clean=1")
  await page.getByRole("button", { name: /start game/i }).click()
  await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")
  await expect(page.locator(".key-pill")).toBeHidden()
  await expect(page.locator(".trip-counter")).toBeHidden()
  await expect(page.locator(".quick-toggles")).toBeHidden()
  await expect(page.locator(".mix-link")).toBeHidden()
  await expect(page.getByLabel("Driver's view of an Indian highway")).toBeVisible()
  await expect(page.getByTestId("music-popup")).toBeVisible()
})

test("hidden player is offscreen and never keyboard focusable", async ({ page }) => {
  await stubYouTube(page)
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: /start game/i }).click()
  await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")
  const box = await page.getByTestId("radio-player-shell").boundingBox()
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(0)
  await expect(page.locator("[data-testid=radio-player] iframe")).toHaveAttribute("tabindex", "-1")
  for (let i = 0; i < 15; i += 1) {
    await page.keyboard.press("Tab")
    const inside = await page.evaluate(() => document.activeElement?.closest(".radio-player-shell") !== null)
    expect(inside).toBe(false)
  }
})

test("J cycles all eight horn voices", async ({ page }) => {
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: "Start without music" }).click()
  expect((await debug(page)).hornType).toBe("windtone")
  for (const horn of ["megasonic", "air", "musical", "bus", "city", "bulb", "deep", "windtone"]) {
    await page.keyboard.press("KeyJ")
    await expect.poll(async () => (await debug(page)).hornType).toBe(horn)
  }
  expect((await debug(page)).hornChanges).toBe(8)
})

test("direct horns release their scheduled sources and obey master mute", async ({ page }) => {
  await startWithoutMusic(page, "/?quality=low")
  const ids = (await debug(page)).hornIds
  expect(ids).toEqual(["air", "bus", "musical", "city", "bulb", "deep"])
  for (const [i, id] of ids.entries()) {
    await page.keyboard.press(`Digit${i + 1}`)
    expect((await debug(page)).hornType).toBe(id)
    await page.keyboard.down("h")
    expect((await debug(page)).hornSources).toBeGreaterThan(0)
    await page.keyboard.up("h")
    await expect.poll(async () => (await debug(page)).hornSources).toBe(0)
  }
  await page.keyboard.press("Shift+KeyM")
  await page.keyboard.down("h")
  expect((await debug(page)).hornSources).toBe(0)
  await page.keyboard.up("h")
})

test("WebGL post-processing pass sets and pixel ratios match the quality tiers", async ({ page }) => {
  const cases = [
    { quality: "high", includes: ["gtao", "bloom", "output", "smaa", "finish"], excludes: ["motionBlur", "dof"], min: 1, max: 1.5 },
    { quality: "medium", includes: ["output", "smaa", "finish"], excludes: ["gtao", "bloom", "motionBlur", "dof"], min: 1, max: 1 },
    { quality: "low", includes: [], excludes: ["gtao", "rain", "bloom", "motionBlur", "dof", "smaa", "finish"], min: 0.75, max: 0.75 },
  ] as const
  for (const item of cases) {
    await startWithoutMusic(page, `/?webgpu=0&quality=${item.quality}`)
    await expect.poll(async () => (await debug(page)).postPasses.length, { timeout: 30000 }).toBeGreaterThan(1)
    const snapshot = await debug(page)
    for (const pass of item.includes) expect(snapshot.postPasses).toContain(pass)
    for (const pass of item.excludes) expect(snapshot.postPasses).not.toContain(pass)
    if (item.quality === "low") expect(snapshot.postPasses).toEqual(["render", "output"])
    expect(snapshot.pixelRatio).toBeGreaterThanOrEqual(item.min)
    expect(snapshot.pixelRatio).toBeLessThanOrEqual(item.max)
  }
  await startWithoutMusic(page, "/?webgpu=0&quality=high&photo=1")
  await expect.poll(async () => (await debug(page)).postPasses, { timeout: 30000 }).toContain("dof")
  expect((await debug(page)).photoMode).toBe(true)
})

test("high and medium quality produce no console errors or mirror feedback loops", async ({ page }) => {
  for (const quality of ["high", "medium"] as const) {
    const seen = watchConsole(page)
    await startWithoutMusic(page, `/?quality=${quality}`)
    await page.keyboard.down("ArrowUp")
    await page.waitForTimeout(5000)
    await page.keyboard.up("ArrowUp")
    expect(seen.errors).toEqual([])
    expect(seen.feedbackLoops).toEqual([])
    page.removeAllListeners("console")
  }
})

test("GLB props load one set at a time on high and failures keep procedural fallbacks", async ({ page }) => {
  const seen = watchConsole(page)
  await startWithoutMusic(page, "/?quality=high")
  await expect.poll(async () => (await debug(page)).propsLoaded, { timeout: 60000 }).toBe(8)
  expect((await debug(page)).propsFailed).toBe(0)
  expect(seen.errors).toEqual([])
  page.removeAllListeners("console")

  const failedSeen = watchConsole(page)
  await page.route("**/models/**", (route) => void route.abort())
  await startWithoutMusic(page, "/?quality=high")
  await expect.poll(async () => (await debug(page)).propsFailed, { timeout: 60000 }).toBeGreaterThan(0)
  expect((await debug(page)).propsLoaded).toBe(0)
  await page.keyboard.down("ArrowUp")
  await expect.poll(async () => (await debug(page)).speedKmh, { timeout: 30000 }).toBeGreaterThan(1)
  await page.keyboard.up("ArrowUp")
  expect(failedSeen.errors.filter((error) => !error.includes("Failed to load resource"))).toEqual([])
  expect(failedSeen.feedbackLoops).toEqual([])
})

test("production CSP allows the same origin asset and model pipeline", async ({ page }) => {
  await stubYouTube(page)
  const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as {
    headers: Array<{ headers: Array<{ key: string; value: string }> }>
  }
  const csp = vercel.headers[0].headers.find((header) => header.key === "Content-Security-Policy")?.value
  expect(csp).toBeTruthy()
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback()
      return
    }
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: await response.body(),
      headers: { ...response.headers(), "content-security-policy": csp ?? "" },
    })
  })
  const cspMessages: string[] = []
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) cspMessages.push(message.text())
  })
  await page.goto("/?quality=high")
  await page.getByRole("button", { name: /start game/i }).click()
  await expect.poll(async () => (await debug(page)).radioState.status, { timeout: 20000 }).toBe("playing")
  await page.keyboard.down("ArrowUp")
  await page.waitForTimeout(10000)
  await page.keyboard.up("ArrowUp")
  expect(cspMessages).toEqual([])
})

test("shoulder dust particles appear on high and stay off on low", async ({ page }) => {
  await startWithoutMusic(page, "/?quality=high")
  await page.keyboard.down("ArrowUp")
  await expect.poll(async () => (await debug(page)).speedKmh, { timeout: 40000 }).toBeGreaterThan(30)
  await page.evaluate(() => (window as unknown as { __H90__: DebugSnapshot }).__H90__.teleportLateral(7.7))
  await expect.poll(async () => (await debug(page)).particleCount, { timeout: 5000 }).toBeGreaterThan(0)
  await page.keyboard.up("ArrowUp")

  await startWithoutMusic(page, "/?quality=low")
  await page.keyboard.down("ArrowUp")
  await expect.poll(async () => (await debug(page)).speedKmh, { timeout: 40000 }).toBeGreaterThan(30)
  await page.evaluate(() => (window as unknown as { __H90__: DebugSnapshot }).__H90__.teleportLateral(7.7))
  await page.waitForTimeout(1000)
  expect((await debug(page)).particleCount).toBe(0)
  await page.keyboard.up("ArrowUp")
})

test("chase camera fov responds to capture speed", async ({ page }) => {
  await startWithoutMusic(page, "/?quality=high&capture=1&captureSpeed=0")
  await page.keyboard.press("KeyC")
  await expect.poll(async () => (await debug(page)).cameraFov, { timeout: 10000 }).toBeLessThan(57)
  expect((await debug(page)).cameraFov).toBeGreaterThan(55.5)

  await startWithoutMusic(page, "/?quality=high&capture=1&captureSpeed=27")
  await expect.poll(async () => (await debug(page)).postPasses).toContain("motionBlur")
  await page.keyboard.press("KeyC")
  await expect.poll(async () => (await debug(page)).cameraFov, { timeout: 10000 }).toBeGreaterThan(62)
  expect((await debug(page)).cameraFov).toBeLessThan(70)
})

test("speed plate uses Barlow Condensed and clean mode removes it", async ({ page }) => {
  await startWithoutMusic(page, "/?quality=low")
  await expect(page.getByTestId("speed-plate")).toBeVisible()
  await expect.poll(async () => page.evaluate(() => document.fonts.check('italic 800 20px "Barlow Condensed"')), { timeout: 10000 }).toBe(true)

  await startWithoutMusic(page, "/?quality=low&clean=1")
  await expect(page.getByTestId("speed-plate")).toHaveCount(0)
})

interface SceneControls {
  step(frames: number): void
  metrics: { calls: number; triangles: number }
}

async function applyProductionPolicy(page: Page) {
  const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as {
    headers: Array<{ headers: Array<{ key: string; value: string }> }>
  }
  const csp = vercel.headers[0].headers.find((header) => header.key === "Content-Security-Policy")?.value
  expect(csp).toBeTruthy()
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") {
      await route.fallback()
      return
    }
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: await response.body(),
      headers: { ...response.headers(), "content-security-policy": csp ?? "" },
    })
  })
}

const cities = [
  ["mumbai-pune","Mumbai to Pune","Pune"],
  ["delhi-jaipur","Delhi to Jaipur","Jaipur"],
  ["bengaluru-mysuru","Bengaluru to Mysuru","Mysuru"],
]
for (const scene of ["noon-straight", "golden-dhaba", "night-traffic", "cab-closeup", "rain-cab", "rain-chase", "rain-gantry",
  ...cities.flatMap(([id])=>["start","mid","arrive"].map(part=>`route-${part}&route=${id}`))]) {
  test(`scene budgets and console health for ${scene}`, async ({ page }) => {
    const errors: string[] = []
    await applyProductionPolicy(page)
    const models: string[] = []
    page.on("pageerror", error => errors.push(error.message))
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()) })
    page.on("request", request => { if (/\.glb\b/.test(request.url())) models.push(request.url()) })
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", event => console.error(event.violatedDirective))
    })
    for (const quality of ["low", "high"]) {
      await page.goto(`/?quality=${quality}&scene=${scene}`)
      await page.waitForFunction(() => (window as unknown as { __H90__: SceneControls }).__H90__?.metrics?.calls > 0)
      await page.waitForLoadState("networkidle")
      if (scene.startsWith("route-")) {
        const state = await debug(page)
        const id = scene.split("=")[1]
        expect(state.routeId).toBe(id)
        expect(state.routeProgress).toBeCloseTo(scene.startsWith("route-mid") ? .5 : scene.startsWith("route-start") ? 0 : 1,2)
        expect(state.rainDropCount > 0).toBe(id==="mumbai-pune")
        await expect(page.locator(".routes [aria-pressed=true]")).toContainText(cities.find(row=>row[0]===id)![1])
      }
      if (scene.startsWith("rain-")) expect((await debug(page)).rainDropCount).toBeGreaterThan(20)
      const metrics = await page.evaluate(() => {
        const game = (window as unknown as { __H90__: SceneControls }).__H90__
        game.step(2)
        return game.metrics
      })
      expect(metrics.calls).toBeLessThanOrEqual(quality === "low" ? 120 : 400)
      expect(metrics.triangles).toBeLessThanOrEqual(500000)
      if (quality === "low") expect(models).toEqual([])
      expect(errors).toEqual([])
    }
  })
}

for (const [id,name,city] of cities) {
  test(`pick ${name} and drive`, async ({page})=>{
    await page.goto("/?quality=low")
    await page.getByRole("button",{name:new RegExp(name)}).click()
    await expect(page.getByRole("button",{name:new RegExp(name)})).toHaveAttribute("aria-pressed","true")
    await page.getByText("Start without music").click()
    await expect(page.locator(".trip-counter")).toContainText(city)
    await expect(page.locator(".trip-counter")).toContainText("scaled 1:12")
    expect((await debug(page)).routeId).toBe(id)
  })
}
test("unknown route falls back and arrow keys switch the preselection",async ({page})=>{
  await page.goto("/?route=unknown&quality=low")
  await expect(page.locator(".routes [aria-pressed=true]")).toContainText("Mumbai")
  await page.keyboard.press("ArrowRight")
  await expect(page.locator(".routes [aria-pressed=true]")).toContainText("Delhi")
  await page.keyboard.press("Space")
  await expect(page.locator(".trip-counter")).toContainText("Jaipur")
})
test("arrival freezes time, copies the route and allows a new drive",async ({page,context})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"])
  await page.goto("/?scene=route-arrive&quality=low&route=mumbai-pune")
  await page.getByText("Start without music").click()
  await page.evaluate(()=> (window as unknown as {__H90__:DebugSnapshot}).__H90__.teleportToKm(7.876))
  await expect(page.getByTestId("arrival")).toBeVisible()
  const state=await debug(page)
  expect(state.arrived).toBe(true)
  expect(state.remainingKm).toBe(0)
  await page.keyboard.press("p")
  await page.getByRole("button",{name:"Copy"}).click()
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe("I drove Mumbai to Pune (94.5 km) in Highway 90s: https://highway90s.naz3eh.com/?route=mumbai-pune")
  expect((await debug(page)).elapsedTripSeconds).toBe(state.elapsedTripSeconds)
  await page.getByText("Drive again").click()
  await expect(page.locator(".trip-counter")).toContainText("Pune")
  expect((await debug(page)).distance).toBeLessThan(10)
})

test("an offline clipboard leaves the share line selected and the picker resets the drive", async ({page}) => {
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:undefined}))
  await page.goto("/?scene=route-arrive&route=bengaluru-mysuru&quality=low")
  await page.getByText("Start without music").click()
  await page.evaluate(()=> (window as unknown as {__H90__:DebugSnapshot}).__H90__.advance(32))
  await page.getByRole("button",{name:"Copy"}).click()
  const field=page.getByLabel("Share your drive")
  await expect(field).toBeFocused()
  expect(await field.evaluate(el=>{
    const text=el as HTMLTextAreaElement
    return text.selectionStart===0 && text.selectionEnd===text.value.length
  })).toBe(true)
  await page.getByText("Pick another route").click()
  await expect(page.getByTestId("start-panel")).toBeVisible()
  expect((await debug(page)).routeProgress).toBe(0)
})

interface RadioProbe {
  uploads: string[]
  failUpload(): void
  deck: string[]
}

for (const [id, tracks, picks] of [
  ["", MARATHI_TRACKS, []],
  ["delhi-jaipur", TRACKS, []],
  ["mumbai-pune", MARATHI_TRACKS, []],
  ["bengaluru-mysuru", KANNADA_TRACKS, []],
  ["bengaluru-mysuru", KANNADA_TRACKS, ["Bengaluru"]],
  ["mumbai-pune", MARATHI_TRACKS, ["Bengaluru", "Mumbai"]],
  ["delhi-jaipur", TRACKS, ["Bengaluru", "Mumbai", "Delhi"]],
] as const) {
  test(`route radio ${id || "bare"} via ${picks.join("/") || "URL"}`, async ({ page }) => {
    await stubYouTube(page)
    await page.addInitScript(() => {
      const probe = window as unknown as RadioProbe
      probe.deck = []
      const draw = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        const [text, x, y] = args
        if (this.canvas.width === 256 && x !== 218 && (y === 24 || y === 43)) {
          probe.deck[y === 24 ? 0 : 1] = text
        }
        draw.apply(this, args)
      }
    })
    await page.goto(id && !picks.length ? "/?route=" + id : "/")
    for (const city of picks) await page.getByRole("button", { name: new RegExp(city) }).click()
    await page.getByRole("button", { name: /start game/i }).click()
    await expect(page.locator(".mix-link")).toHaveAttribute("href",
      "https://www.youtube.com/watch_videos?video_ids=" + tracks.map(t => t.primaryId).join(","))
    const seen: string[] = []
    for (let step = 0; step < 6; step++) {
      if (step === 1 || step === 2) await page.evaluate(() => (window as unknown as RadioProbe).failUpload())
      if (step > 2) await page.getByRole("button", { name: "Next song" }).click()
      await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")
      const video = (await debug(page)).radioVideoId
      const track = tracks.find(t => (step === 1 ? t.alternateId : t.primaryId) === video)!
      expect(track).toBeDefined()
      if (step === 1) expect(track.primaryId).toBe(seen[0])
      expect(seen).not.toContain(video)
      seen.push(video)
      const subtitle = track.artists + ", " + track.film
      await expect(page.locator(".music-track-title")).toHaveText(track.title)
      await expect(page.locator(".music-track-artist")).toHaveText(subtitle)
      await expect(page.locator(".music-open-link")).toHaveAttribute("href", "https://www.youtube.com/watch?v=" + video)
      await expect.poll(() => page.evaluate(() => (window as unknown as RadioProbe).deck)).toEqual([track.title, subtitle.slice(0, 34)])
    }
    expect(await page.evaluate(() => (window as unknown as RadioProbe).uploads)).toEqual(seen)
    console.log(id || "bare", seen.join(", "))
  })
}

test("silent start keeps YouTube unloaded", async ({ page }) => {
  const requests: string[] = []
  page.on("request", request => {
    if (request.url().includes("youtube")) requests.push(request.url())
  })
  await page.goto("/")
  await expect(page.getByText("Music streams through YouTube after the game starts. YouTube may set its own cookies once it plays.")).toBeVisible()
  await page.getByText("Start without music").click()
  await expect(page.locator(".trip-counter")).toBeVisible()
  expect((await debug(page)).radioState.status).toBe("idle")
  expect(requests).toEqual([])
})

test("YouTube requests isolate typing and recover to the route mix", async ({ page }) => {
  await stubYouTube(page)
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: /start game/i }).click()
  await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")
  const before = await debug(page)
  const link = page.getByLabel("YouTube link")
  await link.pressSequentially("njp1")
  await link.press("Enter")
  await expect(page.getByRole("alert")).toBeVisible()
  expect((await debug(page)).timeOfDay).toBe(before.timeOfDay)
  expect((await debug(page)).hornType).toBe(before.hornType)
  expect((await debug(page)).radioVideoId).toBe(before.radioVideoId)
  const id = TRACKS[0].primaryId
  await link.fill("https://youtu.be/" + id + "?si=abc")
  await link.press("Enter")
  await expect(link).not.toBeFocused()
  await expect.poll(async () => (await debug(page)).radioVideoId).toBe(id)
  await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")
  await expect(page.locator(".music-open-link")).toHaveAttribute("href", "https://www.youtube.com/watch?v=" + id)
  await page.evaluate(() => (window as unknown as RadioProbe).failUpload())
  await expect(page.locator(".radio-message")).toContainText("Returning")
  await expect.poll(async () => (await debug(page)).radioVideoId).toBe(before.radioVideoId)
})

test("WebGPU weather runs on hardware and the WebGL fallback remains driveable", async ({ page }) => {
  const { errors } = watchConsole(page)
  await startWithoutMusic(page, "/?quality=high")
  const canvas = page.locator("canvas.game-canvas")
  const hardware = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter()
    return !!adapter && !adapter.info?.isFallbackAdapter
  })
  await expect(canvas).toHaveAttribute("data-renderer", hardware ? "webgpu" : "webgl2")
  await expect(canvas).toHaveAttribute("data-weather", hardware ? "webgpu" : "webgl", { timeout: 15000 })
  await expect.poll(async () => (await debug(page)).mirrorFrames.left).toBeGreaterThan(0)
  if (hardware) await expect.poll(async () => (await debug(page)).postPasses).toContain("windshield")
  await page.keyboard.press("KeyC")
  if (hardware) await expect.poll(async () => (await debug(page)).postPasses).not.toContain("windshield")
  const mirrors = (await debug(page)).mirrorFrames
  await page.keyboard.down("ArrowUp")
  await expect.poll(async () => (await debug(page)).distance).toBeGreaterThan(1)
  await page.keyboard.up("ArrowUp")
  expect((await debug(page)).mirrorFrames).toEqual(mirrors)
  await page.keyboard.press("KeyC")
  await expect.poll(async () => (await debug(page)).mirrorFrames.left).toBeGreaterThan(mirrors.left)
  await startWithoutMusic(page, "/?quality=high&webgpu=0")
  await expect(canvas).toHaveAttribute("data-renderer", "webgl2")
  await expect(canvas).toHaveAttribute("data-weather", "webgl")
  await page.keyboard.down("ArrowUp")
  await expect.poll(async () => (await debug(page)).distance).toBeGreaterThan(1)
  await page.keyboard.up("ArrowUp")
  expect(errors).toEqual([])
})

test("unavailable WebGPU adapter preserves the route and radio", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => null } })
  })
  await stubYouTube(page)
  await page.goto("/?quality=high&route=delhi-jaipur")
  await page.getByRole("button", { name: /start game/i }).click()
  await expect.poll(async () => (await debug(page)).radioState.status).toBe("playing")
  await expect(page.locator("canvas.game-canvas")).toHaveAttribute("data-weather", "webgl")
  expect((await debug(page)).routeId).toBe("delhi-jaipur")
})
