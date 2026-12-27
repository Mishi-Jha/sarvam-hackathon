import { detectLanguage } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";

/** Small promises the user makes to themselves. Shared by the server and the screens. */
export const MAX_HABIT = 40;

/** Treats to pick from for finishing a small step. The user can also type their own. */
export const REWARDS = ["Chai", "One reel", "A walk"];

/** Everyday moments to tie a task to, near the time of its reminder (an IST string). */
export function momentsFor(remindAt: string | null): string[] {
  const hour = remindAt ? Number(remindAt.slice(11, 13)) : null;
  if (hour === null) return ["Chai", "Lunch", "Dinner"];
  if (hour < 12) return ["Chai", "Breakfast", "Class"];
  if (hour < 17) return ["Lunch", "Class", "Chai"];
  return hour < 20 ? ["Chai", "Class", "Gym"] : ["Dinner", "Chai", "TV"];
}

/** What Ishita says when a task with a treat is finished. Tasks don't store a language, so the title decides. */
export const treatLine = (task: { title: string; reward: string }) => phrases(detectLanguage(task.title)).takeTreat(task.reward);
