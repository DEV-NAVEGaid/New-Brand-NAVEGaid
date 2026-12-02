import "server-only";
import type { DocumentReference, DocumentSnapshot } from "firebase-admin/firestore";
import { initFirebaseAdmin } from "./admin";

/**
 * Private artifact storage (CSV jobs, audit reports, checkpoints, screenshots) in Firestore, which
 * stays on the free Spark plan (Firebase Storage needs Blaze). A file is a `private_files` doc
 * (path, contentType, size, chunk count, version) plus `chunks/{version}-{i}` docs of at most 1 MB
 * each, since a Firestore doc caps at 1 MiB. Only the Admin SDK touches them; firestore.rules deny all clients.
 */
const FILES = "private_files";
const CHUNK = 1_000_000;

interface Manifest { chunks: number; version?: string }

function fileRef(path: string) {
  // Doc IDs can't contain "/"; the real path is kept in the `path` field for prefix queries.
  return initFirebaseAdmin().collection(FILES).doc(encodeURIComponent(path));
}

function chunkRefs(file: DocumentReference, { chunks, version }: Manifest) {
  // Files from the first Firestore release have no version and plain index IDs.
  return Array.from({ length: chunks }, (_, i) => file.collection("chunks").doc(version ? `${version}-${i}` : String(i)));
}

async function deleteDocs(refs: DocumentReference[]) {
  const writer = initFirebaseAdmin().bulkWriter();
  await Promise.all([...refs.map((ref) => writer.delete(ref)), writer.close()]);
}

/** `overwrite = false` fails with `code: 412` when the path exists, like a GCS ifGenerationMatch: 0. */
export async function putPrivate(path: string, data: string | Buffer, contentType: string, overwrite = true) {
  const bytes = typeof data === "string" ? Buffer.from(data) : data;
  const ref = fileRef(path);
  const manifest = { path, contentType, size: bytes.length, chunks: Math.max(1, Math.ceil(bytes.length / CHUNK)), version: crypto.randomUUID() };
  const chunks = chunkRefs(ref, manifest);
  // One commit caps at 10 MiB, so each chunk is its own write; the manifest switch then publishes
  // them in one small transaction, and readers never see a half-written file.
  await Promise.all(chunks.map((chunk, i) => chunk.set({ data: bytes.subarray(i * CHUNK, (i + 1) * CHUNK) })));
  let old: Manifest | undefined;
  try {
    old = await ref.firestore.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (current.exists && !overwrite) throw Object.assign(new Error(`Private file already exists: ${path}`), { code: 412 });
      tx.set(ref, manifest);
      return current.exists ? (current.data() as Manifest) : undefined;
    });
  } catch (error) {
    // ponytail: only a definite 412 cleans up; other commit errors may have landed, so their chunks stay orphaned.
    if ((error as { code?: unknown }).code === 412) await deleteDocs(chunks);
    throw error;
  }
  if (old) await deleteDocs(chunkRefs(ref, old)).catch((error: unknown) => {
    console.error("Private file cleanup failed", { path, error: error instanceof Error ? error.name : "UnknownError" });
  });
}

/** Null when the file is missing. `maxBytes` reads at most maxBytes + 1 bytes, so callers can detect oversize files. */
export async function getPrivate(path: string, maxBytes?: number): Promise<Buffer | null> {
  const ref = fileRef(path);
  const file = await ref.get();
  if (!file.exists) return null;
  const limit = maxBytes === undefined ? Infinity : maxBytes + 1;
  const parts = await ref.firestore.getAll(...chunkRefs(ref, file.data() as Manifest).slice(0, Math.ceil(limit / CHUNK)));
  if (parts.some((part) => !part.exists)) throw new Error(`Private file is incomplete: ${path}`);
  const bytes = Buffer.concat(parts.map((part) => part.get("data") as Buffer));
  return maxBytes === undefined ? bytes : bytes.subarray(0, limit);
}

async function removeFiles(files: DocumentSnapshot[]) {
  await deleteDocs(files.filter((file) => file.exists).flatMap((file) => [...chunkRefs(file.ref, file.data() as Manifest), file.ref]));
}

export async function deletePrivate(...paths: string[]) {
  if (!paths.length) return;
  await removeFiles(await initFirebaseAdmin().getAll(...paths.map(fileRef)));
}

export async function deletePrivatePrefix(prefix: string) {
  const files = await initFirebaseAdmin().collection(FILES)
    .where("path", ">=", prefix).where("path", "<", `${prefix}`).select("chunks", "version").get();
  await removeFiles(files.docs);
}
