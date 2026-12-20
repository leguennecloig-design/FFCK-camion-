import { TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

/** Onglets de l'app : l'onglet actif est un bloc plein bleu. */
export function AppTabsList(props: React.ComponentProps<typeof TabsList>) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 py-1 md:mx-0 md:px-0">
      <TabsList
        className="gap-1 bg-transparent p-0 group-data-horizontal/tabs:h-10"
        {...props}
      />
    </div>
  )
}

export function AppTabsTrigger(
  props: React.ComponentProps<typeof TabsTrigger>
) {
  return (
    <TabsTrigger
      className="h-10 flex-none rounded-md px-4 text-[0.9375rem] data-active:bg-primary data-active:text-primary-foreground group-data-[variant=default]/tabs-list:data-active:shadow-none data-active:hover:text-primary-foreground"
      {...props}
    />
  )
}
