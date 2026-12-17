export function youtubeId(value: string): string | null {
  try {
    const text = value.trim()
    const url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text)
    const host = url.hostname.replace(/^www\./, "")
    const path = url.pathname
    let id: string | null | undefined
    if (host === "youtu.be") id = path.slice(1)
    else if (["youtube.com", "music.youtube.com", "m.youtube.com"].includes(host)) {
      id = path === "/watch" ? url.searchParams.get("v") : path.match(/^\/(?:shorts|embed|live)\/([\w-]+)\/?$/)?.[1]
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}
