/**
 * The words of the site-preview outreach email in each language it is sent in: the HTML step
 * (outreachTemplate.ts), the plain draft (draftEmail in src/lib/outreach/outreach.ts) and the personal line
 * (src/lib/outreach/personalLine.ts). Each language has its own Saleshandy sequence (SALESHANDY_SITES_STEP_ID,
 * SALESHANDY_SITES_STEP_ID_DE, ...), so a lead gets the email in its own language.
 *
 * Plain text: the template escapes it. {name}, {line}, {rating}, {stars}, {reviews} and {optout} are filled in.
 * No server imports: the admin's email preview uses this in the browser.
 */

export const OUTREACH_LANGUAGES = ["en", "intl", "de", "fr", "nl", "id", "ar"] as const;
export type OutreachLanguage = (typeof OUTREACH_LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<OutreachLanguage, string> = {
  en: "English",
  intl: "International English",
  de: "German",
  fr: "French",
  nl: "Dutch",
  id: "Indonesian",
  ar: "Arabic",
};

export type OutreachCopy = {
  readonly subject: string;
  readonly preheader: string;
  readonly title: readonly [string, string];
  readonly hero: string;
  readonly button: string;
  readonly shotAlt: string;
  readonly greeting: string;
  /** "We came across {name} on Google {line} but couldn't find a website for you." {line} is the personal line. */
  readonly found: string;
  readonly rightNow: string;
  readonly built: string;
  /** The plain-text version of `built`, which lists what the site shows and ends in ":" before the link. */
  readonly builtList: string;
  readonly keep: string;
  readonly features: readonly { readonly title: string; readonly text: string }[];
  readonly tagline: string;
  readonly links: readonly [string, string, string];
  /** The locale of navegaid.com the footer links open (the site has en and de). */
  readonly siteLocale: "en" | "de";
  readonly why: string;
  readonly or: string;
  readonly unsubscribe: string;
  /** The personal line, dashes included: "— rated {rating} —". */
  readonly rated: string;
  readonly stars: string;
  readonly starsReviews: string;
  /** Decimal comma (4,8) instead of point (4.8). */
  readonly decimalComma: boolean;
  /** The <html lang>, when the key isn't a language code ("intl" is English). */
  readonly htmlLang?: string;
  /** Written right to left (Arabic): the email gets dir="rtl". */
  readonly rtl?: boolean;
};

export const OUTREACH_COPY: Record<OutreachLanguage, OutreachCopy> = {
  en: {
    subject: "A website for {name}",
    preheader: "Built from your Google profile · Ready to launch · No obligation",
    title: ["We built you a website.", "Take a look."],
    hero: "{name} has a strong Google profile but no website to send customers to. We turned your photos, hours and reviews into a site that's ready to launch.",
    button: "View your website",
    shotAlt: "A preview of your new website",
    greeting: "Hi {name} team,",
    found: "We came across {name} on Google {line} but couldn't find a website for you.",
    rightNow: "Right now, people who search for you see a map pin and a phone number — and not much to help them choose you.",
    built: "So we built one. It uses only what's already on your Google profile, so every detail is yours and nothing is made up.",
    builtList:
      "So we built one. It uses only what's already on your Google profile (your photos, hours, address and reviews), so every detail is yours and nothing is made up:",
    keep: "If you'd like to keep it, just reply to this email and we'll take care of the rest. If not, no problem — you won't hear from us about it again.",
    features: [
      { title: "Your photos", text: "Customers see your place before they visit." },
      { title: "Hours & address", text: "No more guessing when you're open." },
      { title: "Your Google rating", text: "Your stars, shown where customers decide." },
    ],
    tagline: "We build websites for local businesses from their Google profile.",
    links: ["Our work", "How it works", "Book a call"],
    siteLocale: "en",
    why: "You're receiving this because {name} is listed on Google without a website. Not interested? Reply “no”{optout} and we'll remove the preview.",
    or: "or",
    unsubscribe: "unsubscribe",
    rated: "— rated {rating} —",
    stars: "{stars} stars",
    starsReviews: "{stars} stars from {reviews} reviews",
    decimalComma: false,
  },
  // Plain English for readers whose first language isn't English (the UAE, Europe, Asia): short sentences, no idioms.
  // Native English countries (NATIVE_ENGLISH) get "en".
  intl: {
    htmlLang: "en",
    subject: "A website for {name}",
    preheader: "Made from your Google profile · Ready to go live · No commitment",
    title: ["We made a website for you.", "Have a look."],
    hero: "{name} has a good Google profile, but no website for customers to visit. We used your photos, opening hours and reviews to make a website that is ready to go live.",
    button: "See your website",
    shotAlt: "A preview of your new website",
    greeting: "Hello {name} team,",
    found: "We found {name} on Google {line} but we could not find a website for you.",
    rightNow: "Today, people who search for you only see a pin on the map and a phone number. That is often not enough to choose you.",
    built: "So we made one for you. It only uses information from your Google profile, so every detail is correct and comes from you.",
    builtList:
      "So we made one for you. It only uses information from your Google profile (your photos, opening hours, address and reviews), so every detail is correct and comes from you:",
    keep: "If you want to keep it, simply reply to this email and we will do the rest. If not, that is fine — we will not email you about it again.",
    features: [
      { title: "Your photos", text: "Customers can see your place before they visit." },
      { title: "Hours & address", text: "Customers always know when you are open." },
      { title: "Your Google rating", text: "Your stars, where customers make their choice." },
    ],
    tagline: "We build websites for local businesses from their Google profile.",
    links: ["Our work", "How it works", "Book a call"],
    siteLocale: "en",
    why: "You are receiving this email because {name} is on Google without a website. Not interested? Reply “no”{optout} and we will remove the preview.",
    or: "or",
    unsubscribe: "unsubscribe",
    rated: "— rated {rating} —",
    stars: "{stars} stars",
    starsReviews: "{stars} stars from {reviews} reviews",
    decimalComma: false,
  },
  de: {
    subject: "Eine Website für {name}",
    preheader: "Aus Ihrem Google-Profil erstellt · Startklar · Unverbindlich",
    title: ["Wir haben Ihnen eine Website gebaut.", "Schauen Sie rein."],
    hero: "{name} hat ein starkes Google-Profil, aber keine Website, auf die Sie Kunden schicken können. Aus Ihren Fotos, Öffnungszeiten und Bewertungen haben wir eine Website gemacht, die sofort online gehen kann.",
    button: "Ihre Website ansehen",
    shotAlt: "Eine Vorschau Ihrer neuen Website",
    greeting: "Hallo Team von {name},",
    // The line sits before "entdeckt", so the sentence reads right with or without it.
    found: "wir haben {name} bei Google {line} entdeckt, aber keine eigene Website gefunden.",
    rightNow: "Wer heute nach Ihnen sucht, sieht nur eine Markierung auf der Karte und eine Telefonnummer – und wenig, das bei der Entscheidung für Sie hilft.",
    built: "Also haben wir eine gebaut. Sie nutzt nur, was bereits in Ihrem Google-Profil steht – jedes Detail stammt von Ihnen, nichts ist erfunden.",
    builtList:
      "Also haben wir eine gebaut. Sie nutzt nur, was bereits in Ihrem Google-Profil steht (Ihre Fotos, Öffnungszeiten, Adresse und Bewertungen) – jedes Detail stammt von Ihnen, nichts ist erfunden:",
    keep: "Wenn Sie die Website behalten möchten, antworten Sie einfach auf diese E-Mail, den Rest erledigen wir. Wenn nicht, kein Problem – Sie hören dazu nichts mehr von uns.",
    features: [
      { title: "Ihre Fotos", text: "Kunden sehen Ihr Geschäft, bevor sie kommen." },
      { title: "Öffnungszeiten & Adresse", text: "Kein Rätseln mehr, wann Sie geöffnet haben." },
      { title: "Ihre Google-Bewertung", text: "Ihre Sterne, genau dort, wo Kunden entscheiden." },
    ],
    tagline: "Wir bauen Websites für lokale Unternehmen aus ihrem Google-Profil.",
    links: ["Unsere Arbeiten", "So funktioniert’s", "Gespräch buchen"],
    siteLocale: "de",
    why: "Sie erhalten diese E-Mail, weil {name} bei Google ohne Website eingetragen ist. Kein Interesse? Antworten Sie „nein“{optout}, und wir entfernen die Vorschau.",
    or: "oder",
    unsubscribe: "melden Sie sich ab",
    rated: "– mit {rating} –",
    stars: "{stars} Sternen",
    starsReviews: "{stars} Sternen aus {reviews} Bewertungen",
    decimalComma: true,
  },
  fr: {
    subject: "Un site web pour {name}",
    preheader: "Créé à partir de votre profil Google · Prêt à être mis en ligne · Sans engagement",
    title: ["Nous vous avons créé un site web.", "Jetez-y un œil."],
    hero: "{name} a un excellent profil Google, mais pas de site web vers lequel envoyer vos clients. Nous avons transformé vos photos, vos horaires et vos avis en un site prêt à être mis en ligne.",
    button: "Voir votre site web",
    shotAlt: "Un aperçu de votre nouveau site web",
    greeting: "Bonjour l’équipe {name},",
    found: "Nous avons découvert {name} sur Google {line} mais n’avons pas trouvé de site web à votre nom.",
    rightNow: "Aujourd’hui, les personnes qui vous recherchent ne voient qu’un repère sur une carte et un numéro de téléphone — et pas grand-chose pour les aider à vous choisir.",
    built: "Alors nous en avons créé un. Il n’utilise que ce qui figure déjà sur votre profil Google : chaque détail vient de vous, rien n’est inventé.",
    builtList:
      "Alors nous en avons créé un. Il n’utilise que ce qui figure déjà sur votre profil Google (vos photos, vos horaires, votre adresse et vos avis) : chaque détail vient de vous, rien n’est inventé :",
    keep: "Si vous souhaitez le garder, répondez simplement à cet e-mail et nous nous occupons du reste. Sinon, aucun problème — vous n’entendrez plus parler de nous à ce sujet.",
    features: [
      { title: "Vos photos", text: "Vos clients découvrent votre lieu avant de venir." },
      { title: "Horaires & adresse", text: "Plus besoin de deviner quand vous êtes ouvert." },
      { title: "Votre note Google", text: "Vos étoiles, là où vos clients se décident." },
    ],
    tagline: "Nous créons des sites web pour les entreprises locales à partir de leur profil Google.",
    links: ["Nos réalisations", "Comment ça marche", "Réserver un appel"],
    siteLocale: "en",
    why: "Vous recevez cet e-mail parce que {name} est référencé sur Google sans site web. Pas intéressé ? Répondez « non »{optout} et nous supprimerons l’aperçu.",
    or: "ou",
    unsubscribe: "désabonnez-vous",
    rated: "— noté {rating} —",
    stars: "{stars} étoiles",
    starsReviews: "{stars} étoiles sur {reviews} avis",
    decimalComma: true,
  },
  nl: {
    subject: "Een website voor {name}",
    preheader: "Gemaakt op basis van uw Google-profiel · Klaar voor lancering · Vrijblijvend",
    title: ["We hebben een website voor u gebouwd.", "Neem een kijkje."],
    hero: "{name} heeft een sterk Google-profiel, maar geen website om klanten naartoe te sturen. Van uw foto’s, openingstijden en reviews hebben we een website gemaakt die klaar is voor lancering.",
    button: "Bekijk uw website",
    shotAlt: "Een voorbeeld van uw nieuwe website",
    greeting: "Hallo team van {name},",
    found: "We kwamen {name} tegen op Google {line} maar konden geen website van u vinden.",
    rightNow: "Wie nu naar u zoekt, ziet alleen een speld op de kaart en een telefoonnummer — en weinig dat helpt om voor u te kiezen.",
    built: "Dus hebben we er een gebouwd. Hij gebruikt alleen wat al op uw Google-profiel staat, dus elk detail is van u en niets is verzonnen.",
    builtList:
      "Dus hebben we er een gebouwd. Hij gebruikt alleen wat al op uw Google-profiel staat (uw foto’s, openingstijden, adres en reviews), dus elk detail is van u en niets is verzonnen:",
    keep: "Wilt u de website houden? Beantwoord dan gewoon deze e-mail, dan regelen wij de rest. Zo niet, geen probleem — u hoort er niets meer over van ons.",
    features: [
      { title: "Uw foto’s", text: "Klanten zien uw zaak al voordat ze langskomen." },
      { title: "Openingstijden & adres", text: "Nooit meer raden wanneer u open bent." },
      { title: "Uw Google-score", text: "Uw sterren, precies waar klanten beslissen." },
    ],
    tagline: "Wij bouwen websites voor lokale bedrijven op basis van hun Google-profiel.",
    links: ["Ons werk", "Zo werkt het", "Plan een gesprek"],
    siteLocale: "en",
    why: "U ontvangt deze e-mail omdat {name} op Google staat zonder website. Geen interesse? Antwoord „nee”{optout} en we verwijderen het voorbeeld.",
    or: "of",
    unsubscribe: "meld u af",
    rated: "— beoordeeld met {rating} —",
    stars: "{stars} sterren",
    starsReviews: "{stars} sterren uit {reviews} reviews",
    decimalComma: true,
  },
  id: {
    subject: "Website untuk {name}",
    preheader: "Dibuat dari profil Google Anda · Siap diluncurkan · Tanpa ikatan",
    title: ["Website Anda sudah jadi.", "Silakan dilihat."],
    hero: "{name} punya profil Google yang bagus, tapi belum punya website yang bisa dikunjungi pelanggan. Kami mengubah foto, jam buka, dan ulasan Anda menjadi website yang siap diluncurkan.",
    button: "Lihat website Anda",
    shotAlt: "Pratinjau website baru Anda",
    greeting: "Halo tim {name},",
    found: "Kami melihat {name} di Google {line} tapi belum menemukan website-nya.",
    rightNow: "Saat ini, orang yang mencari Anda hanya melihat pin di peta dan nomor telepon — dan itu belum cukup untuk meyakinkan mereka memilih Anda.",
    built: "Jadi kami membuatkannya. Website ini hanya memakai apa yang sudah ada di profil Google Anda, jadi semua informasinya asli dari Anda, tidak ada yang kami tambah-tambahkan.",
    builtList:
      "Jadi kami membuatkannya. Website ini hanya memakai apa yang sudah ada di profil Google Anda (foto, jam buka, alamat, dan ulasan), jadi semua informasinya asli dari Anda, tidak ada yang kami tambah-tambahkan:",
    keep: "Kalau tertarik, cukup balas email ini, sisanya kami yang urus. Kalau tidak, tidak masalah — kami tidak akan menghubungi Anda lagi soal ini.",
    features: [
      { title: "Foto Anda", text: "Pelanggan bisa melihat tempat Anda sebelum datang." },
      { title: "Jam buka & alamat", text: "Pelanggan tak perlu lagi menebak jam buka Anda." },
      { title: "Rating Google Anda", text: "Rating Anda terlihat saat pelanggan sedang memilih." },
    ],
    tagline: "Kami membuat website untuk usaha lokal dari profil Google mereka.",
    links: ["Hasil kerja kami", "Cara kerjanya", "Jadwalkan panggilan"],
    siteLocale: "en",
    why: "Anda menerima email ini karena {name} terdaftar di Google tanpa website. Tidak tertarik? Balas “tidak”{optout} dan kami akan menghapus pratinjaunya.",
    or: "atau",
    unsubscribe: "berhenti berlangganan",
    rated: "— dengan rating {rating} —",
    stars: "{stars} bintang",
    starsReviews: "{stars} bintang dari {reviews} ulasan",
    decimalComma: true,
  },
  // Modern Standard Arabic, addressing the business in the polite plural. The site links stay English: navegaid.com
  // has no Arabic pages.
  ar: {
    subject: "موقع إلكتروني لـ {name}",
    preheader: "مُنشأ من ملفكم على Google · جاهز للإطلاق · دون أي التزام",
    title: ["أنشأنا لكم موقعًا إلكترونيًا.", "ألقوا نظرة."],
    hero: "{name} لديه ملف قوي على Google، لكن لا يوجد موقع إلكتروني يمكن توجيه العملاء إليه. حوّلنا صوركم ومواعيد العمل والتقييمات إلى موقع جاهز للإطلاق.",
    button: "شاهدوا موقعكم",
    shotAlt: "معاينة لموقعكم الجديد",
    greeting: "مرحبًا فريق {name}،",
    found: "وجدنا {name} على Google {line} لكننا لم نجد موقعًا إلكترونيًا لكم.",
    rightNow: "حاليًا، من يبحث عنكم يرى فقط علامة على الخريطة ورقم هاتف — وهذا لا يكفي لإقناعه باختياركم.",
    built: "لذلك أنشأنا موقعًا لكم. يعتمد فقط على ما هو موجود في ملفكم على Google، فكل التفاصيل منكم ولا شيء مُختلَق.",
    builtList:
      "لذلك أنشأنا موقعًا لكم. يعتمد فقط على ما هو موجود في ملفكم على Google (الصور ومواعيد العمل والعنوان والتقييمات)، فكل التفاصيل منكم ولا شيء مُختلَق:",
    keep: "إذا رغبتم في الاحتفاظ به، يكفي الرد على هذه الرسالة ونحن نتولى الباقي. وإن لم ترغبوا، فلا مشكلة — لن نتواصل معكم بشأنه مرة أخرى.",
    features: [
      { title: "صوركم", text: "يرى العملاء مكانكم قبل زيارته." },
      { title: "مواعيد العمل والعنوان", text: "لا حاجة بعد اليوم لتخمين أوقات عملكم." },
      { title: "تقييمكم على Google", text: "نجومكم تظهر حيث يتخذ العملاء قرارهم." },
    ],
    tagline: "ننشئ مواقع إلكترونية للأنشطة التجارية المحلية من ملفاتها على Google.",
    links: ["أعمالنا", "كيف نعمل", "احجزوا مكالمة"],
    siteLocale: "en",
    why: "تصلكم هذه الرسالة لأن {name} مُدرج على Google دون موقع إلكتروني. غير مهتمين؟ ردّوا بـ «لا»{optout} وسنحذف المعاينة.",
    or: "أو",
    unsubscribe: "ألغوا الاشتراك",
    rated: "— بتقييم {rating} —",
    stars: "{stars} من 5 نجوم",
    starsReviews: "{stars} من 5 نجوم ({reviews} مراجعة)",
    decimalComma: false,
    rtl: true,
  },
};

/** Fills {key} placeholders; a key not given stays as it is. */
export const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);

