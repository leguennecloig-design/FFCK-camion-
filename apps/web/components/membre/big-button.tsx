import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

/** Bouton pleine largeur, facile à toucher sur un parking. */
export function BigButton({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      className={cn(
        "h-13 w-full rounded-xl text-base font-semibold",
        className
      )}
    />
  )
}
