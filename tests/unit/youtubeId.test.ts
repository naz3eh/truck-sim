import { expect, test } from "vitest"
import { youtubeId } from "@/radio/youtubeId"

test("extracts just the video from shared links", () => {
  const id = "nOAZPu20PFY"
  for (const prefix of ["youtu.be/", "www.youtube.com/watch?v=", "music.youtube.com/watch?v=", "m.youtube.com/shorts/", "youtube.com/live/", "youtube.com/embed/"]) {
    expect(youtubeId("https://" + prefix + id)).toBe(id)
  }
  expect(youtubeId(" youtu.be/" + id + "?si=abc ")).toBe(id)
  for (const bad of ["", "youtube.com/watch?v=short", "youtube.com.example.org/watch?v=" + id, "https://evil.net/?v=" + id, "youtube.com/playlist?list=" + id]) {
    expect(youtubeId(bad)).toBeNull()
  }
})
