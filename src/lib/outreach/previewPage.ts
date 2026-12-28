import { load, type CheerioAPI } from "cheerio";
import { CATEGORIES, CATEGORY_LABELS, LIMITS } from "./featureRequestFields";

/**
 * What a visitor of a preview link gets (`/p/<token>/`), made from the site as the engine wrote it at every request.
 * The stored files stay as built, so Revise site, the theme editor and the Layout picker keep working on the real
 * site, and a rule here changes every preview at once, the ones already sent included.
 *
 * Why (Hen and Boar, 8 Dec 2026): a business found its preview in search results, under its own name, with prices,
 * bundles and reviews it never approved. So a preview now:
 * - says on every page that it is a concept by Navegaid and not the business's site;
 * - shows no reviews or testimonials (the engine writes them; they were never real);
 * - marks every section with prices as example prices;
 * - carries no copyright line in the business's name;
 * - keeps out of search (noindex here and in the response headers) and leaves out the build brief (the engine's
 *   notes on what it made up, with the lead's data).
 */

// Sections of reviews and testimonials, as the site engine names them (data-section).
const REVIEW_SECTIONS = ["testimonials", "testimonial-list", "reviews", "review-list", "ugc-mosaic"];

const NOINDEX = '<meta name="robots" content="noindex, nofollow, noarchive, noimageindex">';

// A price as the engine writes one: £4.95, € 12, 12,50 €, $1,200, 9 EUR, CHF 15.
const PRICE_RE = /(?:[£€$]\s?\d)|(?:\d[\d.,]*\s?(?:€|£|EUR|GBP|USD|CHF|zł|kr)(?![a-z]))|(?:\b(?:EUR|GBP|USD|CHF)\s?\d)/i;

const COPYRIGHT_RE = /©|\(c\)\s*\d{4}|copyright/i;

const TEXT = {
  en: {
    banner: (name: string) => `Concept by Navegaid. Not affiliated with ${name}: an unofficial design idea, not its website.`,
    examples: "Prices, offers and photos are examples.",
    prices: "Example prices for illustration, not this business's real prices.",
    footer: (name: string) => `Design concept by Navegaid. Not affiliated with ${name}.`,
    request: {
      button: "Request a feature",
      title: "Request a feature",
      intro: "Missing something, or want it different? Tell us and we'll take it into the design.",
      name: "Name",
      email: "Email",
      optional: "optional",
      category: "Category",
      custom: "Your category",
      customPlaceholder: "e.g. Online booking",
      message: "Your request",
      messagePlaceholder: "What should the website have or do?",
      send: "Send request",
      sending: "Sending…",
      cancel: "Cancel",
      close: "Close",
      thanks: "Thank you! We've got your request.",
      failed: "That didn't go through. Please try again.",
    },
  },
  de: {
    banner: (name: string) => `Entwurf von Navegaid. Keine Verbindung zu ${name}: eine inoffizielle Designidee, nicht deren Website.`,
    examples: "Preise, Angebote und Fotos sind Beispiele.",
    prices: "Beispielpreise zur Veranschaulichung, nicht die echten Preise dieses Geschäfts.",
    footer: (name: string) => `Designentwurf von Navegaid. Keine Verbindung zu ${name}.`,
    request: {
      button: "Funktion wünschen",
      title: "Funktion wünschen",
      intro: "Fehlt etwas oder hätten Sie es gern anders? Schreiben Sie uns, wir nehmen es in den Entwurf auf.",
      name: "Name",
      email: "E-Mail",
      optional: "optional",
      category: "Kategorie",
      custom: "Ihre Kategorie",
      customPlaceholder: "z. B. Online-Buchung",
      message: "Ihr Wunsch",
      messagePlaceholder: "Was soll die Website haben oder können?",
      send: "Wunsch senden",
      sending: "Wird gesendet…",
      cancel: "Abbrechen",
      close: "Schließen",
      thanks: "Danke! Ihr Wunsch ist bei uns angekommen.",
      failed: "Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.",
    },
  },
};

