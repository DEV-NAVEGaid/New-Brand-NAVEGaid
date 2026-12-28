import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { routeClientMessages } from "@/i18n/client-messages";

/**
 * Layout for a route whose client components read a route-only namespace
 * (see `src/i18n/client-messages.ts`): gives that subtree the shared messages plus its own.
 */
export function routeMessages(route: string) {
  return async function RouteMessages({ children }: { children: React.ReactNode }) {
    const messages = routeClientMessages(await getMessages(), route);
    return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
  };
}
