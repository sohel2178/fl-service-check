'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { toast } from 'sonner';
import { PageHeader } from '@/components/app-shell';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { api, ApiError, fetcher } from '@/lib/api';
import { TYPE_INFO } from '@/lib/status';
import type { Ticket, User } from '@/lib/types';

const EMPTY = { name: '', phone: '', altPhone: '', refName: '', refPhone: '', price: '', manager: '', note: '' };
const PHONE = /^(\+?88)?01[3-9]\d{8}$/;
const MAX = TYPE_INFO.REFERENCE_SELL.maxCharge;

/** API error paths mapped to this form's fields. */
const FIELD_FOR: Record<string, keyof typeof EMPTY> = {
  'customer.name': 'name',
  'customer.phone': 'phone',
  'customer.altPhone': 'altPhone',
  'referredBy.name': 'refName',
  'referredBy.phone': 'refPhone',
  serviceCharge: 'price',
};

export default function NewReferenceSellPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { data: managers } = useSWR<{ users: User[] }>('/users/managers', fetcher);
  const [form, setForm] = React.useState(EMPTY);
  const [errors, setErrors] = React.useState<Partial<Record<keyof typeof EMPTY, string>>>({});
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (user && !['call_center', 'admin'].includes(user.role)) router.replace('/sales');
  }, [user, router]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [k]: e.target.value });
    setErrors({ ...errors, [k]: '' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!PHONE.test(form.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)';
    if (form.altPhone && !PHONE.test(form.altPhone)) errs.altPhone = 'Enter a valid mobile number, or leave it empty';
    if (!PHONE.test(form.refPhone)) errs.refPhone = 'Enter the referrer’s mobile number (01XXXXXXXXX)';
    const price = Number(form.price);
    if (form.price === '' || !(price >= 0 && price <= MAX)) errs.price = `Price must be between 0 and ${MAX} BDT`;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const { ticket } = await api<{ ticket: Ticket }>('/tickets', {
        method: 'POST',
        body: {
          type: 'REFERENCE_SELL',
          customer: { name: form.name, phone: form.phone, altPhone: form.altPhone },
          referredBy: { name: form.refName, phone: form.refPhone },
          serviceCharge: price,
          manager: form.manager || null,
          note: form.note,
        },
      });
      toast.success(`Forwarded to manager as ${ticket.ticketNo}`);
      router.push(`/sales/${ticket._id}`);
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        const fieldErrs: typeof errors = {};
        (err.details as { path: string; message: string }[]).forEach((d) => {
          const k = FIELD_FOR[d.path];
          if (k) fieldErrs[k] = d.message;
        });
        setErrors(fieldErrs);
      }
      toast.error(err instanceof ApiError ? err.message : 'Could not create the reference sell');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="New reference sell"
        description="A referred customer wants a new tracker installed. Take their details and forward them to a manager. The technician records the device and vehicle at installation."
      />
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Customer name" error={errors.name}>
              <Input required minLength={2} value={form.name} onChange={set('name')} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Contact number" error={errors.phone}>
                <Input type="tel" inputMode="tel" required placeholder="01XXXXXXXXX" value={form.phone} onChange={set('phone')} />
              </Field>
              <Field label="Alternate number (optional)" error={errors.altPhone}>
                <Input type="tel" inputMode="tel" value={form.altPhone} onChange={set('altPhone')} />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Referred by</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Referrer’s name" error={errors.refName}>
                <Input required minLength={2} value={form.refName} onChange={set('refName')} placeholder="Existing customer or contact" />
              </Field>
              <Field label="Referrer’s number" error={errors.refPhone}>
                <Input type="tel" inputMode="tel" required placeholder="01XXXXXXXXX" value={form.refPhone} onChange={set('refPhone')} />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Sale</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Price (BDT)" error={errors.price} hint={`Device + installation, 0 – ${MAX} BDT`}>
              <Input type="number" inputMode="numeric" min={0} max={MAX} required value={form.price} onChange={set('price')} />
            </Field>
            <Field label="Forward to manager" hint="Leave empty for any available manager">
              <Select value={form.manager} onChange={set('manager')}>
                <option value="">Any manager</option>
                {managers?.users.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
              </Select>
            </Field>
            <Field label="Note for manager (optional)">
              <Input value={form.note} onChange={set('note')} placeholder="e.g. Wants installation this week" />
            </Field>
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end lg:col-span-2">
          <Button type="button" variant="outline" size="lg" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" size="lg" loading={busy}>Forward to manager</Button>
        </div>
      </form>
    </>
  );
}