const STYLE = `<style id="nvg-concept-style">
body{padding-bottom:64px!important}
.nvg-concept{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;display:flex;gap:.5em;flex-wrap:wrap;justify-content:center;
align-items:center;padding:10px 16px;background:#111;color:#fff;font:500 13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
text-align:center;box-shadow:0 -2px 12px rgba(0,0,0,.25)}
.nvg-concept strong{font-weight:700}
.navegaid-badge{bottom:72px!important}
@media (max-width:767px){.navegaid-badge{bottom:104px!important}}
.nvg-hidden{display:none!important}
.nvg-fr-open{position:fixed;left:16px;bottom:72px;z-index:2147483646;display:inline-flex;align-items:center;gap:8px;margin:0;
padding:10px 16px;border:0;border-radius:999px;background:#111;color:#fff;font:600 14px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;
letter-spacing:0;text-transform:none;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.25)}
.nvg-fr-open:hover{background:#333}.nvg-fr-open:focus-visible{outline:3px solid #8ab4ff;outline-offset:2px}
@media (max-width:767px){.nvg-fr-open{bottom:104px;padding:10px 14px}}
.nvg-fr{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;
background:rgba(0,0,0,.55);font:400 14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#111}
.nvg-fr[hidden]{display:none}
.nvg-fr *{box-sizing:border-box;font-family:inherit;letter-spacing:0;text-transform:none}
.nvg-fr-box{position:relative;width:100%;max-width:440px;max-height:calc(100vh - 32px);overflow:auto;padding:24px;border-radius:14px;
background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.35);text-align:left}
.nvg-fr-box h2{margin:0 32px 6px 0;font-size:20px;font-weight:700;line-height:1.25;color:#111}
.nvg-fr-box p{margin:0 0 16px;color:#555}
.nvg-fr-x{position:absolute;top:12px;right:12px;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;
color:#555;font-size:22px;line-height:1;cursor:pointer}.nvg-fr-x:hover{background:#f2f2f2}
.nvg-fr label{display:block;margin:0 0 12px;font-weight:600;font-size:13px;color:#222}
.nvg-fr label small{font-weight:400;color:#777}
.nvg-fr input,.nvg-fr select,.nvg-fr textarea{display:block;width:100%;margin:4px 0 0;padding:9px 11px;border:1px solid #ccc;border-radius:8px;
background:#fff;color:#111;font-size:14px;font-weight:400;line-height:1.4;box-shadow:none}
.nvg-fr textarea{min-height:110px;resize:vertical}
.nvg-fr input:focus,.nvg-fr select:focus,.nvg-fr textarea:focus{outline:2px solid #111;outline-offset:0;border-color:#111}
.nvg-fr-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:479px){.nvg-fr-row{grid-template-columns:1fr}}
.nvg-fr-hp{position:absolute!important;left:-9999px!important;width:1px!important;height:1px!important;overflow:hidden!important}
.nvg-fr-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
.nvg-fr-actions button{margin:0;padding:9px 16px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer}
.nvg-fr-cancel{border:1px solid #ccc;background:#fff;color:#111}.nvg-fr-send{border:1px solid #111;background:#111;color:#fff}
.nvg-fr-send:disabled{opacity:.6;cursor:default}
.nvg-fr-msg{margin:0 0 12px;padding:8px 12px;border-radius:8px;font-size:13px}.nvg-fr-msg:empty{display:none}
.nvg-fr-msg[data-tone=error]{background:#fef3f2;color:#b42318}.nvg-fr-msg[data-tone=ok]{background:#ecfdf3;color:#067647}
.nvg-example{display:block;box-sizing:border-box;max-width:1100px;margin:0 auto 12px;padding:6px 12px;border:1px dashed currentColor;
border-radius:6px;font:500 12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;opacity:.8}
</style>`;

// Sandboxed previews (no allow-same-origin) throw on localStorage; the engine's carts and popups read it at start,
// and a script that throws there stops its menus too. Same calls, kept in memory for the visit.
const STORAGE_SHIM = `<script id="nvg-storage">(function(){function m(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}
["localStorage","sessionStorage"].forEach(function(n){try{window[n].getItem("x")}catch(e){try{Object.defineProperty(window,n,{value:m(),configurable:true})}catch(_){}}});
try{document.cookie}catch(e){try{Object.defineProperty(document,"cookie",{get:function(){return""},set:function(){},configurable:true})}catch(_){}}})();</script>`;

