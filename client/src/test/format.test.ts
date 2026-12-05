import { cdn, formatMoney, fromMinor, toMinor } from '@/lib/format';
import { mergeItems } from '@/context/Cart';

describe('money and image helpers', () => {
  it('converts between major and minor units without float drift', () => {
    expect(toMinor('19.99', 2)).toBe(1999);
    expect(toMinor('1450', 3)).toBe(1450000);
    expect(fromMinor(1999, 2)).toBe('19.99');
  });
  it('formats money using the configured decimals', () => {
    expect(formatMoney(145000, { code: 'EUR', decimals: 2 })).toContain('1,450.00');
    expect(formatMoney(1450000, { code: 'TND', decimals: 3 })).toContain('1,450.000');
  });
  it('adds Cloudinary transformations only to Cloudinary URLs', () => {
    expect(cdn('https://res.cloudinary.com/x/image/upload/v1/a.jpg', 800)).toContain('/upload/f_auto,q_auto,c_limit,w_800/');
    expect(cdn('https://example.com/a.jpg', 800)).toBe('https://example.com/a.jpg');
  });
  it('merges bags by line and caps quantity', () => {
    const a = [{ productId: '1', slug: 's', color: 'Noir', size: 'S', quantity: 3 }];
    const b = [{ productId: '1', slug: 's', color: 'Noir', size: 'S', quantity: 20 }, { productId: '2', slug: 't', color: 'Ivory', size: 'M', quantity: 1 }];
    const m = mergeItems(a, b);
    expect(m).toHaveLength(2);
    expect(m.find((i) => i.productId === '1')!.quantity).toBe(10);
  });
});
