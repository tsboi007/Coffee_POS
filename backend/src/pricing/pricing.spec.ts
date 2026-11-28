import { PricedProduct, priceOrder, PricingError, SIZE_L_SURCHARGE, unitPrice } from './pricing';

const catalog = (...ps: PricedProduct[]) => new Map(ps.map((p) => [p.id, p]));
const latte: PricedProduct = { id: 1, name: 'Latte', price: 45_000, hasSizeL: true, active: true };
const cfsd: PricedProduct = { id: 2, name: 'Cà phê sữa đá', price: 29_000, hasSizeL: true, active: true };
const croissant: PricedProduct = { id: 3, name: 'Croissant', price: 30_000, hasSizeL: false, active: true };
const stopped: PricedProduct = { id: 4, name: 'Trà đào', price: 45_000, hasSizeL: true, active: false };

describe('unitPrice', () => {
  it('size S và M dùng giá gốc', () => {
    expect(unitPrice(latte, 'S')).toBe(45_000);
    expect(unitPrice(latte, 'M')).toBe(45_000);
  });

  it('size L cộng 6.000đ vào giá', () => {
    expect(SIZE_L_SURCHARGE).toBe(6_000);
    expect(unitPrice(latte, 'L')).toBe(51_000);
  });
});

describe('priceOrder', () => {
  it('tính đúng đơn mẫu trên wireframe: 141.000đ', () => {
    const bacXiu: PricedProduct = { id: 5, name: 'Bạc xỉu', price: 32_000, hasSizeL: true, active: true };
    const { total, lines } = priceOrder(
      [
        { productId: 2, size: 'M', qty: 2 },
        { productId: 1, size: 'L', qty: 1 },
        { productId: 5, size: 'M', qty: 1 },
      ],
      catalog(latte, cfsd, bacXiu),
    );
    expect(lines.map((l) => l.lineTotal)).toEqual([58_000, 51_000, 32_000]);
    expect(total).toBe(141_000);
  });

  it('sửa giá trong catalog thì tổng đổi theo (Q1)', () => {
    const items = [{ productId: 1, size: 'M' as const, qty: 2 }];
    expect(priceOrder(items, catalog(latte)).total).toBe(90_000);
    expect(priceOrder(items, catalog({ ...latte, price: 48_000 })).total).toBe(96_000);
  });

  it('từ chối đơn rỗng', () => {
    expect(() => priceOrder([], catalog(latte))).toThrow(PricingError);
  });

  it.each([0, -1, 51, 1.5])('từ chối qty = %p (B2)', (qty) => {
    expect(() => priceOrder([{ productId: 1, size: 'M', qty }], catalog(latte))).toThrow(
      /từ 1 đến 50/,
    );
  });

  it.each([1, 50])('chấp nhận qty biên = %p', (qty) => {
    expect(priceOrder([{ productId: 1, size: 'M', qty }], catalog(latte)).total).toBe(45_000 * qty);
  });

  it('từ chối món không tồn tại hoặc ngừng bán', () => {
    expect(() => priceOrder([{ productId: 99, size: 'M', qty: 1 }], catalog(latte))).toThrow(PricingError);
    expect(() => priceOrder([{ productId: 4, size: 'M', qty: 1 }], catalog(stopped))).toThrow(PricingError);
  });

  it('từ chối size L cho món không có size L', () => {
    expect(() => priceOrder([{ productId: 3, size: 'L', qty: 1 }], catalog(croissant))).toThrow(/size L/);
  });
});
