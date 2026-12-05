import bcrypt from 'bcrypt';
import { connectDb, disconnectDb } from '../config/db';
import { env } from '../config/env';
import { User } from '../models/User';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { getHome, getSettings } from '../models/Content';

const CATEGORIES = ['Dresses', 'Tops', 'Jackets', 'Trousers', 'Skirts'];

async function admin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 10 chars) in server/.env first.');
  const email = env.ADMIN_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const existing = await User.findOne({ email });
  if (existing) {
  existing.firstName = env.ADMIN_FIRST_NAME;
  existing.lastName = 'Administrator';
  existing.role = 'admin';
  existing.isActive = true;
  existing.passwordHash = passwordHash;
  await existing.save();
    console.log(`Updated existing user ${email} as administrator.`);
  } else {
    await User.create({ email, passwordHash, firstName: env.ADMIN_FIRST_NAME, lastName: 'Administrator', role: 'admin' });
    console.log(`Created administrator ${email}.`);
  }
}

/** Creates the store settings, empty homepage content and the five categories. No images, no products. */
async function defaults() {
  await getSettings();
  await getHome();
  for (const [i, name] of CATEGORIES.entries()) {
    const slug = name.toLowerCase();
    await Category.updateOne({ slug }, { $setOnInsert: { name, slug, sortOrder: i, showOnHome: true, isActive: true } }, { upsert: true });
  }
  console.log('Default settings, homepage content and categories are in place.');
}

/** OPTIONAL development data. Every record is flagged isDemo and can be removed with `seed:demo:clean`. */
async function demo() {
  await defaults();
  const colors = [{ name: 'Ivory', hex: '#E9E4DA' }, { name: 'Noir', hex: '#171717' }];
  const sizes = ['XS', 'S', 'M', 'L'];
  const items: [string, string, number][] = [
    ['Demo Evening Dress', 'dresses', 145000], ['Demo Sculpted Midi Dress', 'dresses', 98000], ['Demo Long Dress', 'dresses', 118000],
    ['Demo Silk Top', 'tops', 42000], ['Demo Tailored Jacket', 'jackets', 129000], ['Demo Wide Trousers', 'trousers', 65000], ['Demo Pleated Skirt', 'skirts', 59000],
  ];
  for (const [i, [name, cat, price]] of items.entries()) {
    const category = await Category.findOne({ slug: cat });
    if (!category) continue;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (await Product.exists({ slug })) continue;
    await Product.create({
      name, slug, category: category._id, price, colors, sizes, isPublished: true, isFeatured: i < 4, isDemo: true,
      description: 'Development placeholder product.', composition: '100% demo fabric.',
      variants: colors.flatMap((c, ci) => sizes.map((s) => ({ sku: `DEMO-${i}-${ci}-${s}`, color: c.name, size: s, stock: 5 }))),
    });
  }
  console.log('Demo products created (flagged isDemo).');
}

async function demoClean() {
  const r = await Product.deleteMany({ isDemo: true });
  console.log(`Removed ${r.deletedCount} demo products.`);
}

const tasks: Record<string, () => Promise<void>> = { admin, defaults, demo, 'demo:clean': demoClean };

(async () => {
  const name = process.argv[2];
  if (!tasks[name]) throw new Error(`Unknown seed task "${name}". Use: ${Object.keys(tasks).join(', ')}`);
  await connectDb();
  await tasks[name]();
  await disconnectDb();
})().catch(async (e) => {
  console.error(e.message ?? e);
  await disconnectDb();
  process.exit(1);
});
