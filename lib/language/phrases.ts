import { formatDue } from "@/lib/dates/format";
import type { PartOfDay } from "@/lib/dates/part-of-day";
import type { Language } from "./detect";

/** "Chai" in the middle of a sentence is "chai". "DSA class" stays. */
export const soft = (text: string) => (/^[A-Z][a-z]|^A /.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

/** Everything Ishita says that the app writes itself, in each language. Her own Hindi verbs are feminine. The user's gender is never assumed. */
const en = {
  look: "Does this look right?",
  planReady: "Your plan is ready.",
  fallback: "I didn't get that. Could you say it another way?",
  tellMore: "Could you tell me a little more?",
  tangled: "We got a bit tangled. Tell me again in a new message.",
  notOpen: "That task is no longer open.",
  whyAgain: "I didn't get that. What's stopping you, in a few words?",
  stillImportant: "That's okay. Is this still important to you?",
  unchanged: "Okay, nothing was changed.",
  done: "Done.",
  // Questions about the plan
  noTasks: "You have no open tasks yet. Want to add one?",
  whichTask: "Which task do you mean?",
  whoToPay: "Who do you want to pay?",
  noUpi: (name: string) => `I don't have a UPI ID for ${name}. Add it once and I'll remember it.`,
  kal: (t: string) => `"${t}": did you mean tomorrow or yesterday?`,
  parso: (t: string) => `"${t}": did you mean the day after tomorrow or the day before yesterday?`,
  past: (t: string) => `"${t}": that time has passed. When should it be?`,
  unsure: (t: string, phrase: string) => `"${t}": should I go with "${phrase}"?`,
  badDate: (t: string) => `"${t}": that date doesn't exist. What's the right one?`,
  whichDay: (t: string) => `"${t}": which day?`,
  // What was done
  saved: (n: number) => `${n} ${n === 1 ? "task" : "tasks"} saved.`,
  reminder: (t: string, when: string) => `Reminder for "${t}" set: ${when}.`,
  payment: (amount: string, name: string) => `Your payment of ${amount} to ${name} is ready. Finish it in your UPI app.`,
  message: (name: string) => `Your message to ${name} is ready. Send it now, from your own app.`,
  finished: (t: string) => `"${t}" is done. Nice work!`,
  updated: (t: string) => `"${t}" is updated.`,
  failed: (t: string) => `"${t}" didn't work.`,
  list: (n: number) => `${n} ${n === 1 ? "task" : "tasks"}:`,
  emptyList: "Nothing on your list for that.",
  // After a payment
  paid: (name: string) => `Marked as paid to ${name}. Nice work!`,
  notPaid: "Okay, marked as not paid. Ask me again when you want to retry.",
  payCancelled: "Okay, that payment is cancelled.",
  // After a drafted message
  sent: "That was the hard part, and you did it. What's left can wait until tomorrow.",
  sentAndDone: "You sent it, and the task is done. That took courage!",
  thrownAway: "Okay, that message is thrown away.",
  // An if-then plan
  afterAsk: (t: string) => `"${t}": right after what?`,
  ifThen: (after: string, t: string) => `Your plan: right after ${soft(after)}, "${t}".`,
  // A treat for finishing a small step
  treatAsk: "What do you get after this?",
  takeTreat: (reward: string) => `You did it! Now take your treat: ${soft(reward)}.`,
  // A task skipped for days
  freshStart: "It's okay. A few days slipped by, and that happens to everyone. Shall we start fresh?",
  restarted: "Fresh start it is. I'll remind you tomorrow at 9.",
  letGo: "Okay, it's off your list. Choosing what not to do counts too.",
  // The same reason again
  again: (count: number, why: "boring" | "no_time") => `You've said ${why === "boring" ? "it's boring" : "you have no time"} ${count} times now.`,
  finishesThen: (part: PartOfDay) => `You finish most things ${part === "night" ? "at night" : `in the ${part}`}, so let's try then.`,
  tryInstead: (failing: PartOfDay, next: PartOfDay) => `${failing[0].toUpperCase()}${failing.slice(1)} reminders aren't working, so let's try the ${next}.`,
};
type Phrases = typeof en;

const ROMAN_PART: Record<PartOfDay, string> = { morning: "subah", afternoon: "dopahar", evening: "shaam", night: "raat" };
const HINDI_PART: Record<PartOfDay, string> = { morning: "सुबह", afternoon: "दोपहर", evening: "शाम", night: "रात" };

const hinglish: Phrases = {
  look: "Yeh theek hai?",
  planReady: "Plan ready hai.",
  fallback: "Yeh samajh nahi aaya. Thoda alag tarah se bolo?",
  tellMore: "Thoda aur batao?",
  tangled: "Hum thoda ulajh gaye. Naye message mein phir se batao.",
  notOpen: "Yeh task ab list mein open nahi hai.",
  whyAgain: "Yeh samajh nahi aaya. Kya rok raha hai, thode words mein batao?",
  stillImportant: "Koi baat nahi. Kya yeh ab bhi zaroori hai?",
  unchanged: "Theek hai, kuch nahi badla.",
  done: "Ho gaya.",
  noTasks: "Abhi koi open task nahi hai. Ek add karein?",
  whichTask: "Kaunsa task?",
  whoToPay: "Kisko pay karna hai?",
  noUpi: (name) => `Mere paas ${name} ki UPI ID nahi hai. Ek baar add kar do, phir main yaad rakhungi.`,
  kal: (t) => `"${t}": kal matlab aane wala kal ya beeta hua kal?`,
  parso: (t) => `"${t}": parso matlab aane wala ya beeta hua?`,
  past: (t) => `"${t}": woh time toh nikal gaya. Kab rakhein?`,
  unsure: (t, phrase) => `"${t}": "${phrase}" pakka rakhein?`,
  badDate: (t) => `"${t}": aisi koi date nahi hai. Sahi date kya hai?`,
  whichDay: (t) => `"${t}": kis din?`,
  saved: (n) => `${n} task save ho ${n === 1 ? "gaya" : "gaye"}.`,
  reminder: (t, when) => `"${t}" ka reminder laga diya: ${when}.`,
  payment: (amount, name) => `${name} ke liye ${amount} ka payment ready hai. Apne UPI app mein poora karo.`,
  message: (name) => `${name} ke liye message ready hai. Abhi apne app se bhej do.`,
  finished: (t) => `"${t}" ho gaya. Shabash!`,
  updated: (t) => `"${t}" update ho gaya.`,
  failed: (t) => `"${t}" nahi ho paya.`,
  list: (n) => `${n} task:`,
  emptyList: "Iske liye list mein kuch nahi hai.",
  paid: (name) => `${name} ka payment ho gaya, note kar liya. Shabash!`,
  notPaid: "Theek hai, abhi payment nahi hua. Jab phir se karna ho, bata dena.",
  payCancelled: "Theek hai, woh payment cancel kar diya.",
  sent: "Sabse mushkil kaam yahi tha, aur tumne kar diya. Baaki kal dekhenge.",
  sentAndDone: "Message bhej diya, aur task bhi ho gaya. Himmat ka kaam tha!",
  thrownAway: "Theek hai, woh message hata diya.",
  afterAsk: (t) => `"${t}": kis cheez ke baad?`,
  ifThen: (after, t) => `Plan pakka: ${soft(after)} ke baad, "${t}".`,
  treatAsk: "Iske baad kya milega?",
  takeTreat: (reward) => `Ho gaya! Ab apna treat lo: ${soft(reward)}.`,
  freshStart: "Koi baat nahi. Kuch din nikal gaye, aisa sabke saath hota hai. Naye sire se shuru karein?",
  restarted: "Theek hai, nayi shuruaat. Kal 9 baje yaad dilaungi.",
  letGo: "Theek hai, list se hata diya. Kya nahi karna hai, yeh tay karna bhi zaroori hai.",
  again: (count, why) => `${count} baar ho gaya ki ${why === "boring" ? "yeh boring lagta hai" : "time nahi mila"}.`,
  finishesThen: (part) => `Tumhare zyada kaam ${ROMAN_PART[part]} ko poore hote hain, toh tab try karte hain.`,
  tryInstead: (failing, next) => `${ROMAN_PART[failing][0].toUpperCase()}${ROMAN_PART[failing].slice(1)} ke reminder kaam nahi kar rahe, toh ${ROMAN_PART[next]} ko try karte hain.`,
};

const hi: Phrases = {
  look: "यह ठीक है?",
  planReady: "Plan ready है।",
  fallback: "यह समझ नहीं आया। थोड़ा अलग तरह से बोलो?",
  tellMore: "थोड़ा और बताओ?",
  tangled: "हम थोड़ा उलझ गए। नए message में फिर से बताओ।",
  notOpen: "यह task अब list में open नहीं है।",
  whyAgain: "यह समझ नहीं आया। क्या रोक रहा है, थोड़े शब्दों में बताओ?",
  stillImportant: "कोई बात नहीं। क्या यह अब भी ज़रूरी है?",
  unchanged: "ठीक है, कुछ नहीं बदला।",
  done: "हो गया।",
  noTasks: "अभी कोई open task नहीं है। एक add करें?",
  whichTask: "कौन सा task?",
  whoToPay: "किसको pay करना है?",
  noUpi: (name) => `मेरे पास ${name} की UPI ID नहीं है। एक बार add कर दो, फिर मैं याद रखूँगी।`,
  kal: (t) => `"${t}": कल मतलब आने वाला कल या बीता हुआ कल?`,
  parso: (t) => `"${t}": परसों मतलब आने वाला या बीता हुआ?`,
  past: (t) => `"${t}": वह time तो निकल गया। कब रखें?`,
  unsure: (t, phrase) => `"${t}": "${phrase}" पक्का रखें?`,
  badDate: (t) => `"${t}": ऐसी कोई date नहीं है। सही date क्या है?`,
  whichDay: (t) => `"${t}": किस दिन?`,
  saved: (n) => `${n} task save हो ${n === 1 ? "गया" : "गए"}।`,
  reminder: (t, when) => `"${t}" का reminder लगा दिया: ${when}।`,
  payment: (amount, name) => `${name} के लिए ${amount} का payment ready है। अपने UPI app में पूरा करो।`,
  message: (name) => `${name} के लिए message ready है। अभी अपने app से भेज दो।`,
  finished: (t) => `"${t}" हो गया। शाबाश!`,
  updated: (t) => `"${t}" update हो गया।`,
  failed: (t) => `"${t}" नहीं हो पाया।`,
  list: (n) => `${n} task:`,
  emptyList: "इसके लिए list में कुछ नहीं है।",
  paid: (name) => `${name} का payment हो गया, note कर लिया। शाबाश!`,
  notPaid: "ठीक है, अभी payment नहीं हुआ। जब फिर से करना हो, बता देना।",
  payCancelled: "ठीक है, वह payment cancel कर दिया।",
  sent: "सबसे मुश्किल काम यही था, और तुमने कर दिया। बाकी कल देखेंगे।",
  sentAndDone: "Message भेज दिया, और task भी हो गया। हिम्मत का काम था!",
  thrownAway: "ठीक है, वह message हटा दिया।",
  afterAsk: (t) => `"${t}": किस चीज़ के बाद?`,
  ifThen: (after, t) => `Plan पक्का: ${soft(after)} के बाद, "${t}"।`,
  treatAsk: "इसके बाद क्या मिलेगा?",
  takeTreat: (reward) => `हो गया! अब अपना treat लो: ${soft(reward)}।`,
  freshStart: "कोई बात नहीं। कुछ दिन निकल गए, ऐसा सबके साथ होता है। नए सिरे से शुरू करें?",
  restarted: "ठीक है, नई शुरुआत। कल 9 बजे याद दिलाऊँगी।",
  letGo: "ठीक है, list से हटा दिया। क्या नहीं करना है, यह तय करना भी ज़रूरी है।",
  again: (count, why) => `${count} बार हो गया कि ${why === "boring" ? "यह boring लगता है" : "time नहीं मिला"}।`,
  finishesThen: (part) => `तुम्हारे ज़्यादा काम ${HINDI_PART[part]} को पूरे होते हैं, तो तब try करते हैं।`,
  tryInstead: (failing, next) => `${HINDI_PART[failing]} के reminder काम नहीं कर रहे, तो ${HINDI_PART[next]} को try करते हैं।`,
};

const PHRASES: Record<Language, Phrases> = { en, hinglish, hi };
export const phrases = (language: Language) => PHRASES[language];

const DAYS: Record<Language, [string, string] | null> = { en: null, hinglish: ["aaj", "kal"], hi: ["आज", "कल"] };

/** formatDue with today and tomorrow in the user's language. */
export function sayDue(due: string, now: number, language: Language): string {
  const days = DAYS[language];
  const text = formatDue(due, now);
  return days ? text.replace(/^Today/, days[0]).replace(/^Tomorrow/, days[1]) : text;
}
