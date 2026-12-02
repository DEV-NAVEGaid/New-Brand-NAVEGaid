import "server-only";
import { deletePrivate, deletePrivatePrefix, getPrivate, putPrivate } from "@/lib/firebase/storage";
import { shopDomain } from "./security";

export function artifactPrefix(shop: string, installationId?: string) {
  if (installationId && !/^[a-f0-9-]{36}$/.test(installationId)) throw new Error("Invalid installation ID");
  return `sqa-shopify/${shopDomain(shop)}/${installationId ? installationId + "/" : ""}`;
}

export async function writeArtifact(path: string, value: unknown) {
  await putPrivate(path, JSON.stringify(value), "application/json");
}

export async function writeScreenshot(path: string, bytes: Buffer) {
  await putPrivate(path, bytes, "image/jpeg", false);
}

export async function readScreenshot(path: string) {
  const bytes = await getPrivate(path);
  if (!bytes) throw new Error("Private screenshot unavailable.");
  return bytes;
}

export async function readArtifact<T>(path: string): Promise<T> {
  const bytes = await getPrivate(path);
  if (!bytes) throw new Error("Private scan artifact is unavailable.");
  return JSON.parse(bytes.toString("utf8")) as T;
}

export async function deleteArtifact(path: string) { await deletePrivate(path); }

/** Delete all pages of a tenant's private artifacts; a partial failure is retried by the worker. */
export async function deleteShopArtifacts(shop: string, installationId: string) {
  await deletePrivatePrefix(artifactPrefix(shop, installationId));
}
