import React, { useEffect, useState } from 'react';
import { Calculator, Car, Clock, Gavel, Plus, RotateCcw, Ruler, ShieldCheck, ShoppingBag, Tag } from 'lucide-react';
import type { CategoryDefinition, WebsiteManifest } from '../../../shared/types.ts';
import { ApiError, apiRequest } from '../../lib/api.ts';

interface Product {
  id: string;
  title: string;
  sku: string;
  category: string;
  priceCents: number;
  stock: number;
  sellerName?: string;
  description: string;
  variants: string[];
  isAuction?: boolean;
  currentBidCents?: number;
  minIncrementCents?: number;
  highestBidder?: string;
  bidCount?: number;
}

interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  items: Array<{ productId: string; title: string; variant: string; quantity: number; unitPriceCents: number }>;
  couponCode?: string;
  discountCents: number;
  totalCents: number;
  status: 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'refunded';
  escrowReleased?: boolean;
  createdAt: string;
}

interface Bid {
  id: string;
  productId: string;
  bidderName: string;
  amountCents: number;
  createdAt: string;
}

export function CommerceAndAuctionSite({
  instance,
  category,
  activeSection,
}: {
  instance: WebsiteManifest;
  category: CategoryDefinition;
  activeSection: string;
}) {
  const isAuction = instance.engineMode === 'auction';
  const isAuto = category.slug === 'automotive-mobility';
  const isFashion = category.slug === 'fashion-beauty';
  const isMarketplace = category.slug === 'marketplace-classifieds';

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const [selectedVariant, setSelectedVariant] = useState<Record<string, string>>({});
  const [cart, setCart] = useState<Array<{ product: Product; variant: string; quantity: number }>>([]);
  const [couponCode, setCouponCode] = useState('');
  const [customerName, setCustomerName] = useState('Alex Mercer');
  const [customerEmail, setCustomerEmail] = useState('alex@example.org');
  const [shippingAddress, setShippingAddress] = useState('742 Evergreen Terrace, Suite 4B, Seattle, WA');

  // Auction state + live countdown tick
  const [bidAmounts, setBidAmounts] = useState<Record<string, string>>({});
  const [bidderName, setBidderName] = useState('Elena Vance');
  const [secondsLeft, setSecondsLeft] = useState(14250);

  // Automotive loan/lease estimator
  const [vehiclePrice, setVehiclePrice] = useState(54900);
  const [downPayment, setDownPayment] = useState(6000);
  const [apr, setApr] = useState(5.4);
  const [termMonths, setTermMonths] = useState(60);

  // Fashion size guide toggle
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  // New listing form
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Featured');
  const [newPriceDollars, setNewPriceDollars] = useState('95');
  const [newStock, setNewStock] = useState('10');
  const [newDesc, setNewDesc] = useState('');

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isAuction) return;
    const t = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [isAuction]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prodRes, ordRes] = await Promise.all([
        apiRequest<{ products: Product[]; recentBids: Bid[] }>(
          `/instances/${instance.slug}/commerce/products?q=${encodeURIComponent(search)}&category=${encodeURIComponent(catFilter)}`
        ),
        apiRequest<Order[]>(`/instances/${instance.slug}/commerce/orders`),
      ]);
      setProducts(prodRes.products);
      setBids(prodRes.recentBids);
      setOrders(ordRes);
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to load catalog.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [instance.slug, search, catFilter]);

  const addToCart = (product: Product) => {
    const variant = selectedVariant[product.id] || product.variants[0] || 'Standard';
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id && c.variant === variant);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id && c.variant === variant
            ? { ...c, quantity: Math.min(product.stock, c.quantity + 1) }
            : c
        );
      }
      return [...prev, { product, variant, quantity: 1 }];
    });
    setNotice({ type: 'ok', text: `Added "${product.title}" (${variant}) to bag.` });
  };

  const updateCartQty = (productId: string, variant: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product.id === productId && c.variant === variant
            ? { ...c, quantity: Math.min(c.product.stock, Math.max(0, c.quantity + delta)) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const subtotalCents = cart.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);
  const discountRate = couponCode.toUpperCase() === 'SAVE15' ? 0.15 : couponCode.toUpperCase() === 'WELCOME10' ? 0.1 : 0;
  const totalCents = Math.round(subtotalCents * (1 - discountRate));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setNotice(null);
    try {
      const order = await apiRequest<Order>(`/instances/${instance.slug}/commerce/checkout`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `chk_${Date.now()}_${cart.length}` },
        body: JSON.stringify({
          customerName,
          customerEmail,
          shippingAddress,
          couponCode: couponCode.trim() || undefined,
          items: cart.map((c) => ({ productId: c.product.id, variant: c.variant, quantity: c.quantity })),
        }),
      });
      setCart([]);
      setCouponCode('');
      setNotice({ type: 'ok', text: `Order ${order.id} confirmed ($${(order.totalCents / 100).toFixed(2)}).` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Checkout failed.' });
    }
  };

  const handlePlaceBid = async (lot: Product, customDollars?: number) => {
    const dollars =
      customDollars ??
      Number(bidAmounts[lot.id] || ((lot.currentBidCents || lot.priceCents) + (lot.minIncrementCents || 5000)) / 100);
    try {
      await apiRequest(`/instances/${instance.slug}/commerce/bids`, {
        method: 'POST',
        body: JSON.stringify({
          productId: lot.id,
          amountCents: Math.round(dollars * 100),
          bidderName,
        }),
      });
      setNotice({ type: 'ok', text: `Bid of $${dollars.toFixed(2)} accepted on "${lot.title}".` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Bid rejected.' });
    }
  };

  const handleAdvanceOrder = async (orderId: string, nextStatus: 'processing' | 'shipped' | 'delivered') => {
    try {
      await apiRequest(`/instances/${instance.slug}/commerce/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Status update failed.' });
    }
  };

  const handleRefund = async (orderId: string) => {
    try {
      await apiRequest(`/instances/${instance.slug}/commerce/orders/${orderId}/refund`, { method: 'POST' });
      setNotice({ type: 'ok', text: `Order ${orderId} refunded and stock restored.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Refund failed.' });
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/instances/${instance.slug}/commerce/products`, {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          category: newCategory,
          priceCents: Math.round(Number(newPriceDollars) * 100),
          stock: Number(newStock),
          description: newDesc,
          variants: ['Standard', 'Limited'],
        }),
      });
      setNewTitle('');
      setNewDesc('');
      setNotice({ type: 'ok', text: 'New listing published to live catalog.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof ApiError ? err.message : 'Failed to create listing.' });
    }
  };

  const categoriesList = ['all', ...Array.from(new Set(products.map((p) => p.category)))];
  const hrs = Math.floor(secondsLeft / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;

  // Auto loan monthly math
  const financed = Math.max(0, vehiclePrice - downPayment);
  const monthlyRate = apr / 100 / 12;
  const monthlyPayment =
    monthlyRate === 0
      ? financed / termMonths
      : (financed * monthlyRate * Math.pow(1 + monthlyRate, termMonths)) / (Math.pow(1 + monthlyRate, termMonths) - 1);

  return (
    <div className="space-y-8">
      {notice && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Domain Feature Bar */}
      {isAuction && (
        <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>Timed Auction Floor Closing In:</span>
            <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
              {String(hrs).padStart(2, '0')}h {String(mins).padStart(2, '0')}m {String(secs).padStart(2, '0')}s
            </span>
          </div>
          <div className="text-slate-300">Minimum increment enforced server-side · Verified provenance</div>
        </div>
      )}

      {isMarketplace && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>Escrow Buyer Protection Active: Funds are held until delivery is confirmed in Order Tracking.</span>
          </div>
          <span className="font-mono text-emerald-800">Multi-Vendor Verified</span>
        </div>
      )}

      {isFashion && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-700">Complimentary tailoring & 30-day archive returns · Promo: <span className="font-mono font-semibold">SAVE15</span></div>
          <button
            type="button"
            onClick={() => setShowSizeGuide((v) => !v)}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>{showSizeGuide ? 'Hide Size & Fit Guide' : 'Open Size & Fit Guide'}</span>
          </button>
        </div>
      )}

      {isFashion && showSizeGuide && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto text-xs">
          <h3 className="font-display text-sm font-bold text-slate-900 mb-3">Atelier Garment Sizing Chart (cm / in)</h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Size</th>
                <th className="py-2 pr-4">Chest</th>
                <th className="py-2 pr-4">Shoulder</th>
                <th className="py-2">Recommended Fit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              <tr><td className="py-2 pr-4 font-bold">S</td><td className="py-2 pr-4">94–98 cm</td><td className="py-2 pr-4">44 cm</td><td className="py-2 font-sans">Tailored / 168–175 cm</td></tr>
              <tr><td className="py-2 pr-4 font-bold">M</td><td className="py-2 pr-4">99–104 cm</td><td className="py-2 pr-4">46 cm</td><td className="py-2 font-sans">Standard / 175–181 cm</td></tr>
              <tr><td className="py-2 pr-4 font-bold">L</td><td className="py-2 pr-4">105–110 cm</td><td className="py-2 pr-4">48 cm</td><td className="py-2 font-sans">Relaxed / 181–187 cm</td></tr>
            </tbody>
          </table>
        </div>
      )}

      {isAuto && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Car className="w-4 h-4 text-blue-700" />
              <span>Interactive EV Financing & Lease Payment Estimator</span>
            </div>
            <div className="font-mono text-lg font-bold text-blue-700 tabular-nums">
              Est. ${Math.round(monthlyPayment).toLocaleString()}/mo
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Vehicle MSRP ($)</label>
              <input type="number" value={vehiclePrice} onChange={(e) => setVehiclePrice(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Down Payment / Trade ($)</label>
              <input type="number" value={downPayment} onChange={(e) => setDownPayment(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">APR (%)</label>
              <input type="number" step="0.1" value={apr} onChange={(e) => setApr(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Term (Months)</label>
              <select value={termMonths} onChange={(e) => setTermMonths(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white font-mono">
                <option value={36}>36 months</option>
                <option value={48}>48 months</option>
                <option value={60}>60 months</option>
                <option value={72}>72 months</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {categoriesList.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                catFilter === c ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {c === 'all' ? 'All Items' : c}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search SKU, model, or keyword..."
          className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg w-64"
        />
      </div>

      {/* Main Split: Catalog/Lots + Cart/Bidding */}
      {(activeSection === 'primary' || activeSection === 'secondary') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {loading ? (
              <div className="col-span-2 h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ) : (
              products.map((p) => {
                const activeVar = selectedVariant[p.id] || p.variants[0] || 'Standard';
                const minNext = ((p.currentBidCents || p.priceCents) + (p.minIncrementCents || 5000)) / 100;
                return (
                  <article key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="text-xs text-slate-500 flex items-center justify-between gap-2">
                        <span className="truncate">{p.category}</span>
                        <span className="font-mono tabular-nums shrink-0">{p.sku}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900">{p.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{p.description}</p>
                      {p.sellerName && isMarketplace && (
                        <p className="text-xs text-emerald-800 font-medium">Verified Seller: {p.sellerName}</p>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="flex items-baseline justify-between">
                        <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          ${((isAuction && p.currentBidCents ? p.currentBidCents : p.priceCents) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-xs font-mono text-slate-600 tabular-nums">
                          {isAuction ? `${p.bidCount || 0} bids · ${p.highestBidder}` : `${p.stock} available`}
                        </span>
                      </div>

                      {!isAuction && p.variants.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {p.variants.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setSelectedVariant((prev) => ({ ...prev, [p.id]: v }))}
                              className={`px-2 py-1 text-xs rounded border cursor-pointer ${
                                activeVar === v ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      )}

                      {isAuto && (
                        <button
                          type="button"
                          onClick={() => setVehiclePrice(Math.round(p.priceCents / 100))}
                          className="w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Calculator className="w-3.5 h-3.5" />
                          <span>Load into Monthly Payment Estimator</span>
                        </button>
                      )}

                      {isAuction ? (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="number"
                              step="25"
                              min={minNext}
                              value={bidAmounts[p.id] ?? String(minNext)}
                              onChange={(e) => setBidAmounts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                              className="w-28 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => handlePlaceBid(p)}
                              style={{ backgroundColor: instance.branding.primaryColor }}
                              className="flex-1 py-1.5 px-3 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Gavel className="w-3.5 h-3.5" />
                              <span>Place Bid</span>
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handlePlaceBid(p, minNext)}
                              className="flex-1 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-mono rounded cursor-pointer"
                            >
                              Quick +Min (${minNext.toLocaleString()})
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePlaceBid(p, minNext + 250)}
                              className="flex-1 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-mono rounded cursor-pointer"
                            >
                              Jump +$250
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={p.stock <= 0}
                          onClick={() => addToCart(p)}
                          style={{ backgroundColor: p.stock > 0 ? instance.branding.primaryColor : undefined }}
                          className="w-full py-2 px-3 bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{p.stock > 0 ? (isAuto ? 'Add to Reservation Bag' : 'Add to Bag') : 'Out of Stock'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Right Panel: Cart Checkout OR Live Bid Ledger */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {isAuction ? (
              <>
                <h3 className="font-display text-base font-bold text-slate-900">Live Bid Ledger</h3>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Active Bidder Name</label>
                  <input
                    type="text"
                    value={bidderName}
                    onChange={(e) => setBidderName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {bids.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No bids recorded yet. Place the opening bid on any lot.</p>
                  ) : (
                    bids.map((b) => (
                      <div key={b.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">{b.bidderName}</div>
                          <div className="text-slate-500 font-mono">{new Date(b.createdAt).toLocaleTimeString()}</div>
                        </div>
                        <div className="font-mono font-bold text-slate-900 tabular-nums">${(b.amountCents / 100).toLocaleString()}</div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-slate-900">Shopping Bag</h3>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">{cart.reduce((s, c) => s + c.quantity, 0)} items</span>
                </div>

                {cart.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    Add items from the catalog to test live inventory decrement, promo codes (SAVE15 / WELCOME10), and idempotent checkout.
                  </p>
                ) : (
                  <form onSubmit={handleCheckout} className="space-y-4">
                    <div className="divide-y divide-slate-100">
                      {cart.map((item) => (
                        <div key={`${item.product.id}-${item.variant}`} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{item.product.title}</div>
                            <div className="text-slate-500">{item.variant}</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, item.variant, -1)}
                              className="w-6 h-6 bg-slate-100 rounded text-slate-700 font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-mono tabular-nums w-4 text-center">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, item.variant, 1)}
                              className="w-6 h-6 bg-slate-100 rounded text-slate-700 font-bold cursor-pointer"
                            >
                              +
                            </button>
                            <span className="font-mono tabular-nums ml-1">
                              ${((item.product.priceCents * item.quantity) / 100).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-slate-500" />
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="Promo: SAVE15 or WELCOME10"
                        className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
                      {discountRate > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Promo Discount ({Math.round(discountRate * 100)}%)</span>
                          <span className="font-mono">-${((subtotalCents - totalCents) / 100).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">${(totalCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full Name" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                      <input type="email" required value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="Email" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} placeholder="Shipping Address" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                    </div>

                    <button
                      type="submit"
                      style={{ backgroundColor: instance.branding.primaryColor }}
                      className="w-full py-2.5 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Complete Checkout
                    </button>
                  </form>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {/* Orders & Fulfillment Section */}
      {(activeSection === 'orders' || orders.length > 0) && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">Orders & Fulfillment Tracking ({orders.length})</h3>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders placed yet. Complete a checkout above to inspect order lifecycle and refunds.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div key={ord.id} className="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="font-mono font-bold text-slate-900">
                      {ord.id} · {ord.status.toUpperCase()} {ord.escrowReleased !== undefined ? `· Escrow ${ord.escrowReleased ? 'Released' : 'Held'}` : ''}
                    </div>
                    <div className="text-slate-600">
                      {ord.customerName} ({ord.customerEmail}) · {ord.items.map((i) => `${i.title} ×${i.quantity}`).join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-slate-900 tabular-nums mr-2">${(ord.totalCents / 100).toFixed(2)}</span>
                    {ord.status === 'confirmed' && (
                      <button type="button" onClick={() => handleAdvanceOrder(ord.id, 'shipped')} className="px-2.5 py-1 bg-slate-900 text-white rounded cursor-pointer">
                        Ship Order
                      </button>
                    )}
                    {ord.status === 'shipped' && (
                      <button type="button" onClick={() => handleAdvanceOrder(ord.id, 'delivered')} className="px-2.5 py-1 bg-emerald-700 text-white rounded cursor-pointer">
                        Mark Delivered
                      </button>
                    )}
                    {ord.status !== 'refunded' && (
                      <button
                        type="button"
                        onClick={() => handleRefund(ord.id)}
                        className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Refund</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Seller / Merchandiser Listing Creator */}
      {activeSection === 'manage' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl">
          <h3 className="font-display text-base font-bold text-slate-900">Add New Catalog Item / Lot</h3>
          <form onSubmit={handleAddProduct} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Product or lot title" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input type="text" required value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Category" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input type="number" required min="1" value={newPriceDollars} onChange={(e) => setNewPriceDollars(e.target.value)} placeholder="Price ($)" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input type="number" required min="1" value={newStock} onChange={(e) => setNewStock(e.target.value)} placeholder="Initial Stock" className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <textarea required rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Specification & description..." className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button
              type="submit"
              style={{ backgroundColor: instance.branding.primaryColor }}
              className="px-4 py-2 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Publish Listing</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
