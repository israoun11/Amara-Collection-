import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../src/app';
import { connectDb, disconnectDb } from '../src/config/db';
import { User } from '../src/models/User';

let mongod: MongoMemoryServer;
export const app = createApp();

export async function startDb() {
  mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
}
export async function stopDb() {
  await disconnectDb();
  await mongod.stop();
}
export async function resetDb() {
  const cols = await mongoose.connection.db!.collections();
  await Promise.all(cols.map((c) => c.deleteMany({})));
}

/** Supertest agent that keeps cookies and sends the required CSRF header. */
export function agent() {
  return request.agent(app).set('X-Requested-With', 'amara');
}

export async function adminAgent() {
  await User.create({ email: 'admin@test.local', passwordHash: await bcrypt.hash('Password123', 4), firstName: 'Ada', lastName: 'Min', role: 'admin' });
  const a = agent();
  await a.post('/api/auth/login').send({ email: 'admin@test.local', password: 'Password123' }).expect(200);
  return a;
}

export async function customerAgent(email = 'jane@test.local') {
  const a = agent();
  await a.post('/api/auth/register').send({ email, password: 'Password123', firstName: 'Jane', lastName: 'Doe' }).expect(201);
  return a;
}

/** Creates a category + published product through the real admin API. */
export async function seedProduct(admin: ReturnType<typeof agent>, over: Record<string, unknown> = {}) {
  const cat = await admin.post('/api/admin/categories').send({ name: 'Dresses' });
  const categoryId = cat.body.category?.id ?? (await admin.get('/api/admin/categories')).body.items[0].id;
  const res = await admin.post('/api/admin/products').send({
    name: 'Test Dress', category: categoryId, price: 100000,
    colors: [{ name: 'Ivory', hex: '#E9E4DA' }], sizes: ['S', 'M'],
    variants: [{ color: 'Ivory', size: 'S', stock: 3 }, { color: 'Ivory', size: 'M', stock: 1 }],
    isPublished: true, ...over,
  });
  return { categoryId, product: res.body.product, res };
}
