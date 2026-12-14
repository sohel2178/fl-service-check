import type { Outcome, Role, Status, TicketType } from './types';
import { formatDate } from './utils';

export type Tone = 'office' | 'field' | 'review' | 'done' | 'cancelled';

/** Five tones, by phase of the job, instead of a colour per status. */
export const TONE_CLASS: Record<Tone, { chip: string; dot: string; bar: string }> = {
  office: { chip: 'bg-secondary text-foreground', dot: 'bg-foreground/55', bar: 'bg-foreground/60' },
  field: { chip: 'bg-fix/10 text-fix', dot: 'bg-fix', bar: 'bg-fix' },
  review: { chip: 'bg-primary/20 text-[hsl(30_80%_28%)]', dot: 'bg-primary', bar: 'bg-primary' },
  done: { chip: 'bg-ok/10 text-ok', dot: 'bg-ok', bar: 'bg-ok' },
  cancelled: { chip: 'bg-destructive/10 text-destructive', dot: 'bg-destructive', bar: 'bg-destructive' },
};

export const STATUS_META: Record<Status, { label: string; tone: Tone; upcoming: string }> = {
  PENDING_MANAGER: { label: 'Waiting for manager', tone: 'office', upcoming: 'Complaint logged' },
  CONTACTING_CUSTOMER: { label: 'Talking to customer', tone: 'office', upcoming: 'Manager calls the customer' },
  ON_HOLD: { label: 'Waiting for customer', tone: 'office', upcoming: 'Customer confirms a date' },
  CUSTOMER_AGREED: { label: 'Needs a technician', tone: 'office', upcoming: 'Customer agrees to the visit' },
  ASSIGNED: { label: 'Assigned', tone: 'field', upcoming: 'Technician assigned' },
  ACCEPTED: { label: 'Accepted', tone: 'field', upcoming: 'Technician accepts' },
  ON_THE_WAY: { label: 'On the way', tone: 'field', upcoming: 'Technician heads out' },
  IN_PROGRESS: { label: 'Checking device', tone: 'field', upcoming: 'Service check starts' },
  COMPLETED: { label: 'Ready to verify', tone: 'review', upcoming: 'Technician submits result' },
  CLOSED: { label: 'Closed', tone: 'done', upcoming: 'Manager verifies and closes' },
  CANCELLED: { label: 'Cancelled', tone: 'cancelled', upcoming: 'Cancelled' },
};

export const typeOf = (t: { type?: TicketType }): TicketType => (t.type === 'REFERENCE_SELL' ? 'REFERENCE_SELL' : 'SERVICE_CHECK');
export const isSale = (t: { type?: TicketType }) => typeOf(t) === 'REFERENCE_SELL';

export const TYPE_INFO: Record<TicketType, { label: string; path: string; newPath: string; maxCharge: number; newLabel: string }> = {
  SERVICE_CHECK: { label: 'Service Check', path: '/tickets', newPath: '/tickets/new', maxCharge: 1000, newLabel: 'New complaint' },
  REFERENCE_SELL: { label: 'Reference Sell', path: '/sales', newPath: '/sales/new', maxCharge: 7500, newLabel: 'New reference sell' },
};

/** Where a ticket's page lives. */
export const ticketPath = (t: { _id: string; type?: TicketType }) => `${TYPE_INFO[typeOf(t)].path}/${t._id}`;

/** Status label, worded for installations where it differs. */
export function statusLabel(status: Status, type?: TicketType) {
  if (type === 'REFERENCE_SELL') {
    if (status === 'IN_PROGRESS') return 'Installing';
    if (status === 'PENDING_MANAGER') return 'New sale – waiting for manager';
  }
  return STATUS_META[status].label;
}

/** The normal route a ticket travels. */
export const ROUTE: Status[] = [
  'PENDING_MANAGER',
  'CONTACTING_CUSTOMER',
  'CUSTOMER_AGREED',
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY',
  'IN_PROGRESS',
  'COMPLETED',
  'CLOSED',
];

export const routeProgress = (status: Status) =>
  status === 'CANCELLED' ? -1 : ROUTE.indexOf(status === 'ON_HOLD' ? 'CONTACTING_CUSTOMER' : status);

/** Plain-language "who has the ball" for a ticket. */
export function waitingOn(t: {
  status: Status;
  manager: { name: string } | null;
  technician: { name: string } | null;
  followUpDate?: string | null;
  type?: TicketType;
}) {
  const sale = t.type === 'REFERENCE_SELL';
  const mgr = t.manager?.name || 'a Service Check Manager';
  const tech = t.technician?.name || 'the technician';
  switch (t.status) {
    case 'PENDING_MANAGER': return `Waiting for ${mgr} to pick this up.`;
    case 'CONTACTING_CUSTOMER': return `${mgr} is confirming location, date and charge with the customer.`;
    case 'ON_HOLD': return `On hold: the customer has not confirmed a date yet.${t.followUpDate ? ` ${mgr} follows up on ${formatDate(t.followUpDate)}.` : ''}`;
    case 'CUSTOMER_AGREED': return `Customer agreed. ${mgr} needs to assign a technician.`;
    case 'ASSIGNED': return `Waiting for ${tech} to accept the job.`;
    case 'ACCEPTED': return `${tech} has accepted and will head out on the scheduled date.`;
    case 'ON_THE_WAY': return `${tech} is on the way to the customer.`;
    case 'IN_PROGRESS': return sale ? `${tech} is installing the device now.` : `${tech} is checking the device now.`;
    case 'COMPLETED': return `Result submitted. ${mgr} needs to verify it.`;
    case 'CLOSED': return sale ? 'This installation is complete and closed.' : 'This service check is closed.';
    case 'CANCELLED': return 'This ticket was cancelled.';
  }
}

