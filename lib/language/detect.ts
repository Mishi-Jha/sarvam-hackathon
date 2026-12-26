/** The language Ishita answers in. hinglish is Hindi in Roman letters. */
export const LANGUAGES = ["en", "hinglish", "hi"] as const;
export type Language = (typeof LANGUAGES)[number];

// Common Hindi words as people type them. Words that are also English, such as "to", "me", "do" and "is", are left out.
const HINDI = new Set(
  ("hai hain hun hoon tha thi mujhe mujhko mera meri mere tum tumhara aap apna apni ka ki ke ko se tak nahi nahin " +
    "kya kyu kyun kaise kab kaun kahan karna karni karne karo karunga karungi karke kar krna krne krni krna kiya raha rahi rahe " +
    "gaya gayi gya jana jaana jao dena lena leni bhej bhejna bhejni bhejo bharna likhna likhni padhna padhai milna yaad dilana dila " +
    "kal parso aaj abhi subah subh dopahar shaam sham raat baje roz har hafte mahine baad pehle pahle aur bhi wala wali wale " +
    "yaar bhai acha accha haan bahut bohot thoda kuch koi bas darr dar lag lagta lagti ghabrahat samajh mann nhi krunga krungi " +
    "paise rupaye rupay bijli kaam wo woh ye yeh uska usko unko chahiye hoga hogi jayega jayenge jaunga jaungi somvar mangalvar " +
    "budhvar guruvar shukravar shanivar itvaar ravivar").split(/\s+/),
);

/** Works it out from the user's own words. Voice arrives in Devanagari with English words in Roman letters. */
export function detectLanguage(text: string): Language {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  return words.some((word) => HINDI.has(word)) ? "hinglish" : "en";
}

/** The same for the planning prompt. Kept short: a longer version made the model worse at planning. */
export const REPLY_IN: Record<Language, string> = {
  en: "simple, friendly English",
  hinglish: "simple, friendly Hinglish in Roman letters, speaking as a woman ('karti hoon')",
  hi: "simple, friendly Hindi in Devanagari, speaking as a woman ('करती हूँ')",
};

/** Tells the model which language to answer in. */
export const WRITE_IN: Record<Language, string> = {
  en: "simple, friendly English",
  hinglish: "warm, everyday Hinglish: Hindi in Roman letters with common English words, like 'Samajh sakti hoon, darr lagna normal hai.' Never use Devanagari. You are a woman (\"sakti hoon\"); never guess the user's gender",
  hi: "warm, everyday Hindi in Devanagari, like 'समझ सकती हूँ, डर लगना normal है।' Keep common English words such as assignment in Roman letters. You are a woman (\"सकती हूँ\"); never guess the user's gender",
};
