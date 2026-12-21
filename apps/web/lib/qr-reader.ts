export type QrReader = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>
}
type QrReaderClass = new (options: { formats: string[] }) => QrReader

const MAX_SIDE = 640

/** Lit le QR code image par image, pour les téléphones sans lecteur intégré comme l'iPhone. */
async function createFallback(): Promise<QrReader> {
  const { default: jsQR } = await import("jsqr")
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  return {
    async detect(video) {
      const { videoWidth, videoHeight } = video
      if (!videoWidth || !videoHeight) return []
      const scale = Math.min(1, MAX_SIDE / Math.max(videoWidth, videoHeight))
      canvas.width = Math.round(videoWidth * scale)
      canvas.height = Math.round(videoHeight * scale)
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      const { data, width, height } = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
      )
      const code = jsQR(data, width, height)
      return code ? [{ rawValue: code.data }] : []
    },
  }
}

/** Le lecteur du navigateur s'il sait lire les QR codes, sinon le nôtre. */
export async function createQrReader(): Promise<QrReader> {
  const Native = (
    window as unknown as {
      BarcodeDetector?: QrReaderClass & {
        getSupportedFormats?: () => Promise<string[]>
      }
    }
  ).BarcodeDetector
  const formats = await Native?.getSupportedFormats?.().catch(
    (): string[] => []
  )
  return Native && formats?.includes("qr_code")
    ? new Native({ formats: ["qr_code"] })
    : createFallback()
}
