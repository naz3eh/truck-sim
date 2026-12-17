export interface RendererSupport {
  webgl2: boolean
  webgpu?: boolean
  rendererString: string
}

export function checkRendererSupport(canvas: HTMLCanvasElement): RendererSupport {
  let context: WebGL2RenderingContext | null
  try {
    context = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" })
  } catch {
    context = null
  }
  if (!context) return { webgl2: false, rendererString: "" }
  let rendererString = ""
  const debugInfo = context.getExtension("WEBGL_debug_renderer_info")
  if (debugInfo) {
    const value = context.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
    if (typeof value === "string") rendererString = value
  }
  return { webgl2: true, rendererString }
}
