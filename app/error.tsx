"use client";

import { ErrorMessage } from "./components/ErrorMessage";

export default function PageError({ error }: { error: Error }) {
  return <ErrorMessage error={error} />;
}
