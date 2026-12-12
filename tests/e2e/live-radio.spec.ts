import { expect, test } from "@playwright/test"

test("real YouTube radio reaches playback while offscreen", async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto("/?quality=low")
  await page.getByRole("button", { name: /start game/i }).click()

  const status = async () => page.evaluate(() => (window as unknown as { __H90__: { radioState: { status: string } } }).__H90__.radioState.status)
  await expect.poll(status, { timeout: 25_000 }).not.toBe("idle")
  if ((await status()) === "blocked") {
    await page.getByRole("button", { name: "Tap to start the radio" }).click()
  }
  await expect.poll(status, { timeout: 45_000 }).toBe("playing")

  const shellBox = await page.getByTestId("radio-player-shell").boundingBox()
  expect(shellBox).not.toBeNull()
  expect((shellBox?.x ?? 0) + (shellBox?.width ?? 0)).toBeLessThan(0)
  await expect(page.getByTestId("music-popup")).toBeVisible()
})
