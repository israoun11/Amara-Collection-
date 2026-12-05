import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { adminAgent, agent, app, customerAgent, resetDb, seedProduct, startDb, stopDb } from './helpers';
import { Product } from '../src/models/Product';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

const address = { firstName: 'Jane', lastName: 'Doe', line1: '1 Rue Test', city: 'Tunis', postalCode: '1000', country: 'Tunisia' };
const body = (productId: string, quantity = 1, size = 'S') => ({
  items: [{ productId, color: 'Ivory', size, quantity }],
  contact: { email: 'jane@test.local', phone: '+21611111111' },
  shippingAddress: address, shippingMethodId: 'standard', paymentMethod: 'pay_on_delivery',
});

describe('orders and stock', () => {
  it('validates a bag and flags stock problems', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a);
    const ok = await request(app).post('/api/cart/validate').set('X-Requested-With', 'amara').send({ items: [{ productId: product.id, color: 'Ivory', size: 'S', quantity: 2 }] }).expect(200);
    expect(ok.body.hasIssues).toBe(false);
    expect(ok.body.subtotal).toBe(200000);
    const low = await request(app).post('/api/cart/validate').set('X-Requested-With', 'amara').send({ items: [{ productId: product.id, color: 'Ivory', size: 'M', quantity: 5 }] }).expect(200);
    expect(low.body.lines[0].issue).toBe('low_stock');
  });

  it('creates an order server-side, recomputes totals and decrements stock', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a);
    const c = await customerAgent();
    const r = await c.post('/api/orders').send({ ...body(product.id, 2), items: [{ productId: product.id, color: 'Ivory', size: 'S', quantity: 2 }] }).expect(201);
    expect(r.body.order.orderNumber).toMatch(/^AM-/);
    expect(r.body.order.subtotal).toBe(200000);
    expect(r.body.order.paymentStatus).toBe('unpaid');
    expect(r.body.accessToken).toBeTruthy();
    const p = await Product.findById(product.id);
    expect(p!.variants.find((v) => v.size === 'S')!.stock).toBe(1);
    const mine = await c.get('/api/orders/mine').expect(200);
    expect(mine.body.items).toHaveLength(1);
  });

  it('refuses to oversell and leaves stock unchanged', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a);
    const r = await agent().post('/api/orders').send(body(product.id, 2, 'M'));
    expect(r.status).toBe(409);
    const p = await Product.findById(product.id);
    expect(p!.totalStock).toBe(4);
  });

  it('rejects card payments when no provider is configured and invalid input', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a);
    await agent().post('/api/orders').send({ ...body(product.id), paymentMethod: 'card' }).expect(400);
    await agent().post('/api/orders').send({ ...body(product.id), contact: { email: 'bad', phone: '1' } }).expect(400);
  });

  it('lets an admin manage the order and restores stock on cancellation', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a);
    const placed = await agent().post('/api/orders').send(body(product.id)).expect(201);
    const id = placed.body.order.id;
    const list = await a.get('/api/admin/orders?search=jane').expect(200);
    expect(list.body.total).toBe(1);
    const upd = await a.patch(`/api/admin/orders/${id}`).send({ status: 'shipped', paymentStatus: 'paid', tracking: { carrier: 'DHL', number: '123' } }).expect(200);
    expect(upd.body.order.status).toBe('shipped');
    const dash = await a.get('/api/admin/dashboard').expect(200);
    expect(dash.body.stats.revenue).toBe(100000);
    await a.patch(`/api/admin/orders/${id}`).send({ status: 'cancelled', note: 'Customer request' }).expect(200);
    expect((await Product.findById(product.id))!.totalStock).toBe(4);
    await a.patch(`/api/admin/orders/${id}`).send({ status: 'processing' }).expect(409);
  });

  it('tracks a guest order only with the matching email', async () => {
    const a = await adminAgent();
    const { product } = await seedProduct(a);
    const placed = await agent().post('/api/orders').send(body(product.id)).expect(201);
    const n = placed.body.order.orderNumber;
    await agent().post('/api/orders/track').send({ orderNumber: n, email: 'other@test.local' }).expect(404);
    await agent().post('/api/orders/track').send({ orderNumber: n, email: 'jane@test.local' }).expect(200);
  });
});
