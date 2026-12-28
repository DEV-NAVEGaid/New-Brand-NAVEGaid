import { createHash } from "node:crypto";

/**
 * Tells us a store read its report: the page itself reports back, once it has been on screen for 3 seconds, and when
 * its call or quote button is clicked. Counting page requests instead would count mail scanners, which fetch every link
 * in an email but don't stay on the page. No cookie, IP address or browser detail is kept. A link ending in ?team
 * (Open report in the admin) sends nothing.
 */
const SCRIPT = `(()=>{if(location.search==="?team")return;const say=e=>navigator.sendBeacon(location.pathname+"/seen?e="+e);let timer,said;const watch=()=>{clearTimeout(timer);if(!said&&document.visibilityState==="visible")timer=setTimeout(()=>{said=1;say("open")},3000)};watch();document.addEventListener("visibilitychange",watch);document.addEventListener("click",e=>{const a=e.target.closest("a.btn");if(a)say(a.protocol==="mailto:"?"quote":"book")})})()`;
const HASH = `'sha256-${createHash("sha256").update(SCRIPT).digest("base64")}'`;

/** The report with that script in it, and its CSP opened for exactly this script and for reports back to this site. */
export function withReportViews(html: string, csp: string, origin: string): { html: string; csp: string } {
  if (!html.includes("</body>")) return { html, csp };
  const scripts = /(^|;)\s*script-src /.test(csp) ? csp.replace(/script-src /, `script-src ${HASH} `) : `${csp}; script-src ${HASH}`;
  return { html: html.replace("</body>", () => `<script>${SCRIPT}</script></body>`), csp: `${scripts}; connect-src ${origin}` };
}
