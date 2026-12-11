import { APP_NAME, REPO_URL } from "@/config"

export function FallbackNotice({ contextLost = false }: { contextLost?: boolean }) {
  return (
    <div className="panel-backdrop">
      <section className="start-panel fallback-panel">
        <h1>{APP_NAME}</h1>
        {contextLost ? (
          <p>Graphics context lost. Reload the page.</p>
        ) : (
          <p>This browser cannot run WebGL2, so the 3D drive cannot start. Try a recent version of Chrome, Edge, Firefox or Safari.</p>
        )}
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source code</a>
      </section>
    </div>
  )
}
