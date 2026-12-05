import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { HomeData } from '@/lib/types';
import { Button, errMsg, Field, Input, Select, Spinner, Textarea, useToast } from '@/components/ui';
import { ImagePicker } from '@/components/admin/ImagePicker';
import { Card, fromSlot, PageHeader, toSlot, type ImageSlot } from '@/components/admin/common';

type Block = { title: string; text: string; ctaLabel: string; ctaLink: string };
type State = {
  hero: { headline: string; subline: string; ctaLabel: string; ctaLink: string; textTone: 'light' | 'dark'; desktopImage: ImageSlot; mobileImage: ImageSlot };
  newCollection: Block & { image: ImageSlot };
  categorySection: { title: string; subtitle: string };
  campaign: Block & { mainImage: ImageSlot; supportImage: ImageSlot };
  house: Block & { image: ImageSlot };
  footer: { about: string; newsletterText: string; social: { label: string; url: string }[] };
};

const fromApi = (h: HomeData): State => ({
  hero: { ...h.hero, desktopImage: toSlot(h.hero.desktopImage), mobileImage: toSlot(h.hero.mobileImage) },
  newCollection: { ...h.newCollection, image: toSlot(h.newCollection.image) },
  categorySection: h.categorySection,
  campaign: { ...h.campaign, mainImage: toSlot(h.campaign.mainImage), supportImage: toSlot(h.campaign.supportImage) },
  house: { ...h.house, image: toSlot(h.house.image) },
  footer: h.footer,
});
const toApi = (s: State) => ({
  hero: { ...s.hero, desktopImage: fromSlot(s.hero.desktopImage), mobileImage: fromSlot(s.hero.mobileImage) },
  newCollection: { ...s.newCollection, image: fromSlot(s.newCollection.image) },
  categorySection: s.categorySection,
  campaign: { ...s.campaign, mainImage: fromSlot(s.campaign.mainImage), supportImage: fromSlot(s.campaign.supportImage) },
  house: { ...s.house, image: fromSlot(s.house.image) },
  footer: s.footer,
});

