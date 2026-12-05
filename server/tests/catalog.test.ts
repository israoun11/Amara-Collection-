import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { adminAgent, app, resetDb, seedProduct, startDb, stopDb } from './helpers';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

describe('category and product management', () => {
  it('runs category CRUD and blocks deleting a non-empty category', async () => {
    const a = await adminAgent();
    const c = await a.post('/api/admin/categories').send({ name: 'Tops', showOnHome: true }).expect(201);
    expect(c.body.category.slug).toBe('tops');
    expect(c.body.category.image).toBeNull(); // image slot starts empty
    await a.put(`/api/admin/categories/${c.body.category.id}`).send({ name: 'Tops & Blouses' }).expect(200);
    const { categoryId } = await seedProduct(a);
    await a.delete(`/api/admin/categories/${categoryId}`).expect(409);
    await a.delete(`/api/admin/categories/${c.body.category.id}`).expect(200);
  });

  it('creates a product with empty images and lists it publicly in its category', async () => {
    const a = await adminAgent();
    const { product, res } = await seedProduct(a);
    expect(res.status).toBe(201);
    expect(product.images).toEqual([]);
    expect(product.totalStock).toBe(4);
    const list = await request(app).get('/api/products?category=dresses').expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.facets.sizes.sort()).toEqual(['M', 'S']);
    const detail = await request(app).get(`/api/products/${product.slug}`).expect(200);
    expect(detail.body.product.name).toBe('Test Dress');
  });

  it('hides unpublished products and empty collections stay empty', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a, { isPublished: false });
    await request(app).get(`/api/products/${product.slug}`).expect(404);
    const list = await request(app).get('/api/products?category=dresses').expect(200);
    expect(list.body.items).toEqual([]);
  });

  it('validates product input', async () => {
    const a = await adminAgent();
    const { categoryId } = await seedProduct(a);
    await a.post('/api/admin/products').send({ name: '', category: categoryId, price: 0, colors: [], sizes: [] }).expect(400);
    const r = await a.post('/api/admin/products').send({ name: 'Sale', category: categoryId, price: 1000, salePrice: 2000, colors: [{ name: 'Noir', hex: '#171717' }], sizes: ['S'] });
    expect(r.status).toBe(400);
  });

  it('filters, sorts and updates the effective price', async () => {
    const a = await adminAgent();
    await seedProduct(a, { name: 'Cheap', price: 50000 });
    await seedProduct(a, { name: 'Pricey', price: 200000, salePrice: 150000 });
    const asc = await request(app).get('/api/products?sort=price_asc').expect(200);
    expect(asc.body.items.map((p: any) => p.name)).toEqual(['Cheap', 'Pricey']);
    const desc = await request(app).get('/api/products?sort=price_desc').expect(200);
    expect(desc.body.items[0].effectivePrice).toBe(150000);
    const ranged = await request(app).get('/api/products?minPrice=100000').expect(200);
    expect(ranged.body.total).toBe(1);
  });

  it('rejects an image reference that does not exist', async () => {
    const a = await adminAgent();
    const { res } = await seedProduct(a, { images: [{ media: '64b64b64b64b64b64b64b64b', alt: 'x' }] });
    expect(res.status).toBe(400);
  });
});
