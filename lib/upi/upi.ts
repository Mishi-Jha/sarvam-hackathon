/** UPI rules shared by the server and the browser. No server code here. */

export type Contact = { id: string; name: string; upiId: string };

/** Such as name@bank. Only these characters, so the ID is safe to put in a link as it is. */
export const UPI_ID = /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,63}$/i;

const words = (name: string) => nameKey(name).split(" ");

/** Two contacts with the same key would be the same name to a listener. */
export const nameKey = (name: string) => name.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

// Consonants only, because vowels are spelled in many ways: राहुल, Rahul and Raahul are all "rhl".
const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "ch", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d",
  ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "f", ब: "b", भ: "bh", म: "m", य: "", र: "r",
  ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h", "ं": "n", "ँ": "n",
};
const DEVANAGARI = /[\u0900-\u097f]/;
const sound = (word: string) =>
  [...word.normalize("NFD")]
    .map((c) => (DEVANAGARI.test(c) ? (CONSONANTS[c] ?? "") : c))
    .join("")
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/[^a-z]|[aeiouy]/g, "")
    .replace(/(.)\1+/g, "$1");

/** True when one name is in Devanagari, the other in Roman letters, and they sound alike. */
function soundsLike(a: string, b: string) {
  if (DEVANAGARI.test(a) === DEVANAGARI.test(b)) return false;
  const [spoken, saved] = [words(a).map(sound), words(b).map(sound)];
  return spoken.every((w) => w && saved.includes(w));
}

/**
 * Finds who the user means. "sure" is false for a looser match, such as "Rahul Sharma" when only
 * "Rahul" is saved or a name in another script, because that may be someone else.
 */
export function findContact(spoken: string, contacts: Contact[]): { found: Contact[]; sure: boolean } {
  const exact = contacts.filter((c) => nameKey(c.name) === nameKey(spoken));
  if (exact.length) return { found: exact, sure: true };
  const wanted = words(spoken);
  const within = contacts.filter((c) => wanted.every((w) => words(c.name).includes(w)));
  if (within.length) return { found: within, sure: within.length === 1 };
  const similar = contacts.filter((c) => words(c.name).every((w) => wanted.includes(w)) || soundsLike(spoken, c.name));
  return { found: similar, sure: false };
}

export const formatRupees = (rupees: number) =>
  `₹${rupees.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** Opens the user's UPI app with the payment filled in. They still confirm it there with their PIN. */
export function upiLink(payment: { name: string; upiId: string; amountPaise: number; note: string | null }): string {
  if (!UPI_ID.test(payment.upiId)) throw new Error("Not a valid UPI ID.");
  const fields = [
    `pa=${payment.upiId}`,
    `pn=${encodeURIComponent(payment.name)}`,
    `am=${(payment.amountPaise / 100).toFixed(2)}`,
    "cu=INR",
    ...(payment.note ? [`tn=${encodeURIComponent(payment.note)}`] : []),
  ];
  return `upi://pay?${fields.join("&")}`;
}
