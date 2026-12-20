import Image from "next/image"

import icon from "@/app/icon.svg"

export function AppLogo() {
  return (
    <span className="flex items-center gap-3">
      <Image
        src={icon}
        alt=""
        width={44}
        height={44}
        unoptimized
        loading="eager"
      />
      <span className="text-lg leading-none tracking-tight whitespace-nowrap">
        <span className="font-extrabold text-primary">FFCK</span>{" "}
        <span className="font-medium">Camions</span>
      </span>
    </span>
  )
}
