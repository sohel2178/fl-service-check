import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { ROLE_LABEL, ROUTE, STATUS_META, TONE_CLASS, isSale, routeProgress, statusLabel, ticketPath } from '@/lib/status';
import type { HistoryEntry, Status, Ticket, TicketType } from '@/lib/types';
import { bdt, cn, formatDate } from '@/lib/utils';

export function StatusBadge({ status, type, className }: { status: Status; type?: TicketType; className?: string }) {
  const meta = STATUS_META[status];
  const tone = TONE_CLASS[meta.tone];
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', tone.chip, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
      {statusLabel(status, type)}
    </span>
  );
}

/** Vehicle registration drawn as a Bangladeshi number plate. */
export function Plate({ value, size = 'sm', className }: { value?: string; size?: 'sm' | 'lg'; className?: string }) {
  if (!value) {
    // A new installation has no vehicle on record until the technician fills it in.
    return (
      <span
        className={cn(
          'font-narrow inline-flex shrink-0 items-center justify-center rounded-[4px] border-[1.5px] border-dashed border-foreground/40 text-center font-semibold leading-tight text-muted-foreground',
          size === 'sm' ? 'min-h-[38px] min-w-[84px] px-1.5 py-1 text-[10px]' : 'min-h-[58px] min-w-[132px] px-3 py-1.5 text-[13px]',
          className
        )}
      >
        No vehicle yet
      </span>
    );
  }
  const m = value.toUpperCase().match(/^(.*?)[\s-]*([A-Z]{1,3})[\s-]+(\d{2})[\s-]?(\d{4})$/);
  const top = m ? [m[1].trim(), m[2]].filter(Boolean).join('-') : null;
  const bottom = m ? `${m[3]}-${m[4]}` : value.toUpperCase();
  return (
    <span
      className={cn(
        'font-narrow inline-flex shrink-0 flex-col items-center justify-center rounded-[4px] border-[1.5px] border-foreground bg-white font-bold leading-none text-foreground',
        size === 'sm' ? 'min-w-[84px] px-1.5 py-1' : 'min-w-[132px] px-3 py-1.5',
        className
      )}
      title={value}
    >
      {top && <span className={size === 'sm' ? 'text-[9px]' : 'text-[13px]'}>{top}</span>}
      <span className={cn('tnum', size === 'sm' ? 'mt-0.5 text-[13px]' : 'mt-1 text-[22px]')}>{bottom}</span>
    </span>
  );
}

/** Thin segmented track: how far along the route a ticket is. */
export function RouteTrack({ status, className }: { status: Status; className?: string }) {
  const at = routeProgress(status);
  const tone = TONE_CLASS[STATUS_META[status].tone].bar;
  return (
    <div className={cn('flex gap-[3px]', className)} aria-label={`Step ${at + 1} of ${ROUTE.length}`}>
      {ROUTE.map((s, i) => (
        <span
          key={s}
          className={cn('h-1 flex-1 rounded-full', at < 0 ? 'bg-destructive/25' : i <= at ? tone : 'bg-foreground/10')}
        />
      ))}
    </div>
  );
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function Stamp({ at }: { at: string }) {
  const d = new Date(at);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return (
    <time dateTime={at} className="tnum shrink-0 text-right text-xs leading-tight text-muted-foreground">
      <span className="block font-semibold text-foreground">{time}</span>
      {!sameDay(d, new Date()) && <span>{d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>}
    </time>
  );
}

/** Entries that don't move the ticket along: the position dot stays on the last real move. */
const IN_PLACE = ['update', 'customer_postponed'];

/** Titles for steps whose meaning isn't just "arrived at status X". */
/** Installation wording for the route, where it differs from a service check. */
const SALE_TITLE: Record<string, string> = {
  create: 'Installation request logged',
  start_work: 'Installation started',
  complete: 'Installation submitted',
};
const SALE_UPCOMING: Partial<Record<Status, string>> = {
  PENDING_MANAGER: 'Installation request logged',
  IN_PROGRESS: 'Installation starts',
  COMPLETED: 'Technician submits installation details',
};

/** Small tag that marks a Reference Sell ticket in mixed lists. */
export function SaleTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-[4px] bg-ok/10 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ok', className)}>
      Reference Sell
    </span>
  );
}

