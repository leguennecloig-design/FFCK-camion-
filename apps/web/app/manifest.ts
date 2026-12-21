import type { MetadataRoute } from "next"

/** Permet d'installer l'app sur l'écran d'accueil du téléphone ou du PC. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FFCK Camions",
    short_name: "Camions",
    description: "Gestion des camions de la FFCK",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1d3e94",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icones/icone-pleine-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
