"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { highlight } from "sugar-high";

export interface CodePlaygroundProps {
  files: Record<string, string>;
  template?: "static" | "react" | "vanilla" | "vue" | "angular" | "svelte";
  showPreview?: boolean;
  editorHeight?: number;
  previewHeight?: number;
}

const importEditor = () =>
  import("./CodePlaygroundEditor").then((mod) => mod.CodePlaygroundEditor);

type Editor = Awaited<ReturnType<typeof importEditor>>;

// How far below or above the screen the playground is when it starts loading.
const LOAD_MARGIN = "1200px";

/**
 * Shows the code straight away and swaps in the Sandpack editor once the reader
 * gets close. Every article imports this file through mdx.tsx, so Sandpack must
 * stay behind the dynamic import.
 */
export function CodePlayground(props: CodePlaygroundProps) {
  const { files, showPreview = true, editorHeight = 600 } = props;
  const [activeFile, setActiveFile] = useState(Object.keys(files)[0]);
  const [Editor, setEditor] = useState<Editor | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  const load = useCallback(() => {
    setLoading(true);
    importEditor()
      .then((LoadedEditor) => {
        restoreFocus.current = !!frameRef.current?.contains(
          document.activeElement,
        );
        setEditor(() => LoadedEditor);
      })
      .catch(() => {
        setFailed(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window) || !frameRef.current) {
      load();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          load();
        }
      },
      { rootMargin: `${LOAD_MARGIN} 0px` },
    );
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, [load]);

  // Try again by itself when a dropped connection comes back
  useEffect(() => {
    if (!failed || Editor) return;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [failed, Editor, load]);

  // The swap removes the focused element, so hand focus to the editor's tab
  useEffect(() => {
    if (!Editor || !restoreFocus.current) return;
    frameRef.current
      ?.querySelector<HTMLElement>('[data-active="true"], [role="textbox"]')
      ?.focus({ preventScroll: true });
  }, [Editor]);

  const notice = (
    <div role="status" className="text-center text-sm text-text-secondary">
      {failed ? (
        <>
          <p className="mb-3">The live editor didn&apos;t load.</p>
          <button
            type="button"
            onClick={() => !loading && load()}
            aria-disabled={loading}
            className="rounded-md border border-border-primary bg-white px-3 py-1.5 font-medium text-indigo-500"
          >
            {loading ? "Trying again…" : "Try again"}
          </button>
        </>
      ) : (
        loading && "Loading live editor…"
      )}
    </div>
  );

  return (
    <div className="wide-layout mb-12 md:px-8 [&_iframe]:mb-0">
      <div ref={frameRef} className="drama-shadow overflow-hidden rounded-xl">
        {Editor ? (
          <Editor {...props} activeFile={activeFile} />
        ) : (
          // Same sizes and 768px breakpoint as Sandpack, so nothing moves on swap
          <div className="playground-fallback flex flex-col gap-px border border-slate-50 bg-slate-50 min-[769px]:flex-row">
            <div
              className="flex min-w-0 flex-col bg-white min-[769px]:flex-1 print:!h-auto"
              style={{ height: editorHeight }}
            >
              {Object.keys(files).length > 1 && (
                <div className="flex h-[43px] shrink-0 gap-5 overflow-x-auto border-b border-slate-50 px-2 pt-px">
                  {Object.keys(files).map((path) => (
                    <button
                      key={path}
                      type="button"
                      aria-pressed={path === activeFile}
                      onClick={() => setActiveFile(path)}
                      className="whitespace-nowrap px-2 text-indigo-500"
                    >
                      {path.split("/").pop()}
                    </button>
                  ))}
                </div>
              )}
              <div
                role="region"
                aria-label={`Code for ${activeFile.split("/").pop()}`}
                tabIndex={0}
                translate="no"
                className="playground-code flex-1 overflow-auto"
                dangerouslySetInnerHTML={{
                  __html: highlight(files[activeFile]),
                }}
              />
              {!showPreview && notice}
            </div>
            {showPreview && (
              <div
                className="flex min-w-0 items-center justify-center bg-white min-[769px]:flex-1 print:hidden"
                style={{ height: editorHeight }}
              >
                {notice}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
