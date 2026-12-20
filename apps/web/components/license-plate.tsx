export function LicensePlate({ value }: { value: string }) {
  return (
    <span className="inline-flex h-8 items-stretch overflow-hidden rounded-[5px] border border-foreground/70 bg-white">
      <span
        aria-hidden
        className="flex w-4 items-end justify-center bg-plate pb-0.5 text-[0.625rem] leading-none font-bold text-white"
      >
        F
      </span>
      <span className="flex items-center px-2.5 text-base leading-none font-bold tracking-wider whitespace-nowrap tabular-nums">
        {value}
      </span>
      <span aria-hidden className="w-4 bg-plate" />
    </span>
  )
}
