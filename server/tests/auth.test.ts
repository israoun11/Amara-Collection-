import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { adminAgent, agent, app, customerAgent, resetDb, startDb, stopDb } from './helpers';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

describe('authentication', () => {
  it('registers, reads the profile and logs out', async () => {
    const a = await customerAgent();
    const me = await a.get('/api/auth/me').expect(200);
    expect(me.body.user.email).toBe('jane@test.local');
    expect(me.body.user.role).toBe('customer');
    expect(me.body.user.passwordHash).toBeUndefined();
    await a.post('/api/auth/logout').expect(200);
    await a.get('/api/auth/me').expect(401);
  });

  it('rejects weak passwords and duplicate emails', async () => {
    const a = agent();
    await a.post('/api/auth/register').send({ email: 'x@test.local', password: 'short', firstName: 'X', lastName: 'Y' }).expect(400);
    await customerAgent('dup@test.local');
    await a.post('/api/auth/register').send({ email: 'dup@test.local', password: 'Password123', firstName: 'X', lastName: 'Y' }).expect(409);
  });

  it('rejects wrong credentials with a generic message', async () => {
    await customerAgent();
    const r = await agent().post('/api/auth/login').send({ email: 'jane@test.local', password: 'Wrong12345' }).expect(401);
    expect(r.body.message).toMatch(/incorrect/i);
  });

  it('manages saved addresses', async () => {
    const a = await customerAgent();
    const addr = { firstName: 'Jane', lastName: 'Doe', line1: '1 Rue Test', city: 'Tunis', postalCode: '1000', country: 'Tunisia' };
    const r = await a.post('/api/auth/addresses').send(addr).expect(201);
    expect(r.body.user.addresses).toHaveLength(1);
    expect(r.body.user.addresses[0].isDefault).toBe(true);
    const id = r.body.user.addresses[0].id;
    const del = await a.delete(`/api/auth/addresses/${id}`).expect(200);
    expect(del.body.user.addresses).toHaveLength(0);
  });
});

describe('authorization', () => {
  it('blocks anonymous and customer access to the admin API', async () => {
    await request(app).get('/api/admin/dashboard').expect(401);
    const c = await customerAgent();
    await c.get('/api/admin/dashboard').expect(403);
    await c.post('/api/admin/categories').send({ name: 'Nope' }).expect(403);
  });

  it('allows administrators', async () => {
    const a = await adminAgent();
    const r = await a.get('/api/admin/dashboard').expect(200);
    expect(r.body.stats.orders).toBe(0);
  });

  it('treats a malformed token as an expired session', async () => {
    const r = await request(app).get('/api/admin/dashboard').set('Authorization', 'Bearer not.a.token').expect(401);
    expect(r.body.message).toMatch(/expired/i);
  });

  it('rejects state-changing requests without the CSRF header', async () => {
    await request(app).post('/api/auth/logout').expect(403);
  });
});
