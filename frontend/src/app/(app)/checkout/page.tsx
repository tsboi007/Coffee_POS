'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, inputCls } from '@/components/ui';
import { api } from '@/lib/api';
import { MAX_QTY, MIN_QTY, SIZE_L_SURCHARGE, unitPrice, vnd } from '@/lib/format';
import type { Order, Product, Size } from '@/lib/types';

interface CartLine {
  key: string;
  productId: number;
  name: string;
  size: Size;
  qty: number;
  unit: number;
}

/** 02 · Bán hàng (UC02 · UC03 · UC04 · UC05) */
export default function CheckoutPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);
  const [size, setSize] = useState<Size>('M');
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    api<Product[]>('/products').then(setProducts).catch((e) => setError(e.message));
  }, []);

  const categories = useMemo(() => ['Tất cả', ...new Set(products.map((p) => p.category))], [products]);
  const visible = products.filter(
    (p) =>
      (category === 'Tất cả' || p.category === category) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const total = cart.reduce((s, l) => s + l.unit * l.qty, 0);
  const cups = cart.reduce((s, l) => s + l.qty, 0);
  const qtyValid = Number.isInteger(qty) && qty >= MIN_QTY && qty <= MAX_QTY;

  function pick(p: Product) {
    setSelected(p);
    setSize('M');
    setQty(1);
    setError('');
  }

  function addToCart() {
    if (!selected || !qtyValid) return;
    const key = `${selected.id}-${size}`;
    const existing = cart.find((l) => l.key === key);
    if (existing && existing.qty + qty > MAX_QTY) {
      setError(`Mỗi món tối đa ${MAX_QTY} ly trong một đơn`);
      return;
    }
    setError('');
    setCart(
      existing
        ? cart.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
        : [...cart, { key, productId: selected.id, name: selected.name, size, qty, unit: unitPrice(selected.price, size) }],
    );
  }

  function changeQty(key: string, delta: number) {
    setCart(cart.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, Math.max(MIN_QTY, l.qty + delta)) } : l)));
  }

  async function pay() {
    setPaying(true);
    setError('');
    try {
      // Chỉ gửi productId, size, qty. Giá và tổng do server tính.
      const order = await api<Order>('/orders', {
        method: 'POST',
        body: { items: cart.map(({ productId, size, qty }) => ({ productId, size, qty })) },
      });
      router.push(`/receipt/${order.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tạo được đơn');
      setPaying(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <section className="min-w-0 space-y-4" aria-label="Chọn món">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Button key={c} variant={c === category ? 'primary' : 'secondary'} onClick={() => setCategory(c)}>{c}</Button>
          ))}
          <input aria-label="Tìm món" placeholder="Tìm món…" className={`${inputCls} max-w-60`} value={search}
            onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {visible.map((p) => (
            <button key={p.id} type="button" onClick={() => pick(p)} aria-pressed={selected?.id === p.id}
              className={`rounded-xl border bg-surface p-4 text-left transition hover:border-ink ${selected?.id === p.id ? 'border-2 border-ink' : 'border-line'}`}>
              <span className="block font-semibold">{p.name}</span>
              <span className="text-sm text-muted">{vnd(p.price)}</span>
            </button>
          ))}
        </div>

        {selected && (
          <div className="space-y-4 rounded-xl border border-line bg-surface p-5">
            <h2 className="text-lg font-bold">Tùy chọn: {selected.name}</h2>
            <div className="flex flex-wrap items-end gap-6">
              <fieldset>
                <legend className="mb-1 text-sm font-semibold">Size</legend>
                <div className="flex gap-2">
                  {(['S', 'M', 'L'] as Size[]).map((s) => (
                    <Button key={s} variant={size === s ? 'primary' : 'secondary'} aria-pressed={size === s}
                      disabled={s === 'L' && !selected.hasSizeL} onClick={() => setSize(s)}>
                      {s === 'L' ? `L +${vnd(SIZE_L_SURCHARGE)}` : s}
                    </Button>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="qty" className="mb-1 block text-sm font-semibold">Số lượng ({MIN_QTY}–{MAX_QTY})</label>
                <div className="flex gap-1">
                  <Button aria-label="Giảm" onClick={() => setQty((q) => Math.max(MIN_QTY, q - 1))}>−</Button>
                  <input id="qty" type="number" min={MIN_QTY} max={MAX_QTY} className={`${inputCls} w-20 text-center`}
                    value={Number.isNaN(qty) ? '' : qty} onChange={(e) => setQty(e.target.valueAsNumber)} />
                  <Button aria-label="Tăng" onClick={() => setQty((q) => Math.min(MAX_QTY, (q || 0) + 1))}>+</Button>
                </div>
              </div>
            </div>
            {!qtyValid && <Alert>Số lượng mỗi món phải từ {MIN_QTY} đến {MAX_QTY} ly.</Alert>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">
                Đơn giá: {vnd(selected.price)}
                {size === 'L' && <> + {vnd(SIZE_L_SURCHARGE)} (size L)</>} = <b>{vnd(unitPrice(selected.price, size))}</b>
              </p>
              <Button variant="primary" onClick={addToCart} disabled={!qtyValid}>Thêm vào đơn</Button>
            </div>
          </div>
        )}
      </section>

      <aside className="flex flex-col rounded-xl border border-line bg-surface p-5 lg:sticky lg:top-6 lg:self-start" aria-label="Đơn hiện tại">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Đơn hiện tại</h2>
          <span className="text-sm text-muted">{cart.length} món · {cups} ly</span>
        </div>
        <ul className="my-4 divide-y divide-line">
          {cart.length === 0 && <li className="py-6 text-center text-sm text-muted">Chưa có món nào. Chọn món bên trái.</li>}
          {cart.map((l) => (
            <li key={l.key} className="flex items-center gap-2 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{l.name}</p>
                <p className="text-xs text-muted">Size {l.size}{l.size === 'L' && ` (+${vnd(SIZE_L_SURCHARGE)})`} · {vnd(l.unit)}</p>
              </div>
              <Button className="px-2 py-1" aria-label={`Giảm ${l.name}`} onClick={() => changeQty(l.key, -1)}>−</Button>
              <span className="w-6 text-center tabular-nums">{l.qty}</span>
              <Button className="px-2 py-1" aria-label={`Tăng ${l.name}`} onClick={() => changeQty(l.key, 1)}>+</Button>
              <span className="w-20 text-right font-semibold tabular-nums">{vnd(l.unit * l.qty)}</span>
              <button type="button" aria-label={`Xóa ${l.name}`} className="px-1 text-lg text-danger"
                onClick={() => setCart(cart.filter((x) => x.key !== l.key))}>×</button>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-lg font-bold">Tổng cộng</span>
          <span className="text-2xl font-bold tabular-nums">{vnd(total)}</span>
        </div>
        <p className="mt-2 text-xs text-muted">Tổng cuối cùng do server tính lại theo giá trong bảng sản phẩm.</p>
        {error && <div className="mt-3"><Alert>{error}</Alert></div>}
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-3">
          <Button variant="danger" onClick={() => setCart([])} disabled={cart.length === 0}>Hủy đơn</Button>
          <Button variant="primary" className="py-3 text-base" onClick={pay} disabled={cart.length === 0 || paying}>
            {paying ? 'Đang tạo đơn…' : 'Thanh toán'}
          </Button>
        </div>
      </aside>
    </div>
  );
}
