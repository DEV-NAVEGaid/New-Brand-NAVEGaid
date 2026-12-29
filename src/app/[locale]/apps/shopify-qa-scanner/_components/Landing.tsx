import { useRef, useState, type FormEvent, type RefObject } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  BadgeCheck,
  Blocks,
  Braces,
  Check,
  Gauge,
  Globe,
  Languages,
  LayoutTemplate,
  Link2,
  ListChecks,
  Loader,
  LockOpen,
  Mail,
  MessageSquareWarning,
  Minus,
  PanelsTopLeft,
  Plus,
  ScanSearch,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Terminal,
  X,
} from "lucide-react";
import { gsap, offscreen } from "@/lib/utils/animation";
import { MONITORLY_APP_STORE_URL } from "../../links";
import type { AuditLocale } from "../copy";
import type { LandingCopy, LandingIcon } from "../landing-copy";
import styles from "./landing.module.css";

const ICONS: Record<LandingIcon, typeof Link2> = {
  link: Link2, gauge: Gauge, search: Search, braces: Braces, terminal: Terminal, languages: Languages,
  badge: BadgeCheck, smartphone: Smartphone, globe: Globe, scan: ScanSearch, list: ListChecks, store: Store,
  panels: PanelsTopLeft, blocks: Blocks, layout: LayoutTemplate, message: MessageSquareWarning,
};

export interface LandingProps {
  readonly copy: LandingCopy;
  readonly locale: AuditLocale;
  readonly domain: string;
  readonly onDomainChange: (value: string) => void;
  readonly onSubmit: (event: FormEvent) => void;
  readonly submitting: boolean;
  readonly formError: string;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly resume: { readonly host: string; readonly onOpen: () => void; readonly onForget: () => void } | null;
}

function SectionLabel({ index, label }: { index: string; label: string }) {
  return (
    <p className={styles.sectionLabel}>
      <span>{index}</span>
      <i aria-hidden="true" />
      {label}
    </p>
  );
}

export function Landing(props: LandingProps) {
  const { copy, locale } = props;
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      offscreen("[data-reveal]").forEach((element) => {
        gsap.from(element, {
          y: 28,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 88%", once: true },
        });
      });
      // The product shot settles into place as the hero scrolls away.
      gsap.fromTo(
        "[data-hero-shot]",
        { y: 40, rotateX: 8, transformPerspective: 1600 },
        { y: 0, rotateX: 0, ease: "none", scrollTrigger: { trigger: "[data-hero-shot]", start: "top bottom", end: "top 35%", scrub: true } },
      );
    },
    { scope: root },
  );

  return (
    <main ref={root} className={`screen-sections ${styles.page}`} lang={locale}>
      <Hero {...props} />
      <Risk copy={copy} />
      <How copy={copy} />
      <Access copy={copy} />
      <Catalogue copy={copy} />
      <Ai copy={copy} />
      <Audiences copy={copy} />
      <Monitoring copy={copy} />
      <Unlock copy={copy} inputRef={props.inputRef} />
      <Faq copy={copy} locale={locale} />
    </main>
  );
}

