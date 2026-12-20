export function PageTitle({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="text-2xl font-bold tracking-tight text-balance md:text-[1.75rem]">
      {children}
    </h1>
  )
}
