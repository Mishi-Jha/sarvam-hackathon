import { detectLanguage } from "@/lib/language/detect";
import { phrases } from "@/lib/language/phrases";

/** Small promises the user makes to themselves. Shared by the server and the screens. */
export const MAX_HABIT = 40;

/** Treats to pick from for finishing a small step. The user can also type their own. */
export const REWARDS = ["Chai", "One reel", "A walk"];

/** What Ishita says when a task with a treat is finished. Tasks don't store a language, so the title decides. */
export const treatLine = (task: { title: string; reward: string }) => phrases(detectLanguage(task.title)).takeTreat(task.reward);