// The floating "Request a feature" button and its form. It posts to feature-request next to index.html
// (/p/<token>/feature-request, the preview route's POST), as text/plain: the sandboxed page is an opaque origin.
function featureRequest(lang: "en" | "de"): string {
  const r = TEXT[lang].request;
  const e = escape;
  const options = CATEGORIES.map((c) => `<option value="${c}">${e(CATEGORY_LABELS[lang][c])}</option>`).join("");
  const html = `<button type="button" class="nvg-fr-open" data-nvg-fr-open aria-haspopup="dialog">
<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v6M9 10h6"/></svg>${e(r.button)}</button>
<div class="nvg-fr" data-nvg-fr hidden role="dialog" aria-modal="true" aria-labelledby="nvg-fr-title"><div class="nvg-fr-box">
<button type="button" class="nvg-fr-x" data-nvg-fr-close aria-label="${e(r.close)}">&times;</button>
<h2 id="nvg-fr-title">${e(r.title)}</h2><p>${e(r.intro)}</p>
<form novalidate data-nvg-fr-form>
<div class="nvg-fr-msg" role="status" aria-live="polite" data-nvg-fr-msg></div>
<div class="nvg-fr-row"><label>${e(r.name)} <small>(${e(r.optional)})</small><input name="name" autocomplete="name" maxlength="${LIMITS.name}"></label>
<label>${e(r.email)} <small>(${e(r.optional)})</small><input name="email" type="email" autocomplete="email" maxlength="${LIMITS.email}"></label></div>
<label>${e(r.category)}<select name="category" required>${options}</select></label>
<label data-nvg-fr-custom hidden>${e(r.custom)}<input name="customCategory" maxlength="${LIMITS.category}" placeholder="${e(r.customPlaceholder)}"></label>
<label>${e(r.message)}<textarea name="message" required minlength="3" maxlength="${LIMITS.message}" placeholder="${e(r.messagePlaceholder)}"></textarea></label>
<label class="nvg-fr-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<div class="nvg-fr-actions"><button type="button" class="nvg-fr-cancel" data-nvg-fr-close>${e(r.cancel)}</button>
<button type="submit" class="nvg-fr-send">${e(r.send)}</button></div>
</form></div></div>`;
  const say = JSON.stringify({ send: r.send, sending: r.sending, thanks: r.thanks, failed: r.failed }).replace(/</g, "\\u003c");
  const js = `<script id="nvg-fr-script">(function(){var T=${say};
var q=function(s){return document.querySelector(s)};var open=q("[data-nvg-fr-open]"),box=q("[data-nvg-fr]"),form=q("[data-nvg-fr-form]");
if(!open||!box||!form)return;var msg=q("[data-nvg-fr-msg]"),custom=q("[data-nvg-fr-custom]"),send=form.querySelector(".nvg-fr-send");
function say(t,tone){msg.textContent=t;if(tone)msg.setAttribute("data-tone",tone);else msg.removeAttribute("data-tone")}
function show(){box.hidden=false;say("");setTimeout(function(){form.elements.category.focus()},0)}
function hide(){box.hidden=true;open.focus()}
function sync(){var other=form.elements.category.value==="other";custom.hidden=!other;form.elements.customCategory.required=other}
open.addEventListener("click",show);
box.addEventListener("click",function(e){if(e.target===box||(e.target.closest&&e.target.closest("[data-nvg-fr-close]")))hide()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!box.hidden)hide()});
form.elements.category.addEventListener("change",sync);sync();
form.addEventListener("submit",function(e){e.preventDefault();
if(!form.checkValidity()){form.reportValidity();return}
var f=form.elements,data={name:f.name.value,email:f.email.value,category:f.category.value,customCategory:f.customCategory.value,message:f.message.value,website:f.website.value};
send.disabled=true;send.textContent=T.sending;say("");
fetch("feature-request",{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify(data)})
.then(function(res){return res.json().catch(function(){return{}}).then(function(b){if(!res.ok)throw{m:b.error||T.failed}})})
.then(function(){form.reset();sync();say(T.thanks,"ok")})
.catch(function(err){say(err&&err.m?err.m:T.failed,"error")})
.then(function(){send.disabled=false;send.textContent=T.send})});})();</script>`;
  return html + js;
}

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function language($: CheerioAPI) {
  return ($("html").attr("lang") ?? "").toLowerCase().startsWith("de") ? "de" : "en";
}

/**
 * The preview as a visitor sees it. `business` is the lead's name. With `files`, the site's own styles.css and
 * script.js go into the page: a sandboxed page is an opaque origin, and inline it needs no request of its own.
 */
