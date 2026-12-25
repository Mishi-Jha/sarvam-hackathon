"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 bg-canvas px-6">
      <h1 className="text-4xl font-bold">That broke</h1>
      <p className="text-lg">Your saved tasks are safe. Try again to load them.</p>
      <button onClick={() => retry()} className="btn btn-main min-h-14 text-lg">Try again</button>
    </main>
  );
}
