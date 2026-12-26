import { KaamApp } from "@/components/kaam-app";

export default function Home() {
  return (
    <div className="stage">
      <aside className="intro">
        <p className="text-lg font-semibold">KaamAI</p>
        <p className="mt-3 text-balance text-6xl font-extrabold leading-[1.05] tracking-tight">For the thing you keep putting off.</p>
        <p className="mt-5 max-w-[42ch] text-pretty text-xl font-medium">
          Say it in Hindi, Hinglish or English. Ishita makes the plan, you approve it, and she asks what&apos;s wrong if you ignore it.
        </p>
      </aside>
      <KaamApp />
    </div>
  );
}
