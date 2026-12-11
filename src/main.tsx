import { createRoot } from "react-dom/client"

import "@fontsource-variable/geist"
import "@fontsource-variable/noto-sans-devanagari"
import "./index.css"
import App from "./App.tsx"

createRoot(document.getElementById("root")!).render(<App />)
