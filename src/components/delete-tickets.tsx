'use client';
import * as React from 'react';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import { api, ApiError } from '@/lib/api';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';

/** Admin-only confirmation for permanently deleting one or more tickets. */
export function DeleteTicketsDialog({
  open,
  onClose,
  tickets,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  tickets: { _id: string; ticketNo: string }[];
  onDeleted: () => void;
}) {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = React.useState(false);
  const single = tickets.length === 1;

  async function confirm() {
    setBusy(true);
    try {
      if (single) await api(`/tickets/${tickets[0]._id}`, { method: 'DELETE' });
      else await api('/tickets/bulk-delete', { method: 'POST', body: { ids: tickets.map((t) => t._id) } });
      toast.success(single ? `${tickets[0].ticketNo} deleted` : `${tickets.length} tickets deleted`);
      await mutate((key) => typeof key === 'string' && (key.startsWith('/tickets?') || key.startsWith('/dashboard')));
      onDeleted();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not delete');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={busy ? () => {} : onClose} title={single ? 'Delete this ticket?' : `Delete ${tickets.length} tickets?`}>
      <p className="text-sm text-muted-foreground">
        This permanently removes {single ? 'the ticket' : 'these tickets'} and {single ? 'its' : 'their'} history from the database. It cannot be undone.
      </p>
      <p className="font-narrow tnum mt-3 max-h-32 overflow-y-auto rounded-md bg-muted px-3 py-2 text-[13px] font-semibold">
        {tickets.map((t) => t.ticketNo).join(', ')}
      </p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={busy}>Keep</Button>
        <Button variant="destructive" onClick={confirm} loading={busy}>
          {single ? 'Delete ticket' : `Delete ${tickets.length} tickets`}
        </Button>
      </div>
    </Dialog>
  );
}
