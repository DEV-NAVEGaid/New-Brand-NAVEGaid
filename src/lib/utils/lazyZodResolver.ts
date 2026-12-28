import type { FieldValues, Resolver } from "react-hook-form";
import type { zodResolver } from "@hookform/resolvers/zod";

/**
 * zodResolver that downloads zod and the schema on the first validation. Next prefetches the
 * code of every linked page, so a static import put zod (32 KB) on pages without a form.
 */
export function lazyZodResolver<T extends FieldValues>(
  loadSchema: () => Promise<Parameters<typeof zodResolver>[0]>,
): Resolver<T> {
  return async (values, context, options) => {
    const [resolvers, schema] = await Promise.all([import("@hookform/resolvers/zod"), loadSchema()]);
    return (resolvers.zodResolver(schema) as unknown as Resolver<T>)(values, context, options);
  };
}
