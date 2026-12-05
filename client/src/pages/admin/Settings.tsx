import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { fromMinor, toMinor } from '@/lib/format';
import { useSettings } from '@/lib/queries';
import { Button, errMsg, Field, Input, Spinner, Textarea, useToast } from '@/components/ui';
import { Card, PageHeader } from '@/components/admin/common';

type Raw = any;
type Method = { id: string; label: string; fee: string; eta: string };
type S = { storeName: string; code: string; decimals: number; methods: Method[]; free: string; tax: string; pod: boolean; contact: { email: string; phone: string; address: string }; social: { label: string; url: string }[]; policies: { privacy: string; terms: string; shippingReturns: string; about: string }; sizeGuide: string };

const fromApi = (r: Raw): S => {
  const d = r.currency.decimals;
  return {
    storeName: r.storeName, code: r.currency.code, decimals: d,
    methods: r.shippingMethods.map((m: Raw) => ({ id: m.id, label: m.label, fee: fromMinor(m.fee, d), eta: m.eta ?? '' })),
    free: fromMinor(r.freeShippingThreshold, d), tax: String(r.taxRatePercent), pod: r.payOnDeliveryEnabled,
    contact: { email: r.contact.email, phone: r.contact.phone, address: r.contact.address }, social: r.social.map((x: Raw) => ({ label: x.label, url: x.url })),
    policies: { privacy: r.policies.privacy, terms: r.policies.terms, shippingReturns: r.policies.shippingReturns, about: r.policies.about }, sizeGuide: r.sizeGuide,
  };
};
const toApi = (s: S) => ({
  storeName: s.storeName, currency: { code: s.code.toUpperCase(), decimals: s.decimals },
  shippingMethods: s.methods.map((m) => ({ id: m.id, label: m.label, fee: toMinor(m.fee || 0, s.decimals), eta: m.eta })),
  freeShippingThreshold: toMinor(s.free || 0, s.decimals), taxRatePercent: Number(s.tax || 0), payOnDeliveryEnabled: s.pod,
  contact: s.contact, social: s.social, policies: s.policies, sizeGuide: s.sizeGuide,
});