const ACTION_TITLE: Record<string, string> = {
  create: 'Complaint logged',
  put_on_hold: 'On hold – waiting for customer',
  resume: 'Resumed – talking to customer',
  reassign_technician: 'Technician reassigned',
  customer_postponed: 'Customer postponed',
};

type Stop =
  | { kind: 'past'; entry: HistoryEntry; current: boolean }
  | { kind: 'note'; entry: HistoryEntry }
  | { kind: 'ahead'; status: Status };

/**
 * The ticket's history drawn as a GPS route: solid track for what happened,
 * a live position dot for now, dashed track for the stops still ahead.
 */
export function Journey({ history, status, type }: { history: HistoryEntry[]; status: Status; type?: TicketType }) {
  const sale = type === 'REFERENCE_SELL';
  const lastMove = history.map((h) => !IN_PLACE.includes(h.action)).lastIndexOf(true);
  const stops: Stop[] = history.map((entry, i) =>
    entry.action === 'update' ? { kind: 'note', entry } : { kind: 'past', entry, current: i === lastMove }
  );
  const at = routeProgress(status);
  if (at >= 0) ROUTE.slice(at + 1).forEach((s) => stops.push({ kind: 'ahead', status: s }));

  return (
    <ol>
      {stops.map((stop, i) => {
        const next = stops[i + 1];
        const isLast = !next;
        const dashed = next?.kind === 'ahead';
        return (
          <li key={i} className={cn('relative grid grid-cols-[24px_1fr] gap-x-3', !isLast && 'pb-5')}>
            {!isLast && (
              <span
                aria-hidden
                className={cn(
                  'absolute left-[11px] top-[18px] -bottom-[2px] w-0',
                  dashed ? 'border-l-2 border-dashed border-foreground/20' : 'border-l-2 border-foreground/70'
                )}
              />
            )}
            <Marker stop={stop} status={status} />
            <StopBody stop={stop} sale={sale} />
          </li>
        );
      })}
    </ol>
  );
}

function Marker({ stop, status }: { stop: Stop; status: Status }) {
  const base = 'relative z-10 mt-0.5 flex h-4 w-4 items-center justify-center justify-self-center rounded-full';
  if (stop.kind === 'ahead') return <span className={cn(base, 'border-2 border-dashed border-foreground/30 bg-background')} />;
  if (stop.kind === 'note') return <span className={cn(base, 'h-2 w-2 mt-1.5 bg-foreground/30')} />;
  if (stop.current && status === 'CLOSED')
    return <span className={cn(base, 'h-5 w-5 -mt-0.5 bg-ok text-white')}><Check className="h-3 w-3" strokeWidth={3} /></span>;
  if (stop.current && status === 'CANCELLED')
    return <span className={cn(base, 'h-5 w-5 -mt-0.5 bg-destructive text-white')}><X className="h-3 w-3" strokeWidth={3} /></span>;
  if (stop.current)
    return (
      <span className={cn(base, 'bg-fix ring-4 ring-fix/20')}>
        <span className="position-ping absolute inset-0 rounded-full bg-fix" />
        <span className="relative h-1.5 w-1.5 rounded-full bg-white" />
      </span>
    );
  return <span className={cn(base, 'h-3 w-3 mt-1 bg-foreground')} />;
}

