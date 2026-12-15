import React, { useEffect, useState } from 'react';
import { Package, CheckCircle2, AlertCircle } from 'lucide-react';
import { SHOP_CATEGORIES, getAllProducts, createProduct, updateProduct } from '../util/shopApi';

const emptyForm = { name: '', description: '', price: '', category: 'seeds', stock: '', imageUrl: '', plantId: '' };
const inputClass = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm';

const StaffShop = () => {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const load = async () => {
    try {
      const res = await getAllProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Could not load products.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await createProduct({
        name: form.name,
        description: form.description,
        price: Number(form.price),
        category: form.category,
        stock: Number(form.stock || 0),
        imageUrl: form.imageUrl || undefined,
        plantId: form.plantId ? Number(form.plantId) : undefined,
      });
      setForm(emptyForm);
      setMessage({ type: 'success', text: 'Product added.' });
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Could not add the product.' });
    } finally {
      setSaving(false);
    }
  };

  const change = async (product, data, okText) => {
    setMessage(null);
    try {
      await updateProduct(product.id, data);
      setMessage({ type: 'success', text: okText });
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Update failed.' });
    }
  };

  const handleStock = (product) => {
    const value = window.prompt(`New stock for "${product.name}"`, String(product.stock));
    if (value === null) return;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) {
      setMessage({ type: 'error', text: 'Stock must be a whole number, 0 or more.' });
      return;
    }
    change(product, { stock: n }, 'Stock updated.');
  };

  const handlePrice = (product) => {
    const value = window.prompt(`New price in rupees for "${product.name}"`, String(product.price));
    if (value === null) return;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) {
      setMessage({ type: 'error', text: 'Price must be a positive whole number.' });
      return;
    }
    change(product, { price: n }, 'Price updated.');
  };

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="max-w-5xl mx-auto">
        <h1 className="font-display text-3xl tracking-wide mb-8 flex items-center gap-3">
          <Package size={28} /> Manage the shop
        </h1>

        {message && (
          <div className="bg-card rounded-2xl border border-border p-4 mb-6 flex items-center gap-2 text-sm">
            {message.type === 'success' ? (
              <CheckCircle2 size={16} className="text-green-500" />
            ) : (
              <AlertCircle size={16} className="text-red-500" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-card rounded-2xl border border-border p-6 mb-10 grid gap-4 md:grid-cols-2">
          <h2 className="md:col-span-2 font-bold text-lg">Add a product</h2>
          <input className={inputClass} name="name" value={form.name} onChange={handleChange} placeholder="Name" required />
          <select className={inputClass} name="category" value={form.category} onChange={handleChange}>
            {SHOP_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          <input className={inputClass} name="price" type="number" min="1" step="1" value={form.price} onChange={handleChange} placeholder="Price in rupees" required />
          <input className={inputClass} name="stock" type="number" min="0" step="1" value={form.stock} onChange={handleChange} placeholder="Stock" />
          <input className={inputClass} name="imageUrl" value={form.imageUrl} onChange={handleChange} placeholder="Image URL (optional)" />
          <input className={inputClass} name="plantId" type="number" min="1" step="1" value={form.plantId} onChange={handleChange} placeholder="Linked plant id (optional)" />
          <textarea className={`${inputClass} md:col-span-2`} name="description" value={form.description} onChange={handleChange} placeholder="Short description" rows={2} />
          <button type="submit" disabled={saving} className="md:col-span-2 btn-primary disabled:opacity-50">
            {saving ? 'Adding...' : 'Add product'}
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : products.length === 0 ? (
          <p className="text-foreground/60">No products yet.</p>
        ) : (
          <div className="space-y-3">
            {products.map((p) => (
              <div key={p.id} className={`bg-card rounded-2xl border border-border p-4 flex flex-wrap items-center gap-4 ${p.active ? '' : 'opacity-50'}`}>
                <div className="flex-1 min-w-[10rem]">
                  <p className="font-bold">{p.name}</p>
                  <p className="text-xs text-foreground/60">
                    {SHOP_CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category}
                    {p.plantId ? ` · plant #${p.plantId}` : ''}
                    {p.active ? '' : ' · hidden'}
                  </p>
                </div>
                <button onClick={() => handlePrice(p)} className="text-sm font-semibold hover:text-primary">₹{p.price}</button>
                <button onClick={() => handleStock(p)} className="text-sm hover:text-primary">Stock: {p.stock}</button>
                <button
                  onClick={() => change(p, { active: !p.active }, p.active ? 'Product hidden.' : 'Product visible again.')}
                  className="text-sm text-foreground/60 hover:text-primary"
                >
                  {p.active ? 'Hide' : 'Show'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StaffShop;
