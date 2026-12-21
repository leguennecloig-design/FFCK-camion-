import type { Upload } from "@/lib/database"
import { createId } from "@/lib/id"

const MAX_SIDE = 1600

const extensions: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
}

/** Une photo de téléphone pèse plusieurs Mo : on la réduit avant de l'envoyer. */
async function shrink(blob: Blob): Promise<Blob> {
  try {
    const image = await createImageBitmap(blob)
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
    const small = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82)
    )
    return small ?? blob
  } catch {
    return blob
  }
}

/** Prépare l'envoi d'un fichier choisi sur l'appareil, sous un nom impossible à deviner. */
export function prepareUpload(file: File, photo = false): Upload {
  // Une photo est convertie en JPEG ; un document garde son format.
  const extension = photo ? "jpg" : (extensions[file.type] ?? "bin")
  return {
    path: `${createId()}.${extension}`,
    blob: photo ? shrink(file) : Promise.resolve(file),
  }
}
