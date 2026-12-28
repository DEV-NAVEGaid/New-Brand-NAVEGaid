"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { STORE_AUDIT_TOKEN_HEADER } from "@/lib/store-audit/types";
import styles from "../../report-viewer.module.css";
import apps from "../../../apps.module.css";

export default function ReportViewer({ id, locale }: { id: string; locale: "en" | "de" }) {
  const de = locale === "de";
  const token = useRef("");
  const frame = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    token.current ||= new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    // Bearer access stays in memory; never in query parameters or persistent storage.
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (!token.current) {
      setError(de ? "Öffnen Sie den vollständigen Link aus Ihrer Bericht-E-Mail erneut." : "Reopen the complete link from your report email.");
      return;
    }
    const controller = new AbortController();
    void fetch(`/api/store-audit/jobs/${encodeURIComponent(id)}/report?format=html`, {
      headers: { [STORE_AUDIT_TOKEN_HEADER]: token.current }, cache: "no-store", referrerPolicy: "no-referrer", signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      const body = await response.text();
      if (!controller.signal.aborted) setHtml(body);
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      const locked = failure instanceof Error && failure.message === "403";
      setError(locked
        ? (de ? "Dieser Bericht muss zuerst per E-Mail freigeschaltet werden." : "This report must first be unlocked by email.")
        : (de ? "Der Bericht ist nicht verfügbar oder der Link ist abgelaufen. Öffnen Sie den E-Mail-Link erneut oder versuchen Sie es später." : "The report is unavailable or the link has expired. Reopen your email link or try again later."));
    });
    return () => controller.abort();
  }, [id, de]);

  return <main className={apps.page}>
    <section className={apps.hero}><div className={apps.container}>
      <p className={apps.eyebrow}>SQA / {de ? "Privater Bericht" : "Private report"}</p>
      <h1 className={apps.title}>Shopify QA Scanner</h1>
      <p className={apps.intro}>{de ? "Belege, genaue URLs und Schritte zur Behebung. KI-Hinweise stehen separat im Bericht." : "Evidence, exact URLs, and fix instructions. AI suggestions appear separately in the report."}</p>
      <Link href={`/${locale}/apps/shopify-qa-scanner`} className={apps.backLink}>{de ? "← Zum Scanner" : "← Back to scanner"}</Link>
    </div></section>
    <section className={apps.content}><div className={apps.container}>
      {error ? <p role="alert" className={apps.body}>{error}</p> : !html ? <p role="status" className={apps.body}>{de ? "Bericht wird geladen…" : "Loading report…"}</p> : <>
        <div className={styles.toolbar}>
          <button className={apps.link} type="button" onClick={() => frame.current?.contentWindow?.print()}>{de ? "Drucken / als PDF speichern" : "Print / save as PDF"}</button>
          <p className={apps.body}>{de ? "Wählen Sie im Druckdialog „Als PDF speichern“. Der Bericht enthält alle Befunde des geprüften Ausschnitts." : "Choose “Save as PDF” in your browser’s print dialog. The report contains every finding in the inspected sample."}</p>
        </div>
        <iframe ref={frame} title={de ? "Ausführlicher SQA-Bericht" : "Detailed SQA report"} srcDoc={html} sandbox="allow-same-origin allow-modals" referrerPolicy="no-referrer" className={styles.frame} />
      </>}
    </div></section>
  </main>;
}
