import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adminAgent, resetDb, seedProduct, startDb, stopDb } from './helpers';
import { Media } from '../src/models/Media';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

describe('media library', () => {
  it('reports a clear error when Cloudinary is not configured', async () => {
    const a = await adminAgent();
    const r = await a.post('/api/admin/media').attach('files', Buffer.from('x'), { filename: 'a.png', contentType: 'image/png' });
    expect(r.status).toBe(503);
    expect(r.body.message).toMatch(/Cloudinary/);
  });

  it('rejects non-image uploads by mime type', async () => {
    const a = await adminAgent();
    const r = await a.post('/api/admin/media').attach('files', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(r.status).toBe(400);
  });

  it('serialises assigned images, blocks deleting images in use and allows unused ones', async () => {
    const a = await adminAgent();
    const used = await Media.create({ publicId: 'amara/used', url: 'https://res.cloudinary.com/demo/image/upload/used.jpg', width: 1200, height: 1600, originalName: 'used.jpg' });
    const spare = await Media.create({ publicId: 'amara/spare', url: 'https://res.cloudinary.com/demo/image/upload/spare.jpg', originalName: 'spare.jpg' });
    const { product, res } = await seedProduct(a, { images: [{ media: String(used._id), alt: 'Front view' }] });
    expect(res.status).toBe(201);
    expect(product.images[0]).toMatchObject({ url: used.url, alt: 'Front view' });
    const del = await a.delete(`/api/admin/media/${used._id}`);
    expect(del.status).toBe(409);
    const unused = await a.get('/api/admin/media?unused=true').expect(200);
    expect(unused.body.items.map((m: any) => m.id)).toEqual([String(spare._id)]);
    await a.put(`/api/admin/products/${product.id}`).send({ name: 'Test Dress', category: product.category.id, price: 100000, colors: product.colors, sizes: product.sizes, images: [] }).expect(200);
    expect((await a.get('/api/admin/media?unused=true')).body.total).toBe(2);
  });

  it('updates homepage content and keeps image slots empty by default', async () => {
    const a = await adminAgent();
    const home = await a.get('/api/admin/home').expect(200);
    expect(home.body.hero.desktopImage).toBeNull();
    expect(home.body.hero.headline).toBe('Elegance, beyond form.');
    const next = { ...home.body, hero: { ...home.body.hero, headline: 'New headline', desktopImage: { media: null, alt: '' }, mobileImage: { media: null, alt: '' } },
      newCollection: { ...home.body.newCollection, image: { media: null, alt: '' } }, campaign: { ...home.body.campaign, mainImage: { media: null, alt: '' }, supportImage: { media: null, alt: '' } }, house: { ...home.body.house, image: { media: null, alt: '' } } };
    const saved = await a.put('/api/admin/home').send(next).expect(200);
    expect(saved.body.hero.headline).toBe('New headline');
  });
});
