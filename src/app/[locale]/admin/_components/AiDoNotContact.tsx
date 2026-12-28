"use client";

import { useState, type SubmitEvent } from "react";
import { LoaderCircle, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DncEntry, DncReason } from "@/lib/outreach/doNotContact";
import { Empty, ErrorBlock, LoadingBlock, Section, TableCard, useAdminData } from "./AppsPanels";
import { ActionError, FIELD, timeAgo, useAction, type PanelProps } from "./OutreachPanel";

const DNC_LABEL: Record<DncReason, string> = {
  client: "Existing client",
  "opt-out": "Opted out",
  bounced: "Bounced",
  manual: "Other",
  sqa: "SQA outbound",
};

/** Outreach > AI readiness > Do not contact: who is never emailed, added by hand or by Saleshandy's bounces and opt-outs. */
export function DoNotContactList(props: PanelProps) {
  const { load, refresh } = useAdminData<{ entries: DncEntry[] }>("/api/admin/ai-readiness/dnc", props.onLogout, props.refreshToken);
  const { busy, error, run } = useAction(props, refresh);
  const [values, setValues] = useState("");
  const [reason, setReason] = useState<DncReason>("client");
  const [note, setNote] = useState("");

  const add = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await run("add", "/api/admin/ai-readiness/dnc", { action: "add", values, reason, note })) {
      setValues("");
      setNote("");
    }
  };

  if (load.state === "loading") return <LoadingBlock />;
  if (load.state === "error") return <ErrorBlock message={load.message} onRetry={refresh} />;
  const entries = load.data.entries;

  return (
    <Section
      title="Do not contact"
      description="Stores and addresses AI readiness never emails. Sync, Scan and Approve & send all check this list; a domain covers its subdomains and every address at it. SQA outbound shares it: before an SQA batch goes out, add its store domains as SQA outbound, and leave out any store the answer names (on the list, or already emailed by AI readiness)."
    >
      <form onSubmit={add} className="grid gap-3 rounded-xl border border-ops-line bg-white p-4 md:grid-cols-[minmax(0,1fr)_200px] md:gap-4">
        <div className="space-y-1.5 md:row-span-2">
          <label htmlFor="dnc-values" className="text-[13px] text-ops-muted">
            Domains or email addresses, one per line
          </label>
          <textarea
            id="dnc-values"
            required
            rows={4}
            value={values}
            onChange={(e) => setValues(e.target.value)}
            placeholder={"shop.de\nowner@store.co.uk"}
            className={`${FIELD} resize-y font-mono text-[13px]`}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dnc-reason" className="text-[13px] text-ops-muted">
            Why
          </label>
          <select id="dnc-reason" value={reason} onChange={(e) => setReason(e.target.value as DncReason)} className={FIELD}>
            {(Object.keys(DNC_LABEL) as DncReason[]).map((r) => (
              <option key={r} value={r}>
                {DNC_LABEL[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dnc-note" className="text-[13px] text-ops-muted">
            Note <span className="text-ops-muted/70">(optional)</span>
          </label>
          <input id="dnc-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
        </div>
        <div className="md:col-span-2 md:text-right">
          <Button type="submit" disabled={busy !== null || !values.trim()}>
            {busy === "add" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add to the list
          </Button>
        </div>
      </form>

      <ActionError message={error} />

      <TableCard>
        {entries.length === 0 ? (
          <Empty>Nobody yet. Add existing clients here; bounces and unsubscribes from Saleshandy land here by themselves.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Domain or address</TableHead>
                <TableHead>Why</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Remove</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((e) => (
                <TableRow key={e.value}>
                  <TableCell className="font-medium text-ops-ink">{e.value}</TableCell>
                  <TableCell>{DNC_LABEL[e.reason]}</TableCell>
                  <TableCell className="max-w-xs text-ops-ink/80">{e.note || <span className="text-ops-muted">—</span>}</TableCell>
                  <TableCell className="whitespace-nowrap text-ops-muted">{timeAgo(e.addedAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy !== null}
                      aria-label={`Remove ${e.value} from the list`}
                      onClick={() =>
                        window.confirm(`Take ${e.value} off the do-not-contact list? It can then be emailed again.`) &&
                        run(`remove:${e.value}`, "/api/admin/ai-readiness/dnc", { action: "remove", value: e.value })
                      }
                    >
                      <X className="h-4 w-4" />
                      Remove
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Section>
  );
}
