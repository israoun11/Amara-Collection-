import { Product } from '../models/Product';

type Line = { product: any; sku: string; quantity: number };

export async function restoreStock(lines: Line[]) {
  for (const l of lines) {
    await Product.updateOne({ _id: l.product, 'variants.sku': l.sku }, { $inc: { 'variants.$.stock': l.quantity, totalStock: l.quantity } });
  }
}
