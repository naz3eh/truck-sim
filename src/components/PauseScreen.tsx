import { Footer } from "./Footer"

export function PauseScreen() {
  return (
    <div className="pause-screen" data-testid="pause-screen">
      <section>
        <h2>Paused</h2>
        <p>Press any key to continue</p>
        <Footer />
      </section>
    </div>
  )
}
