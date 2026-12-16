import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/radio/playlists.ts', import.meta.url), 'utf8') +
  readFileSync(new URL('../src/radio/tracks.ts', import.meta.url), 'utf8')
const entryPattern = /\{\s*title:\s*"([^"]+)",\s*artists:\s*"([^"]+)",\s*film:\s*"([^"]+)",\s*primaryId:\s*"([^"]+)",\s*alternateId:\s*"([^"]+)",?\s*\}/g
const tracks = [...source.matchAll(entryPattern)].map((match) => ({
  title: match[1],
  artists: match[2],
  film: match[3],
  primaryId: match[4],
  alternateId: match[5],
}))

const errors = []
if (tracks.length !== 30) errors.push(`expected 30 tracks, found ${tracks.length}`)
const idShape = /^[A-Za-z0-9_-]{11}$/
const ids = new Set()
for (const track of tracks) {
  for (const [field, id] of [['primaryId', track.primaryId], ['alternateId', track.alternateId]]) {
    if (!idShape.test(id)) errors.push(`${track.title}: ${field} is not an 11-character YouTube id`)
    if (ids.has(id)) errors.push(`${track.title}: duplicate video id ${id}`)
    ids.add(id)
  }
  if (track.primaryId === track.alternateId) errors.push(`${track.title}: primary and alternate ids are identical`)
}

async function checkLive() {
  for (const track of tracks) {
    for (const [field, id] of [['primary', track.primaryId], ['alternate', track.alternateId]]) {
      const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
        if (!response.ok) errors.push(`${track.title}: ${field} ${id} returned HTTP ${response.status}`)
      } catch (error) {
        errors.push(`${track.title}: ${field} ${id} could not be checked (${error instanceof Error ? error.message : String(error)})`)
      }
    }
  }
}

if (process.argv.includes('--live')) await checkLive()

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join('\n'))
  process.exit(1)
}
console.log(`checked ${tracks.length} tracks and ${ids.size} video ids`)
