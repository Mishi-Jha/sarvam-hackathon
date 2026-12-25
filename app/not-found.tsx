import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 bg-canvas px-6">
      <h1 className="text-4xl font-bold">Nothing here</h1>
      <p className="text-lg">This page doesn&apos;t exist. Your tasks are on the main page.</p>
      <Link href="/" className="btn btn-main min-h-14 text-lg">Go to my tasks</Link>
    </main>
  );
}
