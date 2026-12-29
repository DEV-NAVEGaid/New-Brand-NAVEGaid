import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

interface LegalSection {
  title: string;
  text?: string;
  items?: string[];
  outro?: string;
}

const body = "font-geist text-sm leading-relaxed text-gray-800 sm:text-base md:text-lg";
const linkClass = "underline underline-offset-4 transition-colors hover:text-accentBlue";

const tags = {
  strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
  mail: (chunks: React.ReactNode) => (
    <a href={`mailto:${String(chunks)}`} className={linkClass}>
      {chunks}
    </a>
  ),
  authority: (chunks: React.ReactNode) => (
    <a href="https://www.dataprotection.gov.cy" target="_blank" rel="noopener noreferrer" className={linkClass}>
      {chunks}
    </a>
  ),
  privacy: (chunks: React.ReactNode) => (
    <Link href="/privacy" className={linkClass}>
      {chunks}
    </Link>
  ),
};

/** Privacy policy and terms: an intro and numbered sections, all from messages. */
export default function LegalSections({ namespace }: { namespace: "PrivacyPage.content" | "TermsPage.content" }) {
  const t = useTranslations(namespace);
  const sections = t.raw("sections") as LegalSection[];

  return (
    <section className="bg-white px-page-9 py-8 text-black sm:py-10 md:py-12">
      <div className="mx-auto max-w-[1440px]">
        <div className="max-w-[900px] space-y-8 sm:space-y-12">
          <p className={body}>{t("intro")}</p>
          {sections.map((section, i) => (
            <div key={section.title} className="space-y-4 sm:space-y-6">
              <h2 className="font-outfit text-2xl font-light text-black md:text-3xl">{t(`sections.${i}.title`)}</h2>
              {section.text && <p className={body}>{t.rich(`sections.${i}.text`, tags)}</p>}
              {section.items && (
                <ul className={`list-disc space-y-2 pl-4 sm:space-y-3 sm:pl-6 ${body}`}>
                  {section.items.map((item, j) => (
                    <li key={item}>{t.rich(`sections.${i}.items.${j}`, tags)}</li>
                  ))}
                </ul>
              )}
              {section.outro && <p className={body}>{t.rich(`sections.${i}.outro`, tags)}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
