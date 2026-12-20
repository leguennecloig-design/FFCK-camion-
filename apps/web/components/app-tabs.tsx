import {
  TabsIndicator,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"

/** Onglets de l'app : un bloc bleu glisse sous l'onglet actif. */
export function AppTabsList({
  children,
  ...props
}: React.ComponentProps<typeof TabsList>) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 py-1 md:mx-0 md:px-0">
      <TabsList
        className="relative isolate gap-1 bg-transparent p-0 group-data-horizontal/tabs:h-10"
        {...props}
      >
        {children}
        <TabsIndicator className="-z-10 rounded-md bg-primary" />
      </TabsList>
    </div>
  )
}

export function AppTabsTrigger(
  props: React.ComponentProps<typeof TabsTrigger>
) {
  return (
    <TabsTrigger
      className="h-10 flex-none rounded-md px-4 text-[0.9375rem] transition-colors duration-300 not-data-active:hover:bg-muted data-active:bg-transparent data-active:text-primary-foreground group-data-[variant=default]/tabs-list:data-active:shadow-none data-active:hover:text-primary-foreground"
      {...props}
    />
  )
}
