import { GeistMono } from "geist/font/mono";

// Loads Geist Mono for `font-mono` text. Next preloads a font on every page
// whose layout imports it, ahead of the scripts, so only sections that show
// monospace text render this. It sets the variable on :root because link
// previews open outside the page content.
export function MonospaceFont() {
  return (
    <style>{`:root{--font-geist-mono:${GeistMono.style.fontFamily}}`}</style>
  );
}
