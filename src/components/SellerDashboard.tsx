/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';
import {
  TrendingUp, Package, ShoppingBag, Plus, Save, Edit2, Archive, Loader, AlertCircle, Check, X, ArrowLeftRight, Clock, Truck, ShieldAlert
} from 'lucide-react';
import { Product, Order, OrderStatus } from '../types.js';

interface SellerDashboardProps {
  token: string;
}

export default function SellerDashboard({ token }: SellerDashboardProps) {
  const [analytics, setAnalytics] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form states for creating/editing product
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formFields, setFormFields] = useState({
    name: '',
    description: '',
    category: 'إلكترونيات',
    price: '',
    discount: '0',
    sku: '',
    stock: '',
    imagesStr: ''
  });

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  useEffect(() => {
    fetchSellerData();
  }, [token]);

  const fetchSellerData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [analRes, prodRes, ordRes] = await Promise.all([
        fetch('/api/analytics', { headers }),
        fetch('/api/products?includeArchived=true', { headers }), // Fetching our store products
        fetch('/api/orders', { headers })
      ]);

      if (!analRes.ok || !prodRes.ok || !ordRes.ok) {
        throw new Error('حدث خطأ أثناء تحميل بيانات لوحة التاجر');
      }

      const analData = await analRes.json();
      const prodData = await prodRes.json();
      const ordData = await ordRes.json();

      // Filter products only belonging to this sellers storeId
      const storeId = analData.inventoryShares ? analData.inventoryShares[0]?.storeId : ''; // or safe check
      setAnalytics(analData);

      // Backend returns list of products; we can filter them by our storeId
      // Or display the ones associated to our seller
      setProducts(prodData.products);
      setOrders(ordData.orders);
    } catch (err: any) {
      setError(err.message || 'فشل تحميل بيانات المتاجر');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddForm = () => {
    setEditingProduct(null);
    setFormFields({
      name: '',
      description: '',
      category: 'إلكترونيات',
      price: '',
      discount: '0',
      sku: 'SKU-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      stock: '',
      imagesStr: ''
    });
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (prod: Product) => {
    setEditingProduct(prod);
    setFormFields({
      name: prod.name,
      description: prod.description,
      category: prod.category,
      price: String(prod.price),
      discount: String(prod.discount),
      sku: prod.sku,
      stock: String(prod.stock),
      imagesStr: prod.images.join(', ')
    });
    setIsFormOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const { name, description, category, price, discount, sku, stock, imagesStr } = formFields;

    if (!name || !price || !sku || !stock) {
      alert('يرجى تعبئة الحقول الأساسية: الاسم، السعر، SKU، والمخزون');
      return;
    }

    const payload = {
      name,
      description,
      category,
      price: Number(price),
      discount: Number(discount),
      sku,
      stock: Number(stock),
      images: imagesStr ? imagesStr.split(',').map(s => s.trim()) : []
    };

    try {
      const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'فشلت عملية الحفظ للسلعة');
      }

      setIsFormOpen(false);
      fetchSellerData(); // reload
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleArchiveProduct = async (productId: string) => {
    if (!confirm('هل أنت متأكد من رغبتك في أرشفة/إخفاء هذا المنتج من متجرك الإلكتروني؟')) return;
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'DELETE',
        headers
      });

      if (!res.ok) throw new Error('فشلت أرشفة السلعة');
      fetchSellerData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    let trackingDescription = '';
    if (nextStatus === 'processing') {
      trackingDescription = 'تم تأكيد استلام الدفع ويتم الآن تعبئة وتغليف الشحنة بعناية بمخازن المورد.';
    } else if (nextStatus === 'shipped') {
      const carrierNum = 'ARAMEX' + (Math.floor(Math.random() * 80000) + 10000);
      trackingDescription = `خرجت الشحنة من مستودعات التوزيع مع شريكنا أرامكس (Aramex). رقم النقل: ${carrierNum}. التوصيل المتوقع خلال 48 ساعة.`;
    } else if (nextStatus === 'delivered') {
      trackingDescription = 'تم تسليم الشحنة وتوقيع إيصال الاستلام بنجاح للعناوين المسجلة.';
    } else if (nextStatus === 'cancelled') {
      trackingDescription = 'تم إلغاء الشحنة لاستحالة تلبية المخزون، وتم إرجاع القوة الشرائية المحددة لرصيد المشتري.';
    }

    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ status: nextStatus, description: trackingDescription })
      });

      if (!res.ok) throw new Error('فشل تحديث حالة الطلبية');
      fetchSellerData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div id="seller-loader" className="flex flex-col items-center justify-center p-12 space-y-3">
        <Loader className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-sm font-medium text-slate-500">جاري تحميل واجهة التاجر ومزامنة الإحصاءات...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div id="seller-error-card" className="p-6 bg-rose-50 border border-rose-100 rounded-2xl flex items-center space-x-3 space-x-reverse text-rose-800">
        <AlertCircle className="w-6 h-6 text-rose-600 shrink-0" />
        <div>
          <h4 className="font-bold text-sm">خطأ في مزامنة بيانات البائع</h4>
          <p className="text-xs">{error}</p>
        </div>
      </div>
    );
  }

  const { summary, dailyStats, inventoryShares } = analytics || {
    summary: { totalSales: 0, activeProducts: 0, pendingOrders: 0, balance: 0 },
    dailyStats: [],
    inventoryShares: []
  };

  // Color cycles for chart blocks
  const COLORS = ['#0284c7', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];

  return (
    <div id="seller-dashboard-wrapper" className="space-y-6">
      
      {/* 1. Header with Earnings Balance banner */}
      <div className="bg-linear-to-r from-blue-700 via-sky-600 to-blue-500 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">مرحباً بك مجدداً في لوحة المورّد! 🏪</h2>
          <p className="text-xs text-sky-100 mt-1">هنا يمكنك إدارة عمليات البيع المباشرة، فحص سجل تحكم المستودع، وحصر الأرباح المالية أولاً بأول.</p>
        </div>
        
        <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-xl text-right shrink-0">
          <span className="text-[10px] text-sky-200 block font-semibold">رصيد الأرباح القابل للسحب</span>
          <span className="text-2xl font-bold font-mono block">${summary.balance}</span>
          <button onClick={() => alert('تم إرسال طلب تحويل رصيدك البالغ $' + summary.balance + ' لحسابك البنكي الافتراضي Aramex-Bank بنجاح! سيتم معالجته خلال 24 ساعة.')} className="mt-2 text-[10px] bg-white text-blue-700 hover:bg-slate-100 font-bold px-3 py-1 rounded-lg cursor-pointer transition-colors">
            💸 طلب تسوية مالي
          </button>
        </div>
      </div>

      {/* 2. Top level small KPI statistics cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4 space-x-reverse">
          <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-400 block font-semibold">حجم المبيعات السحابية</span>
            <span className="text-lg font-bold font-mono text-slate-800">${summary.totalSales}</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4 space-x-reverse">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-400 block font-semibold">السلع النشطة بالمخزن</span>
            <span className="text-lg font-bold font-mono text-slate-800">{summary.activeProducts} منتجات</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center space-x-4 space-x-reverse">
          <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-400 block font-semibold">الطلبيات قيد الانتظار</span>
            <span className="text-lg font-bold font-mono text-amber-700">{summary.pendingOrders} طلبيات جديدة</span>
          </div>
        </div>
      </div>

      {/* 3. Graphical Charts Section (Recharts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Sales trend diagram */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-slate-800">مؤشرات الإيرادات والمبيعات</h3>
            <p className="text-[10px] text-slate-400">تحركات المبيعات اليومية لمنتجاتك لآخر أسبوع.</p>
          </div>
          
          <div className="h-64 font-mono text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyStats}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip formatter={(value) => [`$${value}`, 'المبيعات']} />
                <Legend />
                <Line type="monotone" dataKey="sales" name="قيمة المبيعات ($)" stroke="#0284c7" strokeWidth={3} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category distribution stock bar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-slate-800">توزيع المخزون حسب الفئات</h3>
            <p className="text-[10px] text-slate-400">حجم المنتجات المتوفرة للبيع مقسمة حسب التصنيف لزيادة الكفاءة.</p>
          </div>

          <div className="h-64 font-mono text-xs">
            {inventoryShares && inventoryShares.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inventoryShares}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip formatter={(value) => [value, 'قطع المخزون المتاحة']} />
                  <Bar dataKey="value" name="عدد القطع" radius={[6, 6, 0, 0]}>
                    {inventoryShares.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">قم بإضافة بضائع أولية لتفعيل رؤية المخطط البياني للمستودع!</div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Products Inventory & Orders List */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Products List Segment (takes 2 cols) */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-800">أدوات إدارة المخزن والسلع</h3>
              <p className="text-[10px] text-slate-400">أضف منتجات جديدة أو عدّل السعر ونسب الخصومات الحالية.</p>
            </div>
            
            <button
              onClick={handleOpenAddForm}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-xl flex items-center space-x-1.5 space-x-reverse cursor-pointer font-semibold transition-all duration-150"
            >
              <Plus className="w-4 h-4" />
              <span>إدراج منتج جديد</span>
            </button>
          </div>

          {/* Table */}
          <div className="overflow-x-auto text-xs text-right">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold">
                  <th className="p-3">المنتج</th>
                  <th className="p-3">التصنيف</th>
                  <th className="p-3">السعر بعد الخصم</th>
                  <th className="p-3 font-mono">SKU</th>
                  <th className="p-3">المستودع</th>
                  <th className="p-3 text-left">قوائم الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-450">لا تملك أي بضائع نشطة حالياً بقاعدة البيانات. ابدأ بإدراج قطعتك الأولى الآن!</td>
                  </tr>
                ) : (
                  products.map(p => (
                    <tr key={p.id} className={`hover:bg-slate-50/50 transition-colors ${p.isArchived ? 'opacity-40 bg-slate-100/30' : ''}`}>
                      <td className="p-3">
                        <div className="flex items-center space-x-3 space-x-reverse">
                          <img src={p.images[0]} alt={p.name} referrerPolicy="no-referrer" className="w-10 h-10 rounded-lg object-cover border border-slate-100" />
                          <div>
                            <span className="font-bold text-slate-700 block max-w-[200px] truncate">{p.name}</span>
                            {p.isArchived ? (
                              <span className="text-[9px] bg-slate-200 text-slate-700 rounded-sm px-1 py-0.5">مؤرشف / مخفي</span>
                            ) : p.discount > 0 ? (
                              <span className="text-[10px] text-rose-500 font-semibold font-mono">خصم {p.discount}%</span>
                            ) : (
                              <span className="text-[9px] text-slate-400 font-mono">سعر ثابت</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-semibold text-slate-600">{p.category}</td>
                      <td className="p-3">
                        <span className="font-bold text-slate-800 font-mono">${(p.price * (1 - p.discount/100)).toFixed(2)}</span>
                        {p.discount > 0 && <span className="text-[10px] text-slate-400 line-through font-mono block">${p.price}</span>}
                      </td>
                      <td className="p-3 font-mono text-slate-400">{p.sku}</td>
                      <td className="p-3">
                        <span className={`font-mono font-bold ${p.stock < 5 ? 'text-rose-500 animate-pulse' : 'text-slate-600'}`}>{p.stock} قطعة</span>
                        {p.stock < 5 && <span className="text-[9px] text-rose-500 block font-semibold">مخزون منخفض جداً!</span>}
                      </td>
                      <td className="p-3 text-left space-x-2 space-x-reverse shrink-0">
                        <button
                          onClick={() => handleOpenEditForm(p)}
                          className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg cursor-pointer transition-colors"
                          title="تعديل"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {!p.isArchived && (
                          <button
                            onClick={() => handleArchiveProduct(p.id)}
                            className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer transition-colors"
                            title="أرشفة السلعة"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Incoming Orders Segment */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-800">الطلبيات الواردة للمتجر</h3>
            <p className="text-[10px] text-slate-400">تتبع الطلبات الصادرة وإحصائيات الشحن والتحضير للزبائن.</p>
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto max-h-[480px] flex-1">
            {orders.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">لا توجد أي طلبيات واردة في حساب متجرك حالياً.</div>
            ) : (
              orders.map(order => (
                <div key={order.id} className="p-4 space-y-3 hover:bg-slate-50/50 transition-all">
                  <div className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-bold font-mono text-slate-700 block">طلب #{order.id}</span>
                      <span className="text-[9px] font-mono text-slate-400 block">{new Date(order.createdAt).toLocaleDateString('ar-EG')}</span>
                    </div>
                    
                    {/* Badge */}
                    {order.status === 'pending' && <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center"><Clock className="w-3 h-3 ml-1 ml-reverse" /> جاري المراجعة</span>}
                    {order.status === 'processing' && <span className="bg-blue-100 text-blue-800 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center"><Loader className="w-3 h-3 ml-1 ml-reverse animate-spin" /> قيد التغليف</span>}
                    {order.status === 'shipped' && <span className="bg-purple-100 text-purple-800 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center"><Truck className="w-3 h-3 ml-1 ml-reverse" /> خرج للشحن</span>}
                    {order.status === 'delivered' && <span className="bg-green-100 text-green-800 text-[10px] px-2 py-0.5 rounded-full font-bold">✓ وصل ومسدد</span>}
                    {order.status === 'cancelled' && <span className="bg-rose-100 text-rose-800 text-[10px] px-2 py-0.5 rounded-full font-bold">ملغي وراد</span>}
                  </div>

                  {/* Order items mini preview */}
                  <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px]">
                    {order.items.map((itm, idx) => (
                      <div key={idx} className="flex justify-between text-slate-600">
                        <span className="font-medium truncate max-w-[150px]">{itm.productName}</span>
                        <span className="font-mono text-slate-500">مباع: {itm.quantity}x • ${itm.price}</span>
                      </div>
                    ))}
                    <div className="border-t border-slate-200/60 pt-1.5 mt-1.5 flex justify-between font-bold text-slate-800">
                      <span>إجمالي المدفوع:</span>
                      <span className="font-mono text-blue-600">${order.finalTotal}</span>
                    </div>
                  </div>

                  {/* Customer shipping address block */}
                  <div className="text-[10px] text-slate-500 leading-snug space-y-0.5 bg-blue-50/20 p-2 rounded-lg border border-blue-50/50">
                    <p className="font-bold text-slate-700">🚚 عنوان الزبون: {order.shippingAddress.fullName} ({order.shippingAddress.phone})</p>
                    <p className="mr-3 mr-reverse">{order.shippingAddress.city}، {order.shippingAddress.addressLine}</p>
                  </div>

                  {/* Interactive Status Transition buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {order.status === 'pending' && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, OrderStatus.PROCESSING)}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors"
                      >
                        بدء التغليف والتوضيب
                      </button>
                    )}
                    {order.status === 'processing' && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, OrderStatus.SHIPPED)}
                        className="bg-purple-600 hover:bg-purple-700 text-white text-[10px] px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors"
                      >
                        تسليم لشركة الشحن (أرامكس)
                      </button>
                    )}
                    {order.status === 'shipped' && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, OrderStatus.DELIVERED)}
                        className="bg-green-600 hover:bg-green-700 text-white text-[10px] px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors"
                      >
                        تأكيد تسليم الطرد
                      </button>
                    )}
                    {order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, OrderStatus.CANCELLED)}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors"
                      >
                        إلغاء الطلب
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 5. Add / Edit Product Modal sheet */}
      {isFormOpen && (
        <div id="product-modal-backdrop" className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <dialog
            open
            className="bg-white rounded-3xl border border-slate-100 w-full max-w-lg p-6 shadow-2xl flex flex-col space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800 text-sm">
                {editingProduct ? `تعديل السلعة: ${editingProduct.name}` : 'إدراج منتج جديد في المتجر'}
              </h3>
              <button
                onClick={() => setIsFormOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs text-right">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">اسم المنتج بالملخص *</label>
                <input
                  type="text"
                  required
                  value={formFields.name}
                  onChange={(e) => setFormFields(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="مثال: سماعات أذن ممتازة عازلة للضوضاء"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium focus:outline-hidden focus:border-blue-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">التصنيف الرئيسي *</label>
                  <select
                    value={formFields.category}
                    onChange={(e) => setFormFields(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium focus:outline-hidden"
                  >
                    <option value="إلكترونيات">إلكترونيات</option>
                    <option value="أزياء">أزياء</option>
                    <option value="منزل">منزل وديكورات</option>
                    <option value="جمال">جمال ومستحضرات</option>
                    <option value="كتب">كتب ومجلات</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block font-mono">طراز SKU *</label>
                  <input
                    type="text"
                    required
                    value={formFields.sku}
                    onChange={(e) => setFormFields(prev => ({ ...prev, sku: e.target.value }))}
                    className="w-full bg-slate-100 border border-slate-200 text-slate-500 font-mono rounded-xl px-3.5 py-2.5 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">السعر الأساسي ($) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formFields.price}
                    onChange={(e) => setFormFields(prev => ({ ...prev, price: e.target.value }))}
                    placeholder="250"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium font-mono focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">نسبة الخصم (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={formFields.discount}
                    onChange={(e) => setFormFields(prev => ({ ...prev, discount: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium font-mono focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">المخزون المتاح *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formFields.stock}
                    onChange={(e) => setFormFields(prev => ({ ...prev, stock: e.target.value }))}
                    placeholder="30"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium font-mono focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">روابط الصور (مفصولة بفاصلة)</label>
                <input
                  type="text"
                  value={formFields.imagesStr}
                  onChange={(e) => setFormFields(prev => ({ ...prev, imagesStr: e.target.value }))}
                  placeholder="https://images.unsplash.com/photo-1548036328..., https://example.com/item2.png"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono text-[10px] focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-400 font-medium">اتركها فارغة لاستخدام صورة افتراضية فاخرة تلقائياً.</span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block font-sans">الوصف التفصيلي للمنتج</label>
                <textarea
                  value={formFields.description}
                  onChange={(e) => setFormFields(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-medium focus:outline-hidden"
                  placeholder="اكتب مواصفات السلعة ومميزاتها بالتفصيل..."
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 space-x-reverse pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-4 py-2 rounded-xl cursor-pointer font-bold transition-colors"
                >
                  إلغاء الحفظ
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 rounded-xl flex items-center space-x-1.5 space-x-reverse cursor-pointer font-bold transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>تثبيت التغييرات</span>
                </button>
              </div>
            </form>
          </dialog>
        </div>
      )}
    </div>
  );
}
