/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Package, Smartphone, Calendar, CreditCard, ChevronDown, ChevronUp, Star, MessageSquarePlus, RefreshCw, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';
import { Order, OrderStatus } from '../types.js';

interface CustomerDashboardProps {
  token: string;
  onRefreshProducts?: () => void;
}

export default function CustomerDashboard({ token, onRefreshProducts }: CustomerDashboardProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState({ ordersCount: 0, totalSpent: 0 });
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  // Review states
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewFields, setReviewFields] = useState({
    productId: '',
    productName: '',
    rating: 5,
    comment: ''
  });

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  useEffect(() => {
    fetchCustomerData();
  }, [token]);

  const fetchCustomerData = async () => {
    setLoading(true);
    try {
      const [ordRes, analRes] = await Promise.all([
        fetch('/api/orders', { headers }),
        fetch('/api/analytics', { headers })
      ]);

      if (ordRes.ok && analRes.ok) {
        const ordData = await ordRes.json();
        const analData = await analRes.json();
        setOrders(ordData.orders.sort((a: Order, b: Order) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        setStats(analData.summary || { ordersCount: 0, totalSpent: 0 });
      }
    } catch (err) {
      console.error('Error fetching customer dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenReview = (productId: string, productName: string) => {
    setReviewFields({
      productId,
      productName,
      rating: 5,
      comment: ''
    });
    setIsReviewOpen(true);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const { productId, rating, comment } = reviewFields;

    if (!comment.trim()) {
      alert('يرجى كتابة تعليق قبل تقديم المراجعة');
      return;
    }

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId, rating, comment })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'عذراً، لم نتمكن من نشر تقييمك');
      }

      alert('شكرًا لك! تم نشر تقييمك بنجاح وسيكون متاحًا في صفحة تفاصيل المنتج.');
      setIsReviewOpen(false);
      if (onRefreshProducts) onRefreshProducts();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const toggleExpandOrder = (id: string) => {
    if (expandedOrder === id) {
      setExpandedOrder(null);
    } else {
      setExpandedOrder(id);
    }
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return <span className="bg-amber-100 text-amber-800 text-xs px-2.5 py-1 rounded-full font-bold">بانتظار موافقة البائع</span>;
      case 'processing':
        return <span className="bg-blue-100 text-blue-800 text-xs px-2.5 py-1 rounded-full font-bold">جاري تجهيز السلعة</span>;
      case 'shipped':
        return <span className="bg-purple-100 text-purple-800 text-xs px-2.5 py-1 rounded-full font-bold">مع شركة الشحن (أرامكس)</span>;
      case 'delivered':
        return <span className="bg-green-100 text-green-800 text-xs px-2.5 py-1 rounded-full font-bold">تم الاستلام والمصادقة</span>;
      case 'cancelled':
        return <span className="bg-rose-100 text-rose-800 text-xs px-2.5 py-1 rounded-full font-bold">ملغي ومسترد</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 text-xs px-2.5 py-1 rounded-full font-bold">{status}</span>;
    }
  };

  if (loading) {
    return (
      <div id="customer-loader" className="flex flex-col items-center justify-center p-12 space-y-3">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-semibold text-slate-500">جاري قراءة سجل مشترياتك وتحديد خطوات الشحنات مباشرة...</p>
      </div>
    );
  }

  return (
    <div id="customer-dashboard-root" className="space-y-6">
      {/* 1. Welcoming credentials bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-xs flex items-center justify-between border border-slate-800">
          <div>
            <span className="text-slate-400 text-xs font-medium block">إجمالي مشترياتك بالمنصة</span>
            <span className="text-2xl font-bold font-mono text-blue-400 block mt-1">${stats.totalSpent}</span>
            <span className="text-[10px] text-emerald-400 mt-2 font-medium flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 ml-1 ml-reverse" />
              ضمان مالي آمن 100% مع بوابات السداد
            </span>
          </div>
          <div className="w-12 h-12 bg-white/5 border border-white/15 rounded-2xl flex items-center justify-center text-blue-300">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-xs flex items-center justify-between border border-slate-100">
          <div>
            <span className="text-slate-400 text-xs font-medium block">عدد العمليات المسجلة</span>
            <span className="text-2xl font-bold font-mono text-slate-800 block mt-1">{stats.ordersCount} طلبات</span>
            <span className="text-[10px] text-slate-400 mt-2 block font-medium">سجل نظيف ومعاملات مكتملة دون عراقيل.</span>
          </div>
          <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
            <Package className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 2. Order History lists */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h3 className="font-bold text-sm text-slate-800">سجل مشترياتك وخطوات تعقّب الشحنات</h3>
            <p className="text-[10px] text-slate-400">انقر على تفاصيل أي طلب لمراجعة مراحل تقدمه الأمنية وتفاصيل الفاتورة.</p>
          </div>
          <button
            onClick={fetchCustomerData}
            className="w-8 h-8 rounded-full border border-slate-200 text-slate-500 hover:text-blue-600 flex items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors"
            title="تحديث البيانات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {orders.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              <p className="font-medium">لم تقم بشراء أي منتجات حتى الآن!</p>
              <p className="text-[10px] text-slate-400 mt-1">تصفح السلع بالمنصة، وأضف ما يعجبك لسلة التسوق واطلب سدادها فوراً.</p>
            </div>
          ) : (
            orders.map(order => {
              const isExpanded = expandedOrder === order.id;

              return (
                <div key={order.id} className="p-4 space-y-3">
                  {/* Top Header Card snippet */}
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center space-x-4 space-x-reverse">
                      <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold font-mono">
                        #{order.id.replace('ord_', '')}
                      </div>
                      <div>
                        <span className="font-bold text-slate-700 block">طلب بقيمة <span className="text-blue-600 font-mono">${order.finalTotal}</span></span>
                        <span className="text-[10px] text-slate-400 font-medium block mt-0.5">تباع بواسطة: {order.storeName} • {new Date(order.createdAt).toLocaleDateString('ar-EG')}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 space-x-reverse w-full md:w-auto justify-between md:justify-end">
                      {getStatusBadge(order.status)}
                      <button
                        onClick={() => toggleExpandOrder(order.id)}
                        className="text-slate-500 hover:text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-xl px-3 py-1.5 font-bold cursor-pointer transition-colors flex items-center space-x-1 space-x-reverse"
                      >
                        <span>{isExpanded ? 'إخفاء التفاصيل' : 'عرض خطوات التتبع'}</span>
                        {isExpanded ? <ChevronUp className="w-4 h-4 font-bold" /> : <ChevronDown className="w-4 h-4 font-bold" />}
                      </button>
                    </div>
                  </div>

                  {/* Expand-Collapse Area with Tracking Stepper timeline */}
                  {isExpanded && (
                    <div id={`order-track-block-${order.id}`} className="mt-3 bg-slate-50/50 rounded-2xl border border-slate-100 p-4 space-y-4 animate-in slide-in-from-top-2 duration-150">
                      {/* Products inside this order */}
                      <div className="space-y-3 border-b border-slate-200/60 pb-3">
                        <h4 className="font-bold text-[11px] text-slate-700">السلع والأصناف بالفاتورة:</h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="bg-white p-3 rounded-xl border border-slate-100 flex items-center justify-between">
                              <div className="flex items-center space-x-3 space-x-reverse">
                                <img
                                  src={item.productImage}
                                  alt={item.productName}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-100"
                                />
                                <div>
                                  <span className="font-bold text-slate-700 block truncate max-w-[150px]">{item.productName}</span>
                                  <span className="text-[9px] text-slate-400 font-mono block mt-0.5">كود SKU: {item.sku} • كمية {item.quantity} قطع</span>
                                </div>
                              </div>

                              <div className="text-left shrink-0">
                                <span className="font-bold text-slate-800 font-mono block">${item.price}</span>
                                {/* User review shortcut for delivered purchase */}
                                {order.status === 'delivered' && (
                                  <button
                                    onClick={() => handleOpenReview(item.productId, item.productName)}
                                    className="mt-1 text-[10px] text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors flex items-center space-x-1 space-x-reverse"
                                  >
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                    <span>تقييم السلعة</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Timeline status update details */}
                      <div className="space-y-3">
                        <h4 className="font-bold text-[11px] text-slate-700">تحديثات خط الشحنة الزمني:</h4>
                        
                        <div className="relative border-r-2 border-blue-100 pr-5 mr-3 py-1 space-y-4">
                          {order.trackingUpdates.map((update, upIdx) => (
                            <div key={upIdx} className="relative text-xs">
                              {/* Glowing milestone dot */}
                              <span className={`absolute right-[-27px] top-0.5 w-4 h-4 rounded-full border-2 bg-white flex items-center justify-center ${
                                upIdx === order.trackingUpdates.length - 1
                                  ? 'border-blue-600 bg-blue-50 text-blue-600 scale-110'
                                  : 'border-slate-300 text-slate-400'
                              }`}>
                                {upIdx === order.trackingUpdates.length - 1 ? (
                                  <span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-ping"></span>
                                ) : (
                                  <span className="w-1.5 h-1.5 bg-slate-300 rounded-full"></span>
                                )}
                              </span>

                              <div>
                                <span className="text-[9px] text-slate-400 font-mono block mb-0.5">
                                  {new Date(update.timestamp).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <p className={`font-semibold ${upIdx === order.trackingUpdates.length - 1 ? 'text-blue-700' : 'text-slate-600'}`}>
                                  {update.description}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Price accounting overview */}
                      <div className="pt-2 border-t border-slate-200 bg-white/40 p-3 rounded-xl flex items-center justify-between text-[11px] text-slate-500 font-medium">
                        <p>🧾 الحساب الأساسي: <span className="font-bold text-slate-700 font-mono">${order.total}</span></p>
                        {order.discountAmount > 0 && <p className="text-rose-500">🏷️ خصم الكوبون: <span className="font-bold font-mono">-${order.discountAmount} ({order.couponCode})</span></p>}
                        <p className="text-blue-600 font-bold">💳 نهاية المدفوع كليا: <span className="font-mono text-xs">${order.finalTotal}</span></p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Product feedback modal dialogue sheet */}
      {isReviewOpen && (
        <div id="review-modal-backing" className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <dialog
            open
            className="bg-white rounded-3xl border border-slate-100 max-w-md w-full p-5 shadow-2xl flex flex-col space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-slate-800 text-sm">تقييم منتج تم شراؤه وشحنه</h3>
              <button
                onClick={() => setIsReviewOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4 text-xs text-right">
              <div>
                <span className="text-slate-400 block font-semibold">أنت بصدد تقييم:</span>
                <p className="font-bold text-slate-800 text-xs mt-1 bg-slate-50 p-2 rounded-lg border border-slate-100">{reviewFields.productName}</p>
              </div>

              {/* Stars input */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block text-xs">منح التقييم بالنجوم *</label>
                <div className="flex space-x-2 space-x-reverse justify-center py-1 bg-amber-50/50 rounded-xl border border-amber-50">
                  {[1, 2, 3, 4, 5].map((num) => {
                    const isSelected = num <= reviewFields.rating;
                    return (
                      <button
                        type="button"
                        key={num}
                        onClick={() => setReviewFields(prev => ({ ...prev, rating: num }))}
                        className="p-1 hover:scale-115 transition-transform cursor-pointer focus:outline-hidden"
                      >
                        <Star className={`w-7 h-7 ${isSelected ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Comment text context */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block text-xs">تعليق المراجعة ورأيك *</label>
                <textarea
                  required
                  rows={4}
                  value={reviewFields.comment}
                  onChange={(e) => setReviewFields(prev => ({ ...prev, comment: e.target.value }))}
                  placeholder="كيف كانت جودة المنتج؟ هل تنصح زبائن أخرين بشرائه؟"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-medium focus:outline-hidden focus:border-blue-400"
                />
              </div>

              {/* Submit panel */}
              <div className="flex justify-end space-x-2 space-x-reverse pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsReviewOpen(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  إلغاء الأمر
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer shadow-xs flex items-center space-x-1.5 space-x-reverse"
                >
                  <Star className="w-3.5 h-3.5 fill-white text-white" />
                  <span>تأكيد ونشر التقييم الموثّق</span>
                </button>
              </div>
            </form>
          </dialog>
        </div>
      )}
    </div>
  );
}
