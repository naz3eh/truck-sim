import { expect, test, type Page } from "@playwright/test"

interface DebugSnapshot {
  speedKmh: number
  distance: number
  rainDropCount: number
  wiperAngle: number
  radioVideoId: string
  radioState: { status: string }
  hornType: string
  hornChanges: number
}


function debug(page: Page): Promise<DebugSnapshot> {
  return page.evaluate(() => (window as unknown as { __H90__: DebugSnapshot }).__H90__)
}

const youtubeStub = `
class FakePlayer {
  constructor(element, options) {
    this.options = options
    this.videoId = ""
    const iframe = document.createElement("iframe")
    iframe.width = String(options.width)
    iframe.height = String(options.height)
    iframe.title = "Fake YouTube player"
    element.appendChild(iframe)
    setTimeout(() => options.events.onReady(), 20)
  }
  emit(data, delay) { setTimeout(() => this.options.events.onStateChange({ data }), delay) }
  loadVideoById(videoId) { this.videoId = videoId; this.emit(5, 10); this.emit(3, 30); this.emit(1, 60) }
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
  await expect(page.getByLabel("Driver's view of a night highway")).toBeVisible()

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
  await expect(page.getByLabel("Driver's view of a night highway")).toBeVisible()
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

test("J cycles all four horn voices", async ({ page }) => {
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: "Start without music" }).click()
  expect((await debug(page)).hornType).toBe("windtone")
  for (const horn of ["megasonic", "air", "musical", "windtone"]) {
    await page.keyboard.press("KeyJ")
    await expect.poll(async () => (await debug(page)).hornType).toBe(horn)
  }
  expect((await debug(page)).hornChanges).toBe(4)
})