// The sheet's Language column as people write it (the site engine reads the same words: generator/scripts/parse_leads.py).
const LANGUAGE_WORDS: Record<string, OutreachLanguage> = {
  en: "en", english: "en", inggris: "en", "bahasa inggris": "en",
  de: "de", deutsch: "de", german: "de", jerman: "de",
  fr: "fr", french: "fr", "français": "fr", francais: "fr", prancis: "fr",
  nl: "nl", dutch: "nl", nederlands: "nl", belanda: "nl",
  id: "id", indonesian: "id", indonesia: "id", "bahasa indonesia": "id",
  ar: "ar", arabic: "ar", arab: "ar", "العربية": "ar", "عربي": "ar",
};

// Only when the Language column is empty: countries with one language we email in. CH and BE have several, so no.
const COUNTRY_LANGUAGE: Record<string, OutreachLanguage> = {
  DE: "de", AT: "de", LI: "de", FR: "fr", NL: "nl", ID: "id",
  // Gulf and nearby Arabic-speaking countries. In the UAE many businesses work in English: write English in the
  // sheet's Language column for those, and they get the English email.
  AE: "ar", SA: "ar", QA: "ar", KW: "ar", BH: "ar", OM: "ar", JO: "ar", EG: "ar",
};

// Countries where English is the first language: their English leads get "en", English leads elsewhere "intl".
const NATIVE_ENGLISH = new Set(["GB", "UK", "US", "AU", "CA", "IE", "NZ"]);

/**
 * The email's language for a lead: its Language column, else its Country, else English. English (and a language
 * we have no email in, Spanish say) is "en" for a lead in a native English country or with no country, and plain
 * international English ("intl") for one anywhere else.
 */
export function outreachLanguage(lead: { language?: string; country?: string; [column: string]: unknown }): OutreachLanguage {
  const word = (lead.language ?? "").trim().toLowerCase();
  const country = (lead.country ?? "").trim().toUpperCase();
  const language = word ? (LANGUAGE_WORDS[word] ?? "en") : (COUNTRY_LANGUAGE[country] ?? "en");
  return language === "en" && country && !NATIVE_ENGLISH.has(country) ? "intl" : language;
}
