"use client";

import "./globals.css";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { ErrorMessage } from "./components/ErrorMessage";

// Takes over when the menu and footer can't be shown either: an error in the root
// layout, or a script lost on the first load, which webpack reports after 2 minutes
export default function GlobalError({ error }: { error: Error }) {
  return (
    <html
      lang="en"
      className={`bg-bg-primary ${GeistMono.variable} ${GeistSans.variable}`}
    >
      <body className="font-sans">
        <title>Braydon Coyer</title>
        <ErrorMessage error={error} />
      </body>
    </html>
  );
}
