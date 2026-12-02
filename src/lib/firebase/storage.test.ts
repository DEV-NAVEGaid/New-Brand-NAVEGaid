import { describe, expect, it, vi } from "vitest";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Real Firestore semantics (transactions, bytes, range queries) only exist on the emulator:
// npx -y firebase-tools@15.33.0 emulators:exec --only firestore --project demo-storage "npx vitest run src/lib/firebase/storage.test.ts"
vi.mock("server-only", () => ({}));
vi.mock("./admin", () => ({ initFirebaseAdmin: () => getFirestore(getApps()[0] ?? initializeApp({ projectId: "demo-storage" })) }));
import { deletePrivate, deletePrivatePrefix, getPrivate, putPrivate } from "./storage";

const chunkCount = async (path: string) =>
  (await getFirestore().collection("private_files").doc(encodeURIComponent(path)).collection("chunks").get()).size;

describe.runIf(process.env.FIRESTORE_EMULATOR_HOST)("firestore private storage", { timeout: 60_000 }, () => {
  const big = Buffer.from(Array.from({ length: 2_500_000 }, (_, i) => i % 251));

  it("round-trips multi-chunk files and drops stale chunks on overwrite", async () => {
    await putPrivate("t/a/source.csv", big, "text/csv");
    expect(await chunkCount("t/a/source.csv")).toBe(3);
    expect((await getPrivate("t/a/source.csv"))?.equals(big)).toBe(true);
    await putPrivate("t/a/source.csv", "naïve,ü", "text/csv");
    expect(await chunkCount("t/a/source.csv")).toBe(1);
    expect((await getPrivate("t/a/source.csv"))?.toString("utf8")).toBe("naïve,ü");
  });

  it("writes files past Firestore's 10 MiB commit cap", async () => {
    const huge = Buffer.concat(Array.from({ length: 5 }, () => big));
    await putPrivate("t/d/checkpoint.json", huge, "application/json");
    expect(await chunkCount("t/d/checkpoint.json")).toBe(13);
    expect((await getPrivate("t/d/checkpoint.json"))?.equals(huge)).toBe(true);
  });

  it("refuses to overwrite when asked, returns null when missing and bounds ranged reads", async () => {
    await putPrivate("t/b/shot.jpg", big, "image/jpeg", false);
    await expect(putPrivate("t/b/shot.jpg", Buffer.from("x"), "image/jpeg", false)).rejects.toMatchObject({ code: 412 });
    expect(await chunkCount("t/b/shot.jpg")).toBe(3);
    expect((await getPrivate("t/b/shot.jpg"))?.equals(big)).toBe(true);
    expect(await getPrivate("t/b/missing.jpg")).toBeNull();
    expect((await getPrivate("t/b/shot.jpg", 1_000_000))?.equals(big.subarray(0, 1_000_001))).toBe(true);
    await putPrivate("t/b/small.json", "{}", "application/json");
    expect((await getPrivate("t/b/small.json", 1_000_000))?.toString()).toBe("{}");
  });

  it("deletes idempotently, by path or by prefix, chunks included", async () => {
    await putPrivate("t/c/one.json", "1", "application/json");
    await putPrivate("t/c/two.json", big, "application/json");
    await putPrivate("t/cx/keep.json", "k", "application/json");
    await deletePrivate("t/c/one.json", "t/c/never-written.json");
    await deletePrivate();
    expect(await getPrivate("t/c/one.json")).toBeNull();
    await deletePrivatePrefix("t/c/");
    expect(await getPrivate("t/c/two.json")).toBeNull();
    expect(await chunkCount("t/c/two.json")).toBe(0);
    expect((await getPrivate("t/cx/keep.json"))?.toString()).toBe("k");
  });
});
