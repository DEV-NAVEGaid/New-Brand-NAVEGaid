/** Persistence and cooperative worker yields must escape per-request catches. */
export class AuditCheckpointError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : "checkpoint persistence failed");
    this.name = "AuditCheckpointError";
  }
}

export function isAuditInterruption(error: unknown): boolean {
  return error instanceof Error && ["AuditYieldError", "AuditCheckpointError"].includes(error.name);
}
