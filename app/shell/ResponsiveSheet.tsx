import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/design/ui/sheet.tsx";
import { cn } from "@/design/utils.ts";
import { useIsDesktop } from "./useMediaQuery.ts";

/** Bottom sheet on a phone, side sheet on desktop. Body scrolls, footer stays put. */
export const ResponsiveSheet = ({
  open,
  onOpenChange,
  title,
  description,
  footer,
  wide,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  footer?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) => {
  const desktop = useIsDesktop();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        className={cn(
          "gap-0",
          desktop ? (wide ? "w-full sm:max-w-xl" : "w-full sm:max-w-md") : "max-h-[92dvh] rounded-t-2xl",
        )}
      >
        <SheetHeader className="border-b pr-14">
          <SheetTitle className="text-lg">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        {footer && (
          <div className="flex flex-col gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
