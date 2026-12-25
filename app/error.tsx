"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 bg-white px-6">
      <h1 className="font-display text-4xl font-bold">That broke</h1>
      <p className="text-lg">Your saved tasks are safe. Try again to load them.</p>
      <button onClick={() => retry()} className="min-h-14 rounded-full bg-ink text-lg font-bold text-white">Try again</button>
    </main>
  );
}
