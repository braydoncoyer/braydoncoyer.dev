import { POST_IMAGE_SIZES, POST_IMAGE_WIDTHS } from "./post-image-sizes.mjs";

export function firstImagePriority() {
  return {
    name: "first-image-priority",
    element: {
      filter: ["img"],
      visit(node, ctx) {
        const src = node.properties?.src;
        if (typeof src === "string" && !/^https?:\/\//.test(src)) {
          if (!node.properties?.sizes) {
            ctx.setProperty(node, "sizes", POST_IMAGE_SIZES);
          }
          if (!node.properties?.widths) {
            ctx.setProperty(node, "widths", POST_IMAGE_WIDTHS.join(" "));
          }
        }
        const hasCover = Boolean(ctx.data.astro?.frontmatter?.image);
        if (!hasCover && !ctx.data.firstImagePrioritized) {
          ctx.data.firstImagePrioritized = true;
          ctx.setProperty(node, "priority", true);
          return;
        }
        if (!node.properties?.loading) {
          ctx.setProperty(node, "loading", "lazy");
        }
      },
    },
  };
}
