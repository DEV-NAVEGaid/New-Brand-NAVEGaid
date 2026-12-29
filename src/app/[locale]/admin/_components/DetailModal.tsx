"use client";

import type { ReactNode } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Mail,
  MailOpen,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Submission } from "./types";
import { formatDate, formatStatus } from "./types";

interface DetailModalProps {
  submission: Submission;
  onClose: () => void;
  /** Step to the neighbouring row on this page; undefined at either end. */
  onPrev?: () => void;
  onNext?: () => void;
  onRetry: (id: string) => void;
  onArchive: (id: string) => void;
  onToggleRead: (id: string, read: boolean) => void;
  retrying: boolean;
}

const linkClass =
  "underline decoration-ops-line underline-offset-4 transition-colors hover:decoration-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25 rounded-sm";

const HEADER_BUTTON =
  "grid h-8 w-8 place-items-center rounded-lg text-ops-ink/70 transition-colors hover:bg-ops-ink/[0.05] hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25 disabled:pointer-events-none disabled:opacity-30";

/** Right-hand drawer with one submission; the rows stay visible (blurred) behind it. */
export default function DetailModal({
  submission,
  onClose,
  onPrev,
  onNext,
  onRetry,
  onArchive,
  onToggleRead,
  retrying,
}: DetailModalProps) {
  const {
    status,
    email,
    name,
    phone,
    aiEstimate,
    brevoMessageId,
    brevoAdminMessageId,
    brevoUserMessageId,
  } = submission;
  const currencySign = submission.currency === "EUR" ? "€" : "$";
  const brevoIds = [
    ["Message", brevoMessageId],
    ["Admin", brevoAdminMessageId],
    ["User", brevoUserMessageId],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        hideClose
        className="flex w-full flex-col gap-0 border-l border-ops-line p-0 sm:max-w-xl"
      >
        <header className="flex items-start gap-3 border-b border-ops-line px-6 py-4">
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-base font-semibold text-ops-ink">
              {name || email}
            </SheetTitle>
            <SheetDescription className="mt-0.5 truncate text-sm text-ops-muted">
              {[submission.source, submission.timestamp && formatDate(submission.timestamp)]
                .filter(Boolean)
                .join(" · ")}
            </SheetDescription>
          </div>
          <div className="-mr-2 flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={onPrev}
              disabled={!onPrev}
              aria-label="Previous submission"
              className={HEADER_BUTTON}
            >
              <ChevronUp className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!onNext}
              aria-label="Next submission"
              className={HEADER_BUTTON}
            >
              <ChevronDown className="h-[18px] w-[18px]" />
            </button>
            <SheetClose className={HEADER_BUTTON} aria-label="Close">
              <X className="h-[18px] w-[18px]" />
            </SheetClose>
          </div>
        </header>

        {/* Keyed so stepping to another submission starts at the top. */}
        <div
          key={submission.id}
          className="flex-1 space-y-8 overflow-y-auto overscroll-contain px-6 py-6 scrollbar-thin"
        >
          <Block label="Details">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-0.5 text-sm sm:grid-cols-[140px_1fr] sm:gap-y-3.5">
              <Field label="Status">
                <Badge variant={status as BadgeProps["variant"]}>
                  {formatStatus(status)}
                </Badge>
              </Field>
              <Field label="Email">
                <a href={`mailto:${email}`} className={linkClass}>
                  {email}
                </a>
              </Field>
              {name && <Field label="Name">{name}</Field>}
              {phone && (
                <Field label="Phone">
                  <a href={`tel:${phone}`} className={linkClass}>
                    {phone}
                  </a>
                </Field>
              )}
              {submission.businessName && (
                <Field label="Business">{submission.businessName}</Field>
              )}
              {submission.industry && (
                <Field label="Industry">{submission.industry}</Field>
              )}
              {submission.project && (
                <Field label="Project">{submission.project}</Field>
              )}
              {submission.platform && (
                <Field label="Platform">{submission.platform}</Field>
              )}
              {typeof submission.estimatedPrice === "number" && (
                <Field label="Estimated price">
                  <span className="tabular-nums">
                    {currencySign}{submission.estimatedPrice.toLocaleString()}
                  </span>
                </Field>
              )}
            </dl>
          </Block>

          {submission.message && (
            <Block label="Message">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {submission.message}
              </p>
            </Block>
          )}

          {submission.wizardSummary && (
            <Block label="Wizard summary">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {submission.wizardSummary}
              </p>
            </Block>
          )}

          {aiEstimate && (
            <Block label="AI estimate">
              <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-ops-line bg-ops-line text-sm">
                {[
                  [
                    "Range",
                    `${currencySign}${aiEstimate.lowEstimate.toLocaleString()}–${currencySign}${aiEstimate.highEstimate.toLocaleString()}`,
                  ],
                  [
                    "Timeline",
                    `${aiEstimate.timeRangeLow}–${aiEstimate.timeRangeHigh} weeks`,
                  ],
                  ["Confidence", `${Math.round(aiEstimate.confidence * 100)}%`],
                ].map(([label, value]) => (
                  <div key={label} className="bg-white px-3 py-2.5">
                    <dt className="text-xs text-ops-muted">{label}</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {aiEstimate.assumptions.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ops-muted">
                  {aiEstimate.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </Block>
          )}

          {submission.chatTranscript && (
            <Block label="Chat transcript">
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-ops-line bg-zinc-50 p-3 font-mono text-xs text-ops-muted">
                {submission.chatTranscript}
              </pre>
            </Block>
          )}

          {brevoIds.length > 0 && (
            <details className="text-xs text-ops-muted">
              <summary className="w-fit cursor-pointer select-none rounded-sm hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25">
                Brevo message IDs
              </summary>
              <dl className="mt-2 grid grid-cols-[64px_1fr] gap-x-3 gap-y-1 font-mono">
                {brevoIds.map(([label, id]) => (
                  <Field key={label} label={label}>
                    <span className="break-all">{id}</span>
                  </Field>
                ))}
              </dl>
            </details>
          )}
        </div>

        {status !== "archived" && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-ops-line px-6 py-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleRead(submission.id, !submission.read)}
            >
              {submission.read ? (
                <Mail className="h-3.5 w-3.5" />
              ) : (
                <MailOpen className="h-3.5 w-3.5" />
              )}
              {submission.read ? "Mark as unread" : "Mark as read"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onArchive(submission.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Archive
            </Button>
            {status === "failed" && (
              <Button
                size="sm"
                onClick={() => onRetry(submission.id)}
                disabled={retrying}
              >
                {retrying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                Retry send
              </Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ops-muted">{label}</dt>
      <dd className="mb-2.5 min-w-0 wrap-break-word last:mb-0 sm:mb-0">{children}</dd>
    </>
  );
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[15px] font-semibold text-ops-ink">{label}</h3>
      {children}
    </section>
  );
}
