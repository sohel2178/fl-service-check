'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { ChevronLeft, ChevronRight, PlusCircle, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { PageHeader } from '@/components/app-shell';
import { DelayChips, Plate, RouteTrack, SaleTag, StatusBadge, TicketRow, summary } from '@/components/ticket-bits';
import { Button } from '@/components/ui/button';
import { DeleteTicketsDialog } from '@/components/delete-tickets';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { fetcher } from '@/lib/api';
import { TABS, TYPE_INFO, YOUR_MOVE, ticketPath } from '@/lib/status';
import type { Ticket, TicketType } from '@/lib/types';
import { bdt, cn, formatDate, timeAgo } from '@/lib/utils';

/** Ticket list for one ticket type: Service Check at /tickets, Reference Sell at /sales. */
export function TicketList({ type }: { type: TicketType }) {
  return (
    <React.Suspense fallback={<Skeleton className="h-64" />}>
      <List type={type} />
    </React.Suspense>
  );
}

function List({ type }: { type: TicketType }) {
  const { user } = useAuth();
  const role = user!.role;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const tabs = TABS[role];
  const tab = tabs.find((t) => t.key === params.get('tab')) || tabs[0];
  const page = Number(params.get('page')) || 1;
  const [q, setQ] = React.useState(params.get('q') || '');
  const [debouncedQ, setDebouncedQ] = React.useState(q);

  React.useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(id);
  }, [q]);

  const setParams = React.useCallback(
    (next: Record<string, string | null>) => {
      const sp = new URLSearchParams(params.toString());
      Object.entries(next).forEach(([k, v]) => (v ? sp.set(k, v) : sp.delete(k)));
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    },
    [params, pathname, router]
  );

  React.useEffect(() => {
    if ((params.get('q') || '') !== debouncedQ) setParams({ q: debouncedQ || null, page: null });
  }, [debouncedQ, params, setParams]);

  const info = TYPE_INFO[type];
  const sale = type === 'REFERENCE_SELL';
  // Technicians see every job assigned to them in one list, whatever its type.
  const listType = role === 'technician' ? 'all' : type;
  const query = new URLSearchParams({ page: String(page), limit: '20', type: listType });
  if (tab.statuses.length) query.set('status', tab.statuses.join(','));
  if (debouncedQ) query.set('q', debouncedQ);

  const { data, isLoading } = useSWR<{ tickets: Ticket[]; total: number; pages: number }>(`/tickets?${query}`, fetcher, {
    keepPreviousData: true,
  });

  // Admin bulk delete: selection lives on the current page only.
  const isAdmin = role === 'admin';
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [confirming, setConfirming] = React.useState(false);
  const pageTickets = data?.tickets ?? [];
  const pageKey = query.toString();
  React.useEffect(() => setSelected(new Set()), [pageKey]);
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const allOnPage = pageTickets.length > 0 && pageTickets.every((t) => selected.has(t._id));
  const toggleAll = (on: boolean) => setSelected(on ? new Set(pageTickets.map((t) => t._id)) : new Set());
  const selectedTickets = pageTickets.filter((t) => selected.has(t._id));

  return (
    <>
      <PageHeader
        title={role === 'technician' ? 'My Jobs' : sale ? 'Reference Sell' : 'Tickets'}
        description={data ? `${data.total} ${tab.key === 'all' ? '' : `${tab.label.toLowerCase()} `}ticket${data.total === 1 ? '' : 's'}` : undefined}
        action={
          (role === 'call_center' || role === 'admin') && (
            <Link href={info.newPath}>
              <Button className="w-full sm:w-auto"><PlusCircle /> {info.newLabel}</Button>
            </Link>
          )
        }
      />

      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder={sale ? 'Search by customer, phone, referrer or ticket number' : 'Search by IMEI, plate, phone, name or ticket number'} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1 rounded-[10px] border bg-card p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setParams({ tab: t.key, page: null })}
              className={cn('whitespace-nowrap rounded-[7px] px-3 py-1.5 text-sm font-semibold transition-colors', t.key === tab.key ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && !data ? (
        <Skeleton className="h-72" />
      ) : !data?.tickets.length ? (
        <div className="rounded-[10px] border border-dashed bg-card/60 px-6 py-12 text-center">
          <p className="font-semibold">{debouncedQ ? `Nothing matches "${debouncedQ}"` : `No tickets in ${tab.label.toLowerCase()}`}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {debouncedQ ? 'Check the IMEI, plate or phone number, or try another tab.' : 'Try another tab, or search all tickets.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile rows */}
          <div className="divide-y overflow-hidden rounded-[10px] border bg-card md:hidden">
            {isAdmin && (
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--destructive))]" checked={allOnPage} onChange={(e) => toggleAll(e.target.checked)} />
                Select all on this page
              </label>
            )}
            {data.tickets.map((t) => (
              <TicketRow
                key={t._id}
                ticket={t}
                yourMove={YOUR_MOVE[role].includes(t.status)}
                selected={selected.has(t._id)}
                onSelect={isAdmin ? (on) => toggle(t._id, on) : undefined}
                showType={listType === 'all'}
              />
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-[10px] border bg-card md:block">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  {isAdmin && (
                    <th className="w-10 py-3 pl-4">
                      <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--destructive))]" checked={allOnPage} onChange={(e) => toggleAll(e.target.checked)} aria-label="Select all on this page" />
                    </th>
                  )}
                  <th className="px-4 py-3 font-semibold">{sale ? 'Referred by' : 'Vehicle'}</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Visit</th>
                  <th className="px-4 py-3 font-semibold">Technician</th>
                  <th className="px-4 py-3 text-right font-semibold">{sale ? 'Price' : 'Charge'}</th>
                  <th className="w-56 px-4 py-3 font-semibold">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.tickets.map((t) => (
                  <tr
                    key={t._id}
                    className={cn('cursor-pointer align-top hover:bg-muted/60', YOUR_MOVE[role].includes(t.status) && '[&>td:first-child]:shadow-[inset_4px_0_0_hsl(var(--primary))]', selected.has(t._id) && 'bg-destructive/5')}
                    onClick={() => router.push(ticketPath(t))}
                  >
                    {isAdmin && (
                      <td className="py-3.5 pl-4" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--destructive))]" checked={selected.has(t._id)} onChange={(e) => toggle(t._id, e.target.checked)} aria-label={`Select ${t.ticketNo}`} />
                      </td>
                    )}
                    <td className="px-4 py-3.5">
                      {sale ? (
                        <div className="min-w-[110px]">
                          <p className="font-semibold">{t.referredBy?.name || '–'}</p>
                          <p className="tnum text-xs text-muted-foreground">{t.referredBy?.phone}</p>
                        </div>
                      ) : (
                        <Plate value={t.vehicleRegNo} />
                      )}
                      {listType === 'all' && t.type === 'REFERENCE_SELL' && <SaleTag className="mt-1.5" />}
                      <Link href={ticketPath(t)} onClick={(e) => e.stopPropagation()} className="font-narrow tnum mt-1.5 block text-[13px] font-semibold text-fix hover:underline">
                        {t.ticketNo}
                      </Link>
                    </td>
                    <td className="max-w-[260px] px-4 py-3.5">
                      <p className="font-semibold">{t.customer.name}</p>
                      <p className="tnum text-xs text-muted-foreground">{t.customer.phone}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{summary(t)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p>{t.location?.zone?.name || <span className="text-muted-foreground">No zone yet</span>}</p>
                      <p className="text-xs text-muted-foreground">{t.scheduledDate ? formatDate(t.scheduledDate) : 'Not scheduled'}</p>
                      <DelayChips ticket={t} className="mt-1.5" />
                    </td>
                    <td className="px-4 py-3.5">{t.technician?.name || <span className="text-muted-foreground">None yet</span>}</td>
                    <td className="tnum px-4 py-3.5 text-right font-medium">{bdt(t.finalCharge ?? t.serviceCharge)}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={t.status} type={t.type} />
                      <RouteTrack status={t.status} className="mt-2.5" />
                      <p className="mt-1.5 text-xs text-muted-foreground">Updated {timeAgo(t.updatedAt)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isAdmin && selected.size > 0 && (
            <div className="sticky bottom-4 z-30 mt-4 flex items-center justify-between gap-3 rounded-[10px] border bg-foreground px-4 py-3 text-background shadow-lg">
              <span className="text-sm font-semibold">{selected.size} selected</span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" className="text-background hover:bg-background/10" onClick={() => setSelected(new Set())}><X /> Clear</Button>
                <Button size="sm" variant="destructive" onClick={() => setConfirming(true)}><Trash2 /> Delete</Button>
              </div>
            </div>
          )}
          {isAdmin && (
            <DeleteTicketsDialog
              open={confirming}
              onClose={() => setConfirming(false)}
              tickets={selectedTickets}
              onDeleted={() => {
                setConfirming(false);
                setSelected(new Set());
              }}
            />
          )}

          {data.pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3">
              <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) })} aria-label="Previous page">
                <ChevronLeft />
              </Button>
              <span className="text-sm text-muted-foreground">Page {page} of {data.pages}</span>
              <Button variant="outline" size="icon" disabled={page >= data.pages} onClick={() => setParams({ page: String(page + 1) })} aria-label="Next page">
                <ChevronRight />
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