export default function SettingsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { settings: pub } = useSettings();
  const q = useQuery({ queryKey: ['admin-settings'], queryFn: () => api<{ settings: Raw }>('/admin/settings') });
  const [s, setS] = useState<S | null>(null);
  useEffect(() => { if (q.data) setS(fromApi(q.data.settings)); }, [q.data]);
  const save = useMutation({
    mutationFn: () => api<{ settings: Raw }>('/admin/settings', { method: 'PUT', body: toApi(s!) }),
    onSuccess: (r) => { setS(fromApi(r.settings)); toast('Settings saved'); void qc.invalidateQueries({ queryKey: ['settings'] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  if (!s) return <Spinner />;
  const set = (p: Partial<S>) => setS({ ...s, ...p });
  const setMethod = (i: number, p: Partial<Method>) => set({ methods: s.methods.map((m, k) => (k === i ? { ...m, ...p } : m)) });
  return (
    <>
      <PageHeader title="Settings"><Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save settings'}</Button></PageHeader>
      <div className="space-y-6">
        <Card title="Integrations status">
          <ul className="space-y-1 text-sm"><li>Image storage (Cloudinary): <strong className="font-normal">{pub.imageUploads ? 'configured' : 'not configured'}</strong></li><li>Card payments (Stripe): <strong className="font-normal">{pub.payments.card ? 'configured' : 'not configured'}</strong></li></ul>
          <p className="mt-3 text-xs text-muted">These are controlled by environment variables on the server. See the README.</p>
        </Card>
        <Card title="Store">
          <div className="grid gap-5 md:grid-cols-3">
            <Field label="Store name"><Input value={s.storeName} onChange={(e) => set({ storeName: e.target.value })} /></Field>
            <Field label="Currency code" hint="Three letters, e.g. EUR, USD, TND."><Input maxLength={3} value={s.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} /></Field>
            <Field label="Decimal places" hint="TND uses 3. Changing this does not convert existing prices."><Input type="number" min={0} max={3} value={s.decimals} onChange={(e) => set({ decimals: Math.min(3, Math.max(0, Number(e.target.value) || 0)) })} /></Field>
            <Field label="Tax rate included in prices (%)"><Input inputMode="decimal" value={s.tax} onChange={(e) => set({ tax: e.target.value })} /></Field>
          </div>
        </Card>
        <Card title="Shipping and payment">
          {s.methods.map((m, i) => (
            <div key={i} className="mb-4 grid gap-4 md:grid-cols-[1fr_1.5fr_1fr_1fr_auto] md:items-end">
              <Field label="ID" hint="lowercase-with-dashes"><Input value={m.id} onChange={(e) => setMethod(i, { id: e.target.value })} /></Field>
              <Field label="Label"><Input value={m.label} onChange={(e) => setMethod(i, { label: e.target.value })} /></Field>
              <Field label={`Fee (${s.code})`}><Input inputMode="decimal" value={m.fee} onChange={(e) => setMethod(i, { fee: e.target.value })} /></Field>
              <Field label="Delivery time"><Input value={m.eta} onChange={(e) => setMethod(i, { eta: e.target.value })} /></Field>
              <Button variant="link" disabled={s.methods.length === 1} onClick={() => set({ methods: s.methods.filter((_, k) => k !== i) })}>Remove</Button>
            </div>
          ))}
          <Button variant="outline" className="px-4 py-2.5" onClick={() => set({ methods: [...s.methods, { id: `method-${s.methods.length + 1}`, label: '', fee: '0', eta: '' }] })}>Add shipping method</Button>
          <Field label={`Free shipping threshold (${s.code})`} hint="0 disables free shipping." className="mt-6 max-w-xs"><Input inputMode="decimal" value={s.free} onChange={(e) => set({ free: e.target.value })} /></Field>
          <label className="mt-6 flex items-center gap-2 text-sm"><input type="checkbox" checked={s.pod} onChange={(e) => set({ pod: e.target.checked })} /> Offer “Pay on delivery” at checkout</label>
        </Card>
        <Card title="Contact and social">
          <div className="grid gap-5 md:grid-cols-3">
            <Field label="Email"><Input type="email" value={s.contact.email} onChange={(e) => set({ contact: { ...s.contact, email: e.target.value } })} /></Field>
            <Field label="Phone"><Input value={s.contact.phone} onChange={(e) => set({ contact: { ...s.contact, phone: e.target.value } })} /></Field>
            <Field label="Address"><Textarea rows={2} value={s.contact.address} onChange={(e) => set({ contact: { ...s.contact, address: e.target.value } })} /></Field>
          </div>
          <p className="eyebrow mb-2 mt-6">Social links</p>
          {s.social.map((l, i) => (
            <div key={i} className="mb-3 flex gap-3"><Input placeholder="Label" aria-label="Social label" value={l.label} onChange={(e) => set({ social: s.social.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /><Input placeholder="https://…" aria-label="Social URL" value={l.url} onChange={(e) => set({ social: s.social.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} /><Button variant="link" onClick={() => set({ social: s.social.filter((_, k) => k !== i) })}>Remove</Button></div>
          ))}
          <Button variant="outline" className="px-4 py-2.5" onClick={() => set({ social: [...s.social, { label: '', url: '' }] })}>Add link</Button>
        </Card>
        <Card title="Policies and size guide">
          <div className="space-y-5">
            <Field label="Shipping & returns"><Textarea rows={6} value={s.policies.shippingReturns} onChange={(e) => set({ policies: { ...s.policies, shippingReturns: e.target.value } })} /></Field>
            <Field label="Privacy policy"><Textarea rows={6} value={s.policies.privacy} onChange={(e) => set({ policies: { ...s.policies, privacy: e.target.value } })} /></Field>
            <Field label="Terms & conditions"><Textarea rows={6} value={s.policies.terms} onChange={(e) => set({ policies: { ...s.policies, terms: e.target.value } })} /></Field>
            <Field label="About AMARA (The House page)"><Textarea rows={4} value={s.policies.about} onChange={(e) => set({ policies: { ...s.policies, about: e.target.value } })} /></Field>
            <Field label="Size guide" hint="Shown in the size guide window on product pages."><Textarea rows={6} value={s.sizeGuide} onChange={(e) => set({ sizeGuide: e.target.value })} /></Field>
          </div>
          <p className="mt-3 text-xs text-muted">Policy text is shown exactly as written. Have legal documents reviewed by a qualified professional before publishing.</p>
        </Card>
      </div>
    </>
  );
}
