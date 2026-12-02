import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { isPluginKey, isReason } from "@/lib/schemas/pluginFeedback";
import { verifiedMerchant } from "@/lib/utils/pluginFeedbackLink";
import PluginFeedback from "./_components/PluginFeedback";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata.pluginFeedback" });

  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false, follow: false },
    alternates: { canonical: `/${locale}/plugin-feedback` },
  };
}

// Reached from the uninstall email:
// /plugin-feedback?plugin=prodspin&merchant=<shop>.myshopify.com&sig=<hmac>&reason=<reason>[&chat=1]
export default async function PluginFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const param = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  };

  const plugin = param("plugin");
  if (!isPluginKey(plugin)) notFound();
  const sig = param("sig");
  const merchant = verifiedMerchant(plugin, param("merchant"), sig);
  const reason = param("reason");

  return (
    <PluginFeedback
      plugin={plugin}
      merchant={merchant}
      sig={merchant ? sig : ""}
      initialReason={isReason(reason) ? reason : null}
      openChatOnLoad={param("chat") === "1"}
    />
  );
}