export function forVisitors(html: string, business: string, files?: { css: string; js: string }): string {
  const $ = load(html);
  if (files) {
    // </style> or </script> inside them would end the tag early.
    $('link[rel="stylesheet"][href="styles.css"]').replaceWith(`<style>${files.css.replace(/<\/style/gi, "<\\/style")}</style>`);
    $('script[src="script.js"]').each((_, el) => {
      const inline = `<script>${files.js.replace(/<\/script/gi, "<\\/script")}</script>`;
      // defer: it ran once the page was parsed, so it goes at the end of the body.
      if ($(el).is("[defer]") || $(el).closest("head").length) {
        $(el).remove();
        $("body").append(inline);
      } else {
        $(el).replaceWith(inline);
      }
    });
  }
  const t = TEXT[language($)];
  const name = business.trim() || (language($) === "de" ? "diesem Geschäft" : "this business");

  $("script#build-brief").remove();
  $('meta[name="robots" i]').remove();
  $("head").prepend(`\n${NOINDEX}\n${STORAGE_SHIM}\n`);
  $("head").append(STYLE);

  // Reviews and testimonials: hidden, with every word and picture in them gone, and the menu links that pointed at
  // them hidden too. The elements stay: the engine's script sets them up at start (a slider's dots, a counter) and
  // stops at the first one it doesn't find, menus included (backerei-lindner-graz, 8 Dec 2026).
  const reviews = $(REVIEW_SECTIONS.map((s) => `[data-section="${s}"]`).join(","));
  reviews.each((_, el) => {
    const section = $(el);
    section.attr("hidden", "").attr("aria-hidden", "true").addClass("nvg-hidden");
    section.find("*").addBack().contents().each((_, n) => {
      if (n.type === "text") n.data = "";
    });
    section.find("img,source,picture,video").removeAttr("src").removeAttr("srcset").removeAttr("alt");
    section.find("[aria-label],[title],[data-name],[data-author],[data-quote]").each((_, e) => {
      for (const attr of ["aria-label", "title", "data-name", "data-author", "data-quote"]) $(e).removeAttr(attr);
    });
    const id = section.attr("id");
    if (!id) return;
    $(`a[href="#${id}"]`).each((_, a) => {
      const item = $(a).parent("li");
      (item.length && item.children().length === 1 ? item : $(a)).addClass("nvg-hidden").attr("aria-hidden", "true");
    });
  });

  // Copyright lines (© 2026 <business>. All rights reserved.): the line says who made the concept instead. A line
  // with links in it (Privacy, Imprint) keeps them; only its © text changes.
  $("body *")
    .filter((_, el) => $(el).contents().toArray().some((n) => n.type === "text" && COPYRIGHT_RE.test(n.data)))
    .each((_, el) => {
      // The © text says who made the concept; the rest of the line's words go, its inline parts (a year or the
      // name a script fills in, <span data-year>) are hidden but kept for that script; links stay.
      let said = false;
      $(el)
        .contents()
        .each((_, n) => {
          if (n.type === "text") {
            if (!said && COPYRIGHT_RE.test(n.data)) {
              n.data = `${t.footer(name)} `;
              said = true;
            } else if (n.data.trim()) {
              n.data = "";
            }
          } else if (n.type === "tag" && !$(n).is("a,button,ul,ol,div,p,nav")) {
            $(n).addClass("nvg-hidden").attr("aria-hidden", "true");
          }
        });
    });

  // Sections with prices: a note at the top of the innermost section that holds them.
  const priced = $("[data-section]").filter((_, el) => {
    const section = $(el);
    if (section.is("[data-section='footer'],[data-section='navigation'],[data-section='header']")) return false;
    if (!PRICE_RE.test(section.text())) return false;
    // Only the innermost: a page wrapper holding priced sections gets no note of its own.
    return !section.find("[data-section]").toArray().some((inner) => PRICE_RE.test($(inner).text()));
  });
  priced.each((_, el) => {
    $(el).prepend(`<p class="nvg-example" role="note">${escape(t.prices)}</p>`);
  });

  $("body").append(
    `<div class="nvg-concept" role="note" data-nvg-concept><strong>${escape(t.banner(name))}</strong><span>${escape(t.examples)}</span></div>`,
  );
  $("body").append(featureRequest(language($)));
  return $.html();
}
