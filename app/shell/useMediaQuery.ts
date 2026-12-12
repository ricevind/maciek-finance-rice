import { useSyncExternalStore } from "react";

const subscribe = (query: string) => (onChange: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
};

export const useMediaQuery = (query: string) =>
  useSyncExternalStore(
    subscribe(query),
    () => window.matchMedia(query).matches,
    () => false,
  );

/** `lg:` and up: sidebar layout, forms in side sheets. */
export const useIsDesktop = () => useMediaQuery("(min-width: 1024px)");
