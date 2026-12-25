import { unstable_cache } from "next/cache";

// Caches one stat. `load` must throw when it can't get a complete result: Next
// then keeps serving the last good value and tries again the next time the page
// revalidates. Resolves to null only when there has never been a good value.
export function cachedStat<T>(
  name: string,
  load: () => Promise<T>,
  revalidate: number,
) {
  const getCached = unstable_cache(load, ["stats", name], { revalidate });

  return async (): Promise<T | null> => {
    try {
      return await getCached();
    } catch (error) {
      console.error(`No value for the ${name} stat:`, error);
      return null;
    }
  };
}
