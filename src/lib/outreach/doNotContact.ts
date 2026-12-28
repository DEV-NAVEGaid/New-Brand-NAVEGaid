import { resolveMx } from "node:dns/promises";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { EMAIL_RE } from "./outreach";

/**
 * Who AI readiness never emails (OTH-233/236): a store's domain (and its subdomains) or one address, with why.
 * Checked at Sync (the row is skipped and never scanned), at Scan and at Approve & send. Saleshandy's bounces and
 * unsubscribes land here by themselves (checkReplies in aiReadiness.ts); existing clients, opt-outs by reply and
 * anything else are added in the panel. One Firestore doc per entry in ai_readiness_dnc. SQA outbound shares the list
 * (MAS-548): its stores go on as "sqa" before a batch goes out (claimForSqa in aiReadiness.ts), so no store gets both.
 */
export const DNC_REASONS = ["opt-out", "client", "bounced", "manual", "sqa"] as const;
export type DncReason = (typeof DNC_REASONS)[number];

export interface DncEntry {
  value: string; // "shop.de" or "owner@shop.de", lower case
  reason: DncReason;
  note: string;
  addedAt: string;
}

const dnc = () => initFirebaseAdmin().collection("ai_readiness_dnc");
// A doc id can't hold "/", which an address's local part may.
const docId = (value: string) => encodeURIComponent(value);

/** "https://www.Shop.de/de/" -> "shop.de"; null when the cell holds no web address. */
export function storeDomain(cell: string): string | null {
  const text = cell.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes(".") ? url.hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

/** What the list keeps for "Owner@Shop.de" or "https://www.shop.de/x": the address or the domain; null when it's neither. */
export function dncValue(input: string): string | null {
  const text = input.trim().toLowerCase();
  // One value has no spaces. The URL parser would drop a tab: "Acme<tab>acme.de" would come out as "acmeacme.de".
  if (/\s/.test(text)) return null;
  if (text.includes("@")) return EMAIL_RE.test(text) ? text : null;
  return storeDomain(text);
}

/** Every entry, newest first. One read each: the list stays short (bounces, opt-outs, clients). */
export async function listDnc(): Promise<DncEntry[]> {
  const snap = await dnc().get();
  return snap.docs.map((d) => d.data() as DncEntry).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

export const loadDnc = async () => new Map((await listDnc()).map((e) => [e.value, e]));

/** "eu.shop.de" -> ["eu.shop.de", "shop.de"]: an entry for a domain covers its subdomains. */
const withParents = (domain: string) => {
  const parts = domain.split(".");
  return parts.slice(0, -1).map((_, i) => parts.slice(i).join("."));
};

/** The entry that covers any of these domains or addresses (an address is covered by its domain too), or null. */
export function dncHit<T>(list: Map<string, T>, ...values: (string | null | undefined)[]): T | null {
  for (const raw of values) {
    const value = raw?.trim().toLowerCase().replace(/^www\./, "");
    if (!value) continue;
    const at = value.lastIndexOf("@");
    for (const key of at >= 0 ? [value, ...withParents(value.slice(at + 1))] : withParents(value)) {
      const hit = list.get(key);
      if (hit) return hit;
    }
  }
  return null;
}

export const dncText = (e: DncEntry) => `On the do-not-contact list (${e.reason}${e.note ? `: ${e.note}` : ""})`;

/**
 * Adds each value that isn't on the list yet; an entry already there keeps its reason (a bounce doesn't turn a client
 * into "bounced"), except "sqa", which any other reason replaces. Returns what was added and what isn't an address
 * or a domain.
 */
export async function addDnc(values: string[], reason: DncReason, note = ""): Promise<{ added: string[]; invalid: string[] }> {
  const added: string[] = [];
  const invalid: string[] = [];
  for (const input of values) {
    if (!input.trim()) continue;
    const value = dncValue(input);
    if (!value) {
      invalid.push(input.trim());
      continue;
    }
    const entry: DncEntry = { value, reason, note: note.trim().slice(0, 300), addedAt: new Date().toISOString() };
    try {
      await dnc().doc(docId(value)).create(entry);
      added.push(value);
    } catch (err) {
      if ((err as { code?: number }).code !== 6) throw err; // 6: ALREADY_EXISTS, keep the first reason
      // ...unless that was "sqa", which only says SQA outbound emailed the store. An opt-out or bounce after that email
      // must show, or the next SQA batch would read the store as its own (claimForSqa) and email it again.
      const ref = dnc().doc(docId(value));
      if (reason !== "sqa" && (await ref.get()).data()?.reason === "sqa") {
        await ref.set(entry);
        added.push(value);
      }
    }
  }
  return { added, invalid };
}

export async function removeDnc(input: string) {
  const value = dncValue(input);
  if (!value) throw new Error("Give an email address or a domain");
  await dnc().doc(docId(value)).delete();
}

/** Why mail to this address can't arrive, or null. A DNS error that isn't an answer (timeout, SERVFAIL) isn't a no. */
export async function mailProblem(email: string): Promise<string | null> {
  const domain = email.slice(email.lastIndexOf("@") + 1);
  try {
    const records = await resolveMx(domain);
    // RFC 7505 null MX ("."), which Node reads as an empty exchange: the domain takes no mail.
    if (records.every((r) => r.exchange === "" || r.exchange === ".")) return `${domain} takes no email (null MX record).`;
    return null;
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ENOTFOUND") return `${domain} doesn't exist, so ${email} can't receive email.`;
    // ponytail: no MX means mail falls back to the A record (RFC 5321), but such domains almost never take mail;
    // treated as a bounce, which costs the new mailbox more than one skipped store.
    if (code === "ENODATA") return `${domain} has no mail server (no MX record), so ${email} can't receive email.`;
    return null;
  }
}
