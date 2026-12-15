import { spawn } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
import { chromium } from '@playwright/test'

const port = 4293
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
try {
  let ready = false
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`http://localhost:${port}`)
      if (response.ok) { ready = true; break }
    } catch {}
    await wait(250)
  }
  if (!ready) throw new Error('preview server did not start')
  mkdirSync('public', { recursive: true })
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--disable-gpu-vsync', '--disable-frame-rate-limit'] })
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(`http://localhost:${port}/?clean=1&quality=high&capture=1&time=day&captureStart=420&captureSpeed=15`)
  await page.getByRole('button', { name: 'Start without music' }).click()
  await page.waitForTimeout(3500)
  await page.keyboard.press('KeyV')
  await page.waitForTimeout(10000)
  await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 82 })
  await browser.close()
  const size = statSync('public/og.jpg').size
  if (size >= 250 * 1024) throw new Error(`og image is too large: ${size}`)
  console.log(`public/og.jpg ${size} bytes`)
} finally {
  server.kill()
}
