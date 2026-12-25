"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

// True while one list page replaces another and the picker had keyboard focus.
let hadFocus = false;

interface CategorySelectProps {
  categories: string[];
  currentCategory: string;
}

export function CategorySelect({
  categories,
  currentCategory,
}: CategorySelectProps) {
  const router = useRouter();
  const pickerRef = useRef<HTMLDivElement>(null);

  // Every category is its own page, so picking one replaces this component. Move
  // focus to the new one, or keyboard users start over at the top of the page.
  // Touch devices are left alone: focusing a select there could open it.
  useLayoutEffect(() => {
    const picker = pickerRef.current;

    if (hadFocus && !window.matchMedia("(pointer: coarse)").matches) {
      const current = picker?.querySelectorAll<HTMLElement>(
        "select, [aria-current]",
      );
      // One of the two is hidden, and focusing a hidden element does nothing.
      current?.forEach((element) => element.focus({ preventScroll: true }));
    }

    return () => {
      hadFocus = !!picker?.contains(document.activeElement);
      setTimeout(() => (hadFocus = false));
    };
  }, []);

  function categoryPath(category: string) {
    return category
      ? `/blog/category/${encodeURIComponent(category.toLowerCase())}`
      : "/blog";
  }

  function classNames(...classes) {
    return classes.filter(Boolean).join(" ");
  }

  function isActiveTab(tabName, activeCategory) {
    return tabName === activeCategory;
  }

  return (
    <div
      ref={pickerRef}
      className="border-b border-dashed border-border-primary pb-5 md:px-4 lg:pb-0"
    >
      <h3 className="text-base font-semibold text-gray-900">Categories</h3>
      <div className="mt-3 sm:mt-4">
        <div className="grid grid-cols-1 lg:hidden">
          <select
            value={currentCategory}
            onChange={(e) => router.push(categoryPath(e.target.value))}
            // The first category page needs one more script. Loading any of them
            // while the reader is choosing gets it out of the way.
            onFocus={() => router.prefetch(categoryPath(categories[0]))}
            aria-label="Select a Category"
            className="col-start-1 row-start-1 w-full appearance-none rounded-md bg-white py-2 pl-3 pr-8 text-base text-gray-900 outline outline-1 -outline-offset-1 outline-gray-300 focus:outline focus:outline-2 focus:-outline-offset-2 focus:outline-slate-600"
          >
            <option value="">ALL</option>
            {categories.map((cat) => (
              <option key={cat} value={cat.toLowerCase()}>
                {cat.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
        <div className="hidden lg:block">
          <nav className="-mb-px flex space-x-4">
            <Link
              href="/blog"
              aria-current={!currentCategory ? "page" : undefined}
              className={classNames(
                !currentCategory
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700",
                "whitespace-nowrap border-b-2 pb-4 text-sm uppercase",
              )}
            >
              All
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat}
                href={categoryPath(cat)}
                // Every tab is on screen, so the default would download them all.
                // Wait until one is about to be picked.
                prefetch={false}
                onMouseEnter={() => router.prefetch(categoryPath(cat))}
                onFocus={() => router.prefetch(categoryPath(cat))}
                aria-current={
                  cat.toLowerCase() === currentCategory ? "page" : undefined
                }
                className={classNames(
                  currentCategory &&
                    isActiveTab(cat.toLowerCase(), currentCategory)
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700",
                  "whitespace-nowrap border-b-2 pb-4 text-sm uppercase",
                )}
              >
                {cat}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