export default function HomeEditor() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['admin-home'], queryFn: () => api<HomeData>('/admin/home') });
  const [s, setS] = useState<State | null>(null);
  useEffect(() => { if (q.data) setS(fromApi(q.data)); }, [q.data]);
  const save = useMutation({
    mutationFn: () => api<HomeData>('/admin/home', { method: 'PUT', body: toApi(s!) }),
    onSuccess: (d) => { setS(fromApi(d)); toast('Homepage saved'); void qc.invalidateQueries({ queryKey: ['home'] }); void qc.invalidateQueries({ queryKey: ['admin-media'] }); },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  if (!s) return <Spinner />;
  const up = <K extends keyof State>(k: K, v: Partial<State[K]>) => setS({ ...s, [k]: { ...s[k], ...v } });
  const text = (k: 'newCollection' | 'campaign' | 'house') => (
    <div className="space-y-5">
      <Field label="Title"><Input value={s[k].title} onChange={(e) => up(k, { title: e.target.value } as any)} /></Field>
      <Field label="Text"><Textarea value={s[k].text} onChange={(e) => up(k, { text: e.target.value } as any)} /></Field>
      <Field label="Button label"><Input value={s[k].ctaLabel} onChange={(e) => up(k, { ctaLabel: e.target.value } as any)} /></Field>
      <Field label="Button link" hint="A path such as /collections/dresses, or a full https:// URL."><Input value={s[k].ctaLink} onChange={(e) => up(k, { ctaLink: e.target.value } as any)} /></Field>
    </div>
  );
  return (
    <>
      <PageHeader title="Homepage"><Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save and publish'}</Button></PageHeader>
      <div className="space-y-6">
        <Card title="01 · Hero">
          <div className="grid gap-8 lg:grid-cols-[1fr_auto_auto]">
            <div className="space-y-5">
              <Field label="Headline"><Input value={s.hero.headline} onChange={(e) => up('hero', { headline: e.target.value })} /></Field>
              <Field label="Supporting line"><Input value={s.hero.subline} onChange={(e) => up('hero', { subline: e.target.value })} /></Field>
              <Field label="Button label"><Input value={s.hero.ctaLabel} onChange={(e) => up('hero', { ctaLabel: e.target.value })} /></Field>
              <Field label="Button link"><Input value={s.hero.ctaLink} onChange={(e) => up('hero', { ctaLink: e.target.value })} /></Field>
              <Field label="Text and navigation color over the image" hint="Use dark if your photograph is bright."><Select value={s.hero.textTone} onChange={(e) => up('hero', { textTone: e.target.value as 'light' | 'dark' })}><option value="light">White text</option><option value="dark">Dark text</option></Select></Field>
            </div>
            <ImagePicker label="Desktop image" value={s.hero.desktopImage} onChange={(v) => up('hero', { desktopImage: v })} ratio="16/10" hint="Landscape, at least 2000 px wide." />
            <ImagePicker label="Mobile image" value={s.hero.mobileImage} onChange={(v) => up('hero', { mobileImage: v })} ratio="3/4" hint="Portrait. Falls back to the desktop image." />
          </div>
        </Card>
        <Card title="02 · New Collection"><div className="grid gap-8 lg:grid-cols-[1fr_auto]">{text('newCollection')}<ImagePicker label="Image" value={s.newCollection.image} onChange={(v) => up('newCollection', { image: v })} ratio="4/5" /></div></Card>
        <Card title="03 · Shop by Category">
          <div className="grid gap-5 md:grid-cols-2"><Field label="Title"><Input value={s.categorySection.title} onChange={(e) => up('categorySection', { title: e.target.value })} /></Field><Field label="Subtitle (optional)"><Input value={s.categorySection.subtitle} onChange={(e) => up('categorySection', { subtitle: e.target.value })} /></Field></div>
          <p className="mt-4 text-sm text-muted">Category images, order and homepage visibility are managed under Categories.</p>
        </Card>
        <Card title="04 · Campaign"><div className="grid gap-8 lg:grid-cols-[1fr_auto_auto]">{text('campaign')}<ImagePicker label="Main image" value={s.campaign.mainImage} onChange={(v) => up('campaign', { mainImage: v })} ratio="4/3" /><ImagePicker label="Supporting image (optional)" value={s.campaign.supportImage} onChange={(v) => up('campaign', { supportImage: v })} ratio="3/4" /></div></Card>
        <Card title="05 · The House of AMARA"><div className="grid gap-8 lg:grid-cols-[1fr_auto]">{text('house')}<ImagePicker label="Image" value={s.house.image} onChange={(v) => up('house', { image: v })} ratio="4/5" /></div></Card>
        <Card title="Footer">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="About text"><Textarea value={s.footer.about} onChange={(e) => up('footer', { about: e.target.value })} /></Field>
            <Field label="Newsletter text"><Input value={s.footer.newsletterText} onChange={(e) => up('footer', { newsletterText: e.target.value })} /></Field>
          </div>
          <p className="eyebrow mb-2 mt-6">Social links</p>
          {s.footer.social.map((l, i) => (
            <div key={i} className="mb-3 flex gap-3"><Input placeholder="Label (Instagram)" aria-label="Social label" value={l.label} onChange={(e) => up('footer', { social: s.footer.social.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} /><Input placeholder="https://…" aria-label="Social URL" value={l.url} onChange={(e) => up('footer', { social: s.footer.social.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)) })} /><Button variant="link" onClick={() => up('footer', { social: s.footer.social.filter((_, k) => k !== i) })}>Remove</Button></div>
          ))}
          <Button variant="outline" className="px-4 py-2.5" onClick={() => up('footer', { social: [...s.footer.social, { label: '', url: '' }] })}>Add link</Button>
        </Card>
      </div>
      <p className="mt-6 text-xs text-muted">Contact details, policies and other store information are in Settings.</p>
    </>
  );
}
