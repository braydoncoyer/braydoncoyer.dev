import thumbnails from "@/app/data/thumbnails.json";

/** Small version of a public image, or the original if none was generated. */
export function getThumbnail(src: string): string {
  return (thumbnails as Record<string, string>)[src] ?? src;
}
