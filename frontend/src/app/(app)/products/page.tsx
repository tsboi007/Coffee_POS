'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Alert, Button, Dialog, inputCls } from '@/components/ui';
import { api } from '@/lib/api';
import { SIZE_L_SURCHARGE, vnd } from '@/lib/format';
import type { Product } from '@/lib/types';

/** 05 · Quản lý sản phẩm + 06 · Hộp thoại (UC09 · UC10) - chỉ admin */
export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<Product[]>('/products?all=1').then(setProducts).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function toggleActive(p: Product) {
    try {
      await api(`/products/${p.id}`, { method: 'PATCH', body: { active: !p.active } });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không cập nhật được');
    }
  }

  const shown = products.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold">Sản phẩm</h1>
        <input aria-label="Tìm theo tên món" placeholder="Tìm theo tên món…" className={`${inputCls} max-w-72`}
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button variant="primary" onClick={() => setAdding(true)}>+ Thêm món</Button>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs tracking-wide text-muted uppercase">
              <th className="px-4 py-3">Tên món</th>
              <th className="px-4 py-3">Danh mục</th>
              <th className="px-4 py-3 text-right">Giá S / M</th>
              <th className="px-4 py-3 text-right">Giá L (+{vnd(SIZE_L_SURCHARGE)})</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-semibold">{p.name}</td>
                <td className="px-4 py-3">{p.category}</td>
                <td className="px-4 py-3 text-right tabular-nums">{vnd(p.price)}</td>
                <td className="px-4 py-3 text-right text-muted tabular-nums">{p.hasSizeL ? vnd(p.price + SIZE_L_SURCHARGE) : '—'}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${p.active ? 'border-ok/40 bg-ok-soft text-ok' : 'border-line bg-bg text-muted'}`}>
                    {p.active ? 'Đang bán' : 'Ngừng bán'}
                  </span>
                </td>
                <td className="space-x-2 px-4 py-3 text-right whitespace-nowrap">
                  <Button onClick={() => setEditing(p)}>Sửa giá</Button>
                  <Button onClick={() => toggleActive(p)}>{p.active ? 'Ẩn món' : 'Bán lại'}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && <EditPriceDialog product={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {adding && <AddProductDialog categories={[...new Set(products.map((p) => p.category))]}
        onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}
    </div>
  );
}

function EditPriceDialog({ product, onClose, onSaved }: { product: Product; onClose: () => void; onSaved: () => void }) {
  const [price, setPrice] = useState(String(product.price));
  const [error, setError] = useState('');
  const value = Number(price);
  const valid = Number.isInteger(value) && value > 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return setError('Giá phải là số nguyên dương, đơn vị đồng.');
    try {
      await api(`/products/${product.id}`, { method: 'PATCH', body: { price: value } });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được');
    }
  }

  return (
    <Dialog title={`Sửa giá — ${product.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">Giá hiện tại: <b className="text-ink">{vnd(product.price)}</b></p>
        <div className="space-y-1">
          <label htmlFor="price" className="text-sm font-semibold">Giá mới (S / M) *</label>
          <input id="price" inputMode="numeric" className={inputCls} value={price} autoFocus
            onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} />
        </div>
        {valid && (
          <Alert tone="info">
            Size S / M: {vnd(value)}
            {product.hasSizeL && <> · Size L: {vnd(value)} + {vnd(SIZE_L_SURCHARGE)} = <b>{vnd(value + SIZE_L_SURCHARGE)}</b></>}
          </Alert>
        )}
        {error && <Alert>{error}</Alert>}
        <p className="text-xs text-muted">Đơn đã tạo giữ nguyên giá cũ. Giá mới áp dụng cho đơn tạo sau khi lưu.</p>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary" disabled={!valid}>Lưu giá</Button>
        </div>
      </form>
    </Dialog>
  );
}

function AddProductDialog({ categories, onClose, onSaved }: { categories: string[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0] ?? '');
  const [price, setPrice] = useState('');
  const [hasSizeL, setHasSizeL] = useState(true);
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(price);
    if (!name.trim()) return setError('Tên món không được để trống.');
    if (!category.trim()) return setError('Danh mục không được để trống.');
    if (!Number.isInteger(value) || value <= 0) return setError('Giá phải là số nguyên dương, đơn vị đồng.');
    try {
      await api('/products', { method: 'POST', body: { name: name.trim(), category: category.trim(), price: value, hasSizeL, active } });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thêm được món');
    }
  }

  return (
    <Dialog title="Thêm món mới" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="new-name" className="text-sm font-semibold">Tên món *</label>
          <input id="new-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="vd. Trà vải" autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="new-cat" className="text-sm font-semibold">Danh mục *</label>
            <input id="new-cat" list="cats" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} />
            <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="space-y-1">
            <label htmlFor="new-price" className="text-sm font-semibold">Giá S / M *</label>
            <input id="new-price" inputMode="numeric" className={inputCls} value={price} placeholder="vd. 39000"
              onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hasSizeL} onChange={(e) => setHasSizeL(e.target.checked)} />
          Có size L (+{vnd(SIZE_L_SURCHARGE)})
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Đang bán
        </label>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Hủy</Button>
          <Button type="submit" variant="primary">Thêm món</Button>
        </div>
      </form>
    </Dialog>
  );
}
