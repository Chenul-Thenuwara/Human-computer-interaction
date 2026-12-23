"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { Toaster as Sonner, useSonner } from "sonner";

/** Short messages near the bottom of the screen, clear of the buttons at the top and the phone toolbar below. Clicks pass through them. */
export function Toaster(props: ComponentProps<typeof Sonner>) {
  const holder = useRef<HTMLDivElement>(null);
  const newest = useSonner().toasts[0]?.id;

  // Open dialogs cover the whole page, so each new message is lifted above them
  useEffect(() => {
    const element = holder.current;
    if (newest === undefined || !element?.showPopover) return;
    if (element.matches(":popover-open")) element.hidePopover();
    element.showPopover();
  }, [newest]);

  return (
    <div ref={holder} popover="manual" className="inset-auto size-0 overflow-visible border-0 bg-transparent p-0">
      <Sonner
        theme="dark"
        className="![font-family:inherit]"
        position="bottom-center"
        offset={{ bottom: 96 }}
        mobileOffset={{ bottom: 96 }}
        toastOptions={{ classNames: { toast: "!pointer-events-none !rounded-xl !border-white/20 !bg-forest !text-base !text-white !shadow-2xl" } }}
        {...props}
      />
    </div>
  );
}
