import type { Diagnosis } from "@/lib/escalation/diagnose";
import type { Language } from "@/lib/language/detect";

/** The task the tour uses. */
export const TOUR_TASK = "Submit my assignment to Sharma sir";

const MESSAGE: Record<Language, string> = {
  en: "I get it, being nervous about this is normal.",
  hinglish: "Samajh sakti hoon, darr lagna normal hai.",
  hi: "समझ सकती हूँ, डर लगना normal है।",
};

/** A ready answer to "I'm scared of sir's reaction", so the tour can go on when the daily limit is reached. The guide says it is an example. */
export const sampleAnswer = (language: Language): Diagnosis => ({
  reason: "scared",
  action: "keep",
  message: MESSAGE[language],
  draft: { to: "Sharma sir", text: "Hello sir, here is my assignment. Sorry for the delay. Please let me know if anything needs to be changed." },
});

/** Shown by the guide in the tour. */
export const EXAMPLE_NOTICE = "Today's AI limit is reached, so this is a saved example and not a live answer. Read it below, then approve it.";
export const VOICE_NOTICE = "Today's voice limit is reached, so the tour goes on in text.";
