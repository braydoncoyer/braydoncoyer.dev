"use client";

import { SandpackStack, useSandpack } from "@codesandbox/sandpack-react";
import { useEffect, useState } from "react";

type Files = Record<string, { code: string }>;

const LINKED_FILES = [
  { selector: 'link[rel~="stylesheet"][href]', attr: "href", type: "text/css" },
  { selector: "script[src]", attr: "src", type: "text/javascript" },
];

// Puts the playground's own stylesheets and scripts inside index.html
function buildPage(files: Files) {
  const html = files["/index.html"]?.code ?? "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const { selector, attr, type } of LINKED_FILES) {
    doc.querySelectorAll(selector).forEach((el) => {
      const path = el.getAttribute(attr)!.replace(/^\.?\/?/, "/");
      const file = files[path];
      if (!file) return;
      const code = encodeURIComponent(file.code);
      el.setAttribute(attr, `data:${type};charset=utf-8,${code}`);
    });
  }
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}

/**
 * Live preview for plain HTML, CSS and JavaScript playgrounds. It replaces
 * SandpackPreview, which loads the page through codesandbox.io. A script that
 * is added to those responses crashes the whole tab in Safari's engine.
 */
export function StaticPreview({ height }: { height: number }) {
  const { sandpack } = useSandpack();
  const [page, setPage] = useState(() => buildPage(sandpack.files));

  useEffect(() => {
    const timer = setTimeout(() => setPage(buildPage(sandpack.files)), 300);
    return () => clearTimeout(timer);
  }, [sandpack.files]);

  return (
    <SandpackStack style={{ height }}>
      {/* A new frame per edit keeps edits out of the Back button's history */}
      <iframe
        key={page}
        srcDoc={page}
        sandbox="allow-scripts allow-forms allow-modals"
        title="Code preview"
        className="w-full flex-1 bg-white"
      />
    </SandpackStack>
  );
}
