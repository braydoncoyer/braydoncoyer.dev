import clsx from "clsx";
import { incrementViewCount } from "../db/actions";
import { getViewCount } from "../lib/view-counts";

export async function ViewCounter({
  slug,
  increment = true,
  className = "text-xs text-slate-200",
}: {
  slug: string;
  increment?: boolean;
  className?: string;
}) {
  const viewCount = increment
    ? await incrementViewCount(slug)
    : await getViewCount(slug);

  return (
    <span className={clsx(className)}>
      {viewCount ?? "—"} {viewCount === 1 ? "read" : "reads"}
    </span>
  );
}
