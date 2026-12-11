import { AUTHOR_URL, REPO_URL } from "@/config"

export function Footer() {
  return (
    <p className="footer-copy">
      Highway 90s is a small browser truck drive by <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">Nazeeh Vahora</a>.{" "}
      <a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source code</a>. Songs stream from YouTube. Not affiliated with the labels or artists. Signs and places are illustrative.
    </p>
  )
}