function Hero({ copy, domain, onDomainChange, onSubmit, submitting, formError, inputRef, resume }: LandingProps) {
  return (
    <section className={styles.hero} aria-labelledby="sqa-hero-title">
      <div className={styles.heroBackdrop} aria-hidden="true" />
      <div className={styles.heroInner}>
        <h1 id="sqa-hero-title" className={styles.heroTitle}>
          {/* Real space before the break so crawlers and screen readers don't join the two sentences. */}
          {copy.heroTitle[0]}{" "}
          <br />
          {copy.heroTitle[1]}
        </h1>
        <p className={styles.heroSubtitle}>{copy.heroSubtitle}</p>
        <form className={styles.heroForm} onSubmit={onSubmit} noValidate>
          <label className={styles.srOnly} htmlFor="sqa-domain">{copy.domainLabel}</label>
          <div className={styles.domainField} data-invalid={formError ? "true" : undefined}>
            <Globe aria-hidden="true" />
            <input
              ref={inputRef}
              id="sqa-domain"
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={copy.domainPlaceholder}
              value={domain}
              aria-invalid={formError ? true : undefined}
              aria-describedby={formError ? "sqa-domain-error" : "sqa-domain-notes"}
              onChange={(event) => onDomainChange(event.target.value)}
            />
            <button type="submit" className={styles.blueButton} disabled={submitting}>
              {submitting ? <Loader className={styles.spin} aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
              {submitting ? copy.starting : copy.run}
            </button>
          </div>
          {formError ? (
            <p id="sqa-domain-error" className={styles.heroError} role="alert"><X aria-hidden="true" />{formError}</p>
          ) : (
            <ul id="sqa-domain-notes" className={styles.heroNotes}>
              {copy.heroNotes.map((note) => <li key={note}><ShieldCheck aria-hidden="true" />{note}</li>)}
            </ul>
          )}
        </form>
        {resume && (
          <div className={styles.resume}>
            <button type="button" onClick={resume.onOpen}>{copy.resume.replace("{host}", resume.host)} <ArrowRight aria-hidden="true" /></button>
            <button type="button" className={styles.resumeForget} onClick={resume.onForget}>{copy.resumeDismiss}</button>
          </div>
        )}
      </div>
      <div className={styles.shotStack} data-hero-shot>
        <Image className={styles.shotBack} src="/apps/sqa/workspace-back.webp" alt="" width={1063} height={633} aria-hidden="true" loading="eager" />
        <Image className={styles.shotMid} src="/apps/sqa/workspace-mid.webp" alt="" width={1119} height={665} aria-hidden="true" loading="eager" />
        <Image className={styles.shotFront} src="/apps/sqa/workspace-front.webp" alt={copy.heroShotAlt} width={2350} height={1398} quality={90} priority sizes="(max-width: 1240px) 92vw, 1175px" />
      </div>
    </section>
  );
}

function Risk({ copy }: { copy: LandingCopy }) {
  const risk = copy.risk;
  return (
    <section className={`${styles.section} ${styles.split}`} aria-labelledby="sqa-risk">
      <div data-reveal>
        <SectionLabel index={risk.index} label={risk.label} />
        <h2 id="sqa-risk" className={styles.h2}>{risk.title}</h2>
        <p className={styles.lead}>{risk.description}</p>
        <div className={styles.metric}>
          <p>{risk.metric}</p>
          <small>{risk.context}</small>
        </div>
      </div>
      <ol className={styles.problems}>
        {risk.items.map((item) => (
          <li key={item.number} data-reveal>
            <span className={styles.problemNumber}>{item.number}</span>
            <div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
            <span className={styles.redBadge}>{item.badge}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function How({ copy }: { copy: LandingCopy }) {
  const how = copy.how;
  return (
    <section className={styles.section} aria-labelledby="sqa-how">
      <div className={styles.sectionHead} data-reveal>
        <div>
          <SectionLabel index={how.index} label={how.label} />
          <h2 id="sqa-how" className={styles.h2}>{how.title}</h2>
        </div>
        <span className={styles.greenBadge}>{how.badge}</span>
      </div>
      <ol className={styles.steps}>
        {how.steps.map((step, index) => {
          const Icon = ICONS[step.icon];
          return (
            <li key={step.title} className={styles.step} data-reveal>
              <div className={styles.stepTop}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <i className={styles.iconTile}><Icon aria-hidden="true" /></i>
              </div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <small>{step.meta}</small>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Access({ copy }: { copy: LandingCopy }) {
  const access = copy.access;
  return (
    <section className={styles.dark} aria-labelledby="sqa-access">
      <div className={`${styles.darkInner} ${styles.split}`}>
        <div data-reveal>
          <span className={styles.greenBadge}>{access.badge}</span>
          <h2 id="sqa-access" className={`${styles.h2} ${styles.h2Light}`}>{access.title}</h2>
          <p className={styles.leadLight}>{access.description}</p>
        </div>
        <table className={styles.accessTable} data-reveal>
          <thead>
            <tr>
              <th scope="col">{access.columns[0]}</th>
              <th scope="col">{access.columns[1]}</th>
              <th scope="col" className={styles.accessUnlock}>{access.columns[2]}</th>
            </tr>
          </thead>
          <tbody>
            {access.rows.map((row) => (
              <tr key={row.feature}>
                <th scope="row">{row.feature}</th>
                <td>
                  <span className={row.freeIncluded ? styles.accessIncluded : styles.accessLocked}>
                    {row.freeIncluded ? <Check aria-hidden="true" /> : <Minus aria-hidden="true" />}
                    {row.free}
                  </span>
                </td>
                <td><span className={styles.accessUnlocked}><LockOpen aria-hidden="true" />{row.unlocked}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Catalogue({ copy }: { copy: LandingCopy }) {
  const catalogue = copy.catalogue;
  return (
    <section className={styles.section} aria-labelledby="sqa-catalogue">
      <div className={styles.sectionHead} data-reveal>
        <div>
          <SectionLabel index={catalogue.index} label={catalogue.label} />
          <h2 id="sqa-catalogue" className={styles.h2}>{catalogue.title}</h2>
        </div>
        <div className={styles.method}>
          <span className={styles.greenBadge}>{catalogue.badge}</span>
          <p>{catalogue.method}</p>
        </div>
      </div>
      <ul className={styles.categories}>
        {catalogue.categories.map((category) => {
          const Icon = ICONS[category.icon];
          return (
            <li key={category.code} className={styles.category} data-reveal>
              <div className={styles.categoryTop}>
                <i className={styles.iconTile}><Icon aria-hidden="true" /></i>
                <span>{category.code}</span>
              </div>
              <h3>{category.title}</h3>
              <p>{category.description}</p>
              <small>{category.coverage}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Ai({ copy }: { copy: LandingCopy }) {
  const ai = copy.ai;
  return (
    <section className={styles.blue} aria-labelledby="sqa-ai">
      <div className={`${styles.blueInner} ${styles.split}`}>
        <div data-reveal>
          <p className={styles.aiLabel}><Sparkles aria-hidden="true" />{ai.label}</p>
          <h2 id="sqa-ai" className={styles.h2}>{ai.title[0]}{" "}<br />{ai.title[1]}</h2>
          <p className={styles.leadBlue}>{ai.description}</p>
          <span className={styles.blueBadge}>{ai.badge}</span>
        </div>
        <ul className={styles.observations}>
          {ai.observations.map((observation) => {
            const Icon = ICONS[observation.icon];
            return (
              <li key={observation.title} data-reveal>
                <Icon aria-hidden="true" />
                <div>
                  <b>{observation.title}</b>
                  <small>{observation.source}</small>
                </div>
                <span className={styles.blueBadge}>{ai.review}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Audiences({ copy }: { copy: LandingCopy }) {
  const audiences = copy.audiences;
  return (
    <section className={styles.section} aria-labelledby="sqa-audiences">
      <div className={styles.sectionHead} data-reveal>
        <div>
          <SectionLabel index={audiences.index} label={audiences.label} />
          <h2 id="sqa-audiences" className={styles.h2}>{audiences.title}</h2>
        </div>
        <p className={styles.sideLead}>{audiences.description}</p>
      </div>
      <ul className={styles.audienceCards}>
        {audiences.cards.map((card) => {
          const Icon = ICONS[card.icon];
          return (
            <li key={card.audience} className={styles.audienceCard} data-reveal>
              <div className={styles.audienceTop}>
                <Icon aria-hidden="true" />
                <span>{card.audience}</span>
              </div>
              <h3>{card.title}</h3>
              <p>{card.description}</p>
              <ul>{card.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}</ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Monitoring({ copy }: { copy: LandingCopy }) {
  const monitoring = copy.monitoring;
  return (
    <section className={styles.dark} aria-labelledby="sqa-monitoring">
      <div className={`${styles.darkInner} ${styles.split}`}>
        <div data-reveal>
          <p className={styles.eyebrowLight}>{monitoring.eyebrow}</p>
          <h2 id="sqa-monitoring" className={`${styles.h2} ${styles.h2Light}`}>{monitoring.title}</h2>
          <p className={styles.leadLight}>{monitoring.description}</p>
          <a
            className={styles.blueButtonSquare}
            href={`${MONITORLY_APP_STORE_URL}?utm_source=navegaid&utm_medium=sqa_landing`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ArrowRight aria-hidden="true" />
            {monitoring.cta}
          </a>
        </div>
        <ol className={styles.timeline} data-reveal>
          {monitoring.events.map((event) => (
            <li key={event.time}>
              <span className={styles.timelineTime}>{event.time}</span>
              <div>
                <b>{event.title}</b>
                <small>{event.description}</small>
              </div>
              <span className={styles.timelineState}>{event.state}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Unlock({ copy, inputRef }: { copy: LandingCopy; inputRef: RefObject<HTMLInputElement | null> }) {
  const unlock = copy.unlock;
  const [notice, setNotice] = useState(false);
  // Unlocking needs a finished audit: send the visitor to the domain form instead of collecting an orphan email.
  // Not a <form>, like the report's unlock gate: GTM's form listeners would put the typed email in dataLayer.
  const submit = () => {
    setNotice(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 500);
  };
  return (
    <section className={styles.blue} aria-labelledby="sqa-unlock">
      <div className={`${styles.blueInner} ${styles.split}`}>
        <div data-reveal>
          <span className={styles.blueBadge}>{unlock.badge}</span>
          <h2 id="sqa-unlock" className={styles.h2}>{unlock.title}</h2>
          <p className={styles.leadBlue}>{unlock.description}</p>
        </div>
        <div className={styles.unlockForm} data-reveal>
          <label className={styles.srOnly} htmlFor="sqa-landing-email">{unlock.emailLabel}</label>
          <div className={styles.emailField}>
            <Mail aria-hidden="true" />
            <input
              id="sqa-landing-email" type="email" autoComplete="email" placeholder={unlock.placeholder} enterKeyHint="go"
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } }}
            />
            <button type="button" className={styles.blueButton} onClick={submit}>{unlock.cta}</button>
          </div>
          {notice && <p className={styles.unlockNotice} role="status">{unlock.needsAudit}</p>}
        </div>
      </div>
    </section>
  );
}

function Faq({ copy, locale }: { copy: LandingCopy; locale: AuditLocale }) {
  const faq = copy.faq;
  return (
    <section className={`${styles.section} ${styles.split}`} aria-labelledby="sqa-faq">
      <div data-reveal>
        <SectionLabel index={faq.index} label={faq.label} />
        <h2 id="sqa-faq" className={styles.h2}>{faq.title}</h2>
        <p className={styles.support}>
          {faq.supportBefore} <a href={`/${locale}/contact`}>{faq.supportLink}</a>
        </p>
      </div>
      <div className={styles.faqList}>
        {faq.items.map((item, index) => (
          <details key={item.question} name="sqa-faq" open={index === 0} className={styles.faqItem}>
            <summary>
              {item.question}
              <Plus className={styles.faqPlus} aria-hidden="true" />
              <Minus className={styles.faqMinus} aria-hidden="true" />
            </summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
