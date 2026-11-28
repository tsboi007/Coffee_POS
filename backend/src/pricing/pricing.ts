/**
 * Luật tính tiền CoffeePOS - hàm thuần, không phụ thuộc DB để unit test dễ.
 * Trả lời câu hỏi của chủ quán: "Sửa giá xong làm sao biết không tính sai?"
 */

export const SIZE_L_SURCHARGE = 6_000;
export const MIN_QTY = 1;
export const MAX_QTY = 50;

export type SizeCode = 'S' | 'M' | 'L';

export interface PricedProduct {
  id: number;
  name: string;
  price: number;
  hasSizeL: boolean;
  active: boolean;
}

export interface CartItem {
  productId: number;
  size: SizeCode;
  qty: number;
}

export interface PricedLine {
  productId: number;
  productName: string;
  size: SizeCode;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export class PricingError extends Error {}

export function unitPrice(product: Pick<PricedProduct, 'price'>, size: SizeCode): number {
  return product.price + (size === 'L' ? SIZE_L_SURCHARGE : 0);
}

/**
 * Tính tổng đơn từ giá trong DB. Không bao giờ nhận giá từ client.
 * @throws PricingError khi vi phạm luật bán hàng
 */
export function priceOrder(
  items: CartItem[],
  products: Map<number, PricedProduct>,
): { lines: PricedLine[]; total: number } {
  if (!items || items.length === 0) {
    throw new PricingError('Đơn phải có ít nhất một món');
  }

  const lines = items.map((item) => {
    if (!Number.isInteger(item.qty) || item.qty < MIN_QTY || item.qty > MAX_QTY) {
      throw new PricingError(`Số lượng mỗi món phải từ ${MIN_QTY} đến ${MAX_QTY} ly`);
    }
    const product = products.get(item.productId);
    if (!product || !product.active) {
      throw new PricingError(`Món #${item.productId} không tồn tại hoặc đã ngừng bán`);
    }
    if (item.size === 'L' && !product.hasSizeL) {
      throw new PricingError(`Món "${product.name}" không có size L`);
    }
    const price = unitPrice(product, item.size);
    return {
      productId: product.id,
      productName: product.name,
      size: item.size,
      qty: item.qty,
      unitPrice: price,
      lineTotal: price * item.qty,
    };
  });

  return { lines, total: lines.reduce((sum, l) => sum + l.lineTotal, 0) };
}