/** What to do, addressed to the person whose move it is. */
export const YOUR_MOVE_TEXT: Partial<Record<Status, string>> = {
  PENDING_MANAGER: 'Pick this up, then call the customer to confirm location, date and charge.',
  CONTACTING_CUSTOMER: 'Record what the customer agreed to. If they can’t commit to a date yet, put it on hold with a note.',
  ON_HOLD: 'Waiting for the customer to confirm a date. Resume when they are ready.',
  CUSTOMER_AGREED: 'Assign a technician. People who cover this zone are suggested first.',
  ASSIGNED: 'Accept the job if you can make the visit. Otherwise reject it with a reason.',
  ACCEPTED: 'Mark yourself on the way when you leave. If the customer pushes the visit back, log it under “Customer postponed”.',
  ON_THE_WAY: 'Start the service check when you reach the vehicle. If the customer pushes it back, log it under “Customer postponed”.',
  IN_PROGRESS: 'Submit the result and the charge you collected when you finish.',
  COMPLETED: 'Check the technician’s result, then verify and close, or send it back.',
};

/** Installation wording where it differs from a service check. */
export const SALE_MOVE_TEXT: Partial<Record<Status, string>> = {
  PENDING_MANAGER: 'Pick this up, then call the customer to confirm the installation location, date and price.',
  ON_THE_WAY: 'Start the installation when you reach the vehicle. If the customer pushes it back, log it under “Customer postponed”.',
  IN_PROGRESS: 'When the device is installed, submit its IMEI, the vehicle registration and the amount you collected.',
  COMPLETED: 'Check the installation details, then verify and close, or send it back.',
};

export const yourMoveText = (status: Status, type?: TicketType) =>
  (type === 'REFERENCE_SELL' && SALE_MOVE_TEXT[status]) || YOUR_MOVE_TEXT[status];

/** Statuses where each role is the one expected to act. */
export const YOUR_MOVE: Record<Role, Status[]> = {
  call_center: [],
  manager: ['PENDING_MANAGER', 'CONTACTING_CUSTOMER', 'CUSTOMER_AGREED', 'COMPLETED'],
  technician: ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'],
  admin: ['PENDING_MANAGER', 'CONTACTING_CUSTOMER', 'CUSTOMER_AGREED', 'COMPLETED'],
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  call_center: 'Call Center',
  manager: 'Service Check Manager',
  technician: 'Technician',
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  FIXED: 'Fixed',
  DEVICE_REPLACED: 'Device replaced',
  NOT_FIXED: 'Not fixed',
  NEEDS_FOLLOWUP: 'Needs follow-up',
  INSTALLED: 'Installed',
  NOT_INSTALLED: 'Not installed',
};

export const OUTCOMES_FOR: Record<TicketType, Outcome[]> = {
  SERVICE_CHECK: ['FIXED', 'DEVICE_REPLACED', 'NOT_FIXED', 'NEEDS_FOLLOWUP'],
  REFERENCE_SELL: ['INSTALLED', 'NOT_INSTALLED'],
};

/** Status groups used as list tabs, per role. */
export const TABS: Record<Role, { key: string; label: string; statuses: Status[] }[]> = {
  call_center: [
    { key: 'open', label: 'Open', statuses: ['PENDING_MANAGER', 'CONTACTING_CUSTOMER', 'ON_HOLD', 'CUSTOMER_AGREED', 'ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETED'] },
    { key: 'closed', label: 'Closed', statuses: ['CLOSED'] },
    { key: 'cancelled', label: 'Cancelled', statuses: ['CANCELLED'] },
    { key: 'all', label: 'All', statuses: [] },
  ],
  manager: [
    { key: 'new', label: 'New', statuses: ['PENDING_MANAGER'] },
    { key: 'customer', label: 'With customer', statuses: ['CONTACTING_CUSTOMER', 'CUSTOMER_AGREED'] },
    { key: 'hold', label: 'On hold', statuses: ['ON_HOLD'] },
    { key: 'field', label: 'In field', statuses: ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'] },
    { key: 'verify', label: 'To verify', statuses: ['COMPLETED'] },
    { key: 'done', label: 'Done', statuses: ['CLOSED', 'CANCELLED'] },
    { key: 'all', label: 'All', statuses: [] },
  ],
  technician: [
    { key: 'new', label: 'New jobs', statuses: ['ASSIGNED'] },
    { key: 'active', label: 'Active', statuses: ['ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'] },
    { key: 'done', label: 'Done', statuses: ['COMPLETED', 'CLOSED'] },
    { key: 'all', label: 'All', statuses: [] },
  ],
  admin: [
    { key: 'all', label: 'All', statuses: [] },
    { key: 'new', label: 'New', statuses: ['PENDING_MANAGER'] },
    { key: 'customer', label: 'With customer', statuses: ['CONTACTING_CUSTOMER', 'CUSTOMER_AGREED'] },
    { key: 'hold', label: 'On hold', statuses: ['ON_HOLD'] },
    { key: 'field', label: 'In field', statuses: ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'] },
    { key: 'verify', label: 'To verify', statuses: ['COMPLETED'] },
    { key: 'done', label: 'Closed', statuses: ['CLOSED'] },
    { key: 'cancelled', label: 'Cancelled', statuses: ['CANCELLED'] },
  ],
};