function StopBody({ stop, sale }: { stop: Stop; sale?: boolean }) {
  if (stop.kind === 'ahead') {
    return <p className="pt-px text-sm text-muted-foreground/90">{(sale && SALE_UPCOMING[stop.status]) || STATUS_META[stop.status].upcoming}</p>;
  }
  const h = stop.entry;
  const name = h.by?.name || 'Unknown';
  const role = ROLE_LABEL[h.role];
  // Skip the role when the person's name already says it.
  const who = name.toLowerCase().includes(role.toLowerCase()) ? name : `${name}, ${role.toLowerCase()}`;
  if (stop.kind === 'note') {
    return (
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {h.note} <span className="text-muted-foreground/80">by {who}</span>
        </p>
        <Stamp at={h.at} />
      </div>
    );
  }
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className={cn('text-sm font-semibold', stop.current && 'text-[15px]')}>
          {(sale && SALE_TITLE[h.action]) || ACTION_TITLE[h.action] || statusLabel(h.to, sale ? 'REFERENCE_SELL' : undefined)}
        </p>
        <p className="text-sm text-muted-foreground">{who}</p>
        {h.note && <p className="mt-1 whitespace-pre-line text-sm">{h.note}</p>}
      </div>
      <Stamp at={h.at} />
    </div>
  );
}

/** Flags for tickets the customer is holding up. */
export function DelayChips({ ticket: t, className }: { ticket: Ticket; className?: string }) {
  const held = t.status === 'ON_HOLD';
  const postponed = (t.postponeCount || 0) > 0 && !['CLOSED', 'CANCELLED'].includes(t.status);
  if (!held && !postponed) return null;
  const chip = 'tnum inline-flex items-center rounded-full bg-primary/20 px-2 py-0.5 text-[11px] font-semibold text-[hsl(30_80%_28%)]';
  return (
    <span className={cn('flex flex-wrap gap-1.5', className)}>
      {held && <span className={chip}>{t.followUpDate ? `Follow up ${formatDate(t.followUpDate)}` : 'No date from customer'}</span>}
      {postponed && <span className={chip}>Postponed {t.postponeCount}×</span>}
    </span>
  );
}

/** One line describing what the ticket is about. */
export function summary(t: Ticket) {
  if (!isSale(t)) return t.complaint;
  return t.referredBy?.name ? `New installation · referred by ${t.referredBy.name}` : 'New installation';
}

/** One ticket in a list. Amber edge = waiting on the person viewing it. */
export function TicketRow({
  ticket: t,
  yourMove,
  selected,
  onSelect,
  showType,
}: {
  ticket: Ticket;
  yourMove?: boolean;
  /** When onSelect is given, a checkbox is shown (admin bulk actions). */
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  /** Tag reference sells in lists that mix both ticket types. */
  showType?: boolean;
}) {
  if (onSelect) {
    return (
      <div className={cn('flex items-stretch', selected && 'bg-destructive/5')}>
        <label className="flex cursor-pointer items-start py-4 pl-4">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[hsl(var(--destructive))]"
            checked={!!selected}
            onChange={(e) => onSelect(e.target.checked)}
            aria-label={`Select ${t.ticketNo}`}
          />
        </label>
        <div className="min-w-0 flex-1">
          <TicketRow ticket={t} yourMove={yourMove} showType={showType} />
        </div>
      </div>
    );
  }
  return (
    <Link
      href={ticketPath(t)}
      className={cn(
        'relative block px-4 py-3.5 transition-colors hover:bg-muted/70 focus-visible:z-10',
        yourMove && 'before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{t.customer.name}</p>
          <p className="truncate text-sm text-muted-foreground">{summary(t)}</p>
        </div>
        <StatusBadge status={t.status} type={t.type} />
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <Plate value={t.vehicleRegNo} />
        <div className="min-w-0 flex-1 text-xs text-muted-foreground">
          <p className="flex flex-wrap gap-x-3 gap-y-0.5">
            <span className="font-narrow tnum text-[13px] font-semibold text-foreground">{t.ticketNo}</span>
            {showType && isSale(t) && <SaleTag />}
            {t.location?.zone && <span>{t.location.zone.name}</span>}
            {t.scheduledDate && <span>{formatDate(t.scheduledDate)}</span>}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-x-3">
            {t.technician && <span>{t.technician.name}</span>}
            <span className="tnum">{bdt(t.finalCharge ?? t.serviceCharge)}</span>
          </p>
          <DelayChips ticket={t} className="mt-1.5" />
        </div>
      </div>
      <RouteTrack status={t.status} className="mt-3" />
    </Link>
  );
}
