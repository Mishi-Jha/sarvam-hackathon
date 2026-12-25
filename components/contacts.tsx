"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Contact } from "@/lib/upi/upi";
import { api, json } from "./api";

type FormProps = { name?: string; onSaved: (contact: Contact) => void };

/** Typed, not spoken: one misheard letter in a UPI ID would pay a stranger. */
export function ContactForm({ name: suggested = "", onSaved }: FormProps) {
  const [name, setName] = useState(suggested);
  const [upiId, setUpiId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const contact = await api<Contact>("/api/contacts", json("POST", { name, upiId }));
      setName("");
      setUpiId("");
      onSaved(contact);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="flex flex-col gap-3">
      <label className="font-semibold">
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="off" className="field mt-1 block w-full font-normal" />
      </label>
      <label className="font-semibold">
        UPI ID
        <input
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          required
          maxLength={130}
          placeholder="name@bank"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          className="field mt-1 block w-full font-normal"
        />
      </label>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button disabled={saving || !name.trim() || !upiId.trim()} className="min-h-12 rounded-full bg-ink px-6 font-bold text-white disabled:opacity-40">
        Save contact
      </button>
    </form>
  );
}

/** Settings section with everyone the user can pay. */
export function Contacts() {
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let open = true;
    api<{ contacts: Contact[] }>("/api/contacts", { cache: "no-store" }).then(
      (list) => open && setContacts(list.contacts),
      (e: Error) => open && setError(e.message),
    );
    return () => {
      open = false;
    };
  }, []);

  async function remove(id: string) {
    setError(null);
    try {
      await api(`/api/contacts/${id}`, { method: "DELETE" });
      setContacts((all) => all?.filter((c) => c.id !== id) ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section>
      <h2 className="text-lg font-bold">People you pay</h2>
      <p className="text-muted">KaamAI fills in the payment. You finish it in your own UPI app.</p>
      <ul className="mt-2">
        {contacts?.map((c) => (
          <li key={c.id} className="flex items-center gap-3 border-b border-line py-2">
            <div className="min-w-0 flex-1">
              <p className="font-semibold [overflow-wrap:anywhere]">{c.name}</p>
              <p className="text-muted [overflow-wrap:anywhere]">{c.upiId}</p>
            </div>
            <button onClick={() => void remove(c.id)} aria-label={`Remove ${c.name}`} className="min-h-12 px-2 font-semibold underline underline-offset-4">
              Remove
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 font-semibold text-danger">{error}</p>}
      <div className="mt-3">
        {adding ? (
          <ContactForm
            onSaved={(contact) => {
              setContacts((all) => [...(all ?? []), contact]);
              setAdding(false);
            }}
          />
        ) : (
          <button onClick={() => setAdding(true)} className="min-h-12 rounded-full border-2 border-ink px-5 font-bold">
            Add a contact
          </button>
        )}
      </div>
    </section>
  );
}
