"use client";

import { useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * True when the component was first rendered by an in-site navigation, false
 * when it came with the page's HTML. The answer never changes after mount.
 */
export function useArrivedInSite(): boolean {
  // React uses the last argument on the server and while hydrating
  const renderedInBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [arrivedInSite] = useState(renderedInBrowser);

  return arrivedInSite;
}
