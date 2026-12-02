import { z } from "zod";

/**
 * Admin API request/query schemas
 */

// Retry request — supports single or bulk
export const retryRequestSchema = z.union([
  z.object({ queueId: z.string().min(1) }),
  z.object({ queueIds: z.array(z.string().min(1)).min(1).max(50) }),
]);

// Delete (archive) request
export const deleteRequestSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  type: z.enum(["hero", "contact", "pricing"]),
});

// Mark submissions read / unread
export const readRequestSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  type: z.enum(["hero", "contact", "pricing"]),
  read: z.boolean(),
});

// Submissions query params
export const submissionsQuerySchema = z.object({
  type: z.enum(["hero", "contact", "pricing"]).default("hero"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().default("all"),
  search: z.string().default(""),
  dateFrom: z.string().default(""),
  dateTo: z.string().default(""),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  read: z.enum(["all", "unread", "read"]).default("all"),
});
