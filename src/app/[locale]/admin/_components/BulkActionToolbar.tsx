"use client";

import { RotateCcw, Download, Trash2, Loader2, Mail, MailOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BulkActionToolbarProps {
  selectedCount: number;
  bulkActionLoading: boolean;
  onBulkRetry: () => void;
  onMarkRead: (read: boolean) => void;
  onExportSelected: () => void;
  onBulkDelete: () => void;
}

export default function BulkActionToolbar({
  selectedCount,
  bulkActionLoading,
  onBulkRetry,
  onMarkRead,
  onExportSelected,
  onBulkDelete,
}: BulkActionToolbarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-ops-line bg-zinc-50 py-2 pl-4 pr-2">
      <span className="text-sm font-medium">{selectedCount} selected</span>
      <div className="flex-1" />
      <Button
        variant="outline"
        size="sm"
        onClick={() => onMarkRead(true)}
        disabled={bulkActionLoading}
      >
        <MailOpen className="w-3.5 h-3.5" />
        Mark read
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onMarkRead(false)}
        disabled={bulkActionLoading}
      >
        <Mail className="w-3.5 h-3.5" />
        Mark unread
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={onBulkRetry}
        disabled={bulkActionLoading}
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Retry Failed
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={onExportSelected}
      >
        <Download className="w-3.5 h-3.5" />
        Export
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={onBulkDelete}
        disabled={bulkActionLoading}
      >
        {bulkActionLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Trash2 className="w-3.5 h-3.5" />
        )}
        Archive
      </Button>
    </div>
  );
}
