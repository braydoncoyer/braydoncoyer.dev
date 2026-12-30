export function firstImagePriority() {
  return {
    name: "first-image-priority",
    element: {
      filter: ["img"],
      visit(node, ctx) {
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
