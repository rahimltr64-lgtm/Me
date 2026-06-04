/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect } from 'react';
import {
  ShoppingBag, ShoppingCart, User, Users, Store, Shield, LogIn, LogOut,
  Sparkles, CreditCard, Ticket, Check, MapPin, AlertCircle, RefreshCw, Layers
} from 'lucide-react';

import ProductSection from './components/ProductSection.js';
import AdminDashboard from './components/AdminDashboard.js';
import SellerDashboard from './components/SellerDashboard.js';
import CustomerDashboard from './components/CustomerDashboard.js';
import Chatbot from './components/Chatbot.js';
import { UserRole, CartItem, Product, Coupon } from './types.js';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('souq_token'));
  const [user, setUser] = useState<any>(null);
  
  // App views: 'products' | 'cart' | 'admin-dashboard' | 'seller-dashboard' | 'customer-dashboard'
  const [activeView, setActiveView] = useState<'products' | 'cart' | 'admin-dashboard' | 'seller-dashboard' | 'customer-dashboard'>('products');
  
  // Local Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [productsCache, setProductsCache] = useState<Product[]>([]);
  const [productsVersion, setProductsVersion] = useState(0); // value to trigger catalog syncs

  // Auth Forms states
  const [authError, setAuthError] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    role: UserRole.CUSTOMER,
    storeName: '',
    storeDescription: ''
  });

  // Coupons
  const [couponCode, setCouponCode] = useState('');
  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Shipping details Form
  const [shippingForm, setShippingForm] = useState({
    fullName: 'خالد العتيبي',
    phone: '0501234567',
    city: 'الرياض',
    addressLine: 'حي الياسمين، شارع العليا العام'
  });

  // Load auth state and cache catalog products
  useEffect(() => {
    if (token) {
      localStorage.setItem('souq_token', token);
      fetchUserProfile();
    } else {
      localStorage.removeItem('souq_token');
      setUser(null);
    }
    fetchProductsCache();
  }, [token]);

  // Read local storage for Cart
  useEffect(() => {
    const savedCart = localStorage.getItem('souq_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        setCart([]);
      }
    }
  }, []);

  // Save Cart state
  useEffect(() => {
    localStorage.setItem('souq_cart', JSON.stringify(cart));
  }, [cart]);

  const fetchUserProfile = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        // Token might be stale or expired
        handleLogout();
      }
    } catch (e) {
      console.error('Error fetching auth metadata', e);
    }
  };

  const fetchProductsCache = async () => {
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = await res.json();
        setProductsCache(data.products || []);
      }
    } catch (e) {
      console.error('Failed caching listings', e);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('souq_token');
    setActiveView('products');
  };

  // Immediate Quick Login helper for testing multiple roles
  const handleSimulatedLogin = async (email: string, pass: string) => {
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل سحب تفاصيل تسجيل الدخول');
      }

      setToken(data.token);
      setUser(data.user);
      
      // Auto redirect to correct dashboard view
      if (data.user.role === UserRole.ADMIN) {
        setActiveView('admin-dashboard');
      } else if (data.user.role === UserRole.SELLER) {
        setActiveView('seller-dashboard');
      } else {
        setActiveView('products');
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleCustomSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    
    try {
      const url = isRegistering ? '/api/auth/register' : '/api/auth/login';
      const payload = isRegistering
        ? authForm
        : { email: authForm.email, password: authForm.password };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشلت عملية المصادقة');
      }

      setToken(data.token);
      setUser(data.user);

      // Reset forms
      setAuthForm({
        name: '',
        email: '',
        password: '',
        role: UserRole.CUSTOMER,
        storeName: '',
        storeDescription: ''
      });

      if (data.user.role === UserRole.ADMIN) {
         setActiveView('admin-dashboard');
      } else if (data.user.role === UserRole.SELLER) {
         setActiveView('seller-dashboard');
      } else {
         setActiveView('products');
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  // Add Item to Local Cart
  const handleAddToLocalCart = (productId: string) => {
    setCart(prev => {
      const existing = prev.find(item => item.productId === productId);
      if (existing) {
        return prev.map(item => item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { productId, quantity: 1 }];
    });
    alert('تمت إضافة المنتج بنجاح لسلة المشتريات! 🛒 يمكنك الضغط على "سلة الشراء" المتاحة أعلى الشريط لإنهاء الدفع.');
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart(prev => {
      return prev.map(itm => {
        if (itm.productId === productId) {
          const updatedQty = Math.max(1, itm.quantity + delta);
          return { ...itm, quantity: updatedQty };
        }
        return itm;
      });
    });
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart(prev => prev.filter(itm => itm.productId !== productId));
  };

  const handleValidateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    setActiveCoupon(null);
    
    if (!couponCode.trim()) return;

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'كود خصم غير صالح');
      }

      setActiveCoupon(data.coupon);
    } catch (err: any) {
      setCouponError(err.message);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!token) {
      alert('🔒 نظام الدفع محمي بشكل كامل: يرجى تسجيل الدخول أو استخدام التجربة السريعة للعملاء لتسجيل الدفع الفوري.');
      return;
    }

    if (cart.length === 0) {
      alert('السلة فارغة حالياً!');
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          items: cart,
          shippingAddress: shippingForm,
          couponCode: activeCoupon ? activeCoupon.code : undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشلت معالجة الطلب');
      }

      // Success checkout actions
      alert(`🎉 تهانينا! تمت معالجة الدفعة عبر بوابة الدفع المشفرة وتثبيت الطلب رقم [${data.orderId}] بنجاح.\n\nيمكنك الآن تتبع حالة الشحن الحية من خلال لوحة حسابك أو سؤال الشات بوت مباشرة.`);
      
      setCart([]); // Reset Cart
      setActiveCoupon(null);
      setCouponCode('');
      
      // Navigate customer straight to dashboard to track their package live
      setActiveView('customer-dashboard');
      setProductsVersion(v => v + 1); // trigger list reload
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Helper calculation totals of current Cart
  const getCartTotals = () => {
    let subtotal = 0;
    cart.forEach(item => {
      const cached = productsCache.find(p => p.id === item.productId);
      if (cached) {
        const priceAfterDiscount = cached.price * (1 - cached.discount/100);
        subtotal += priceAfterDiscount * item.quantity;
      }
    });

    const discountAmount = activeCoupon ? subtotal * (activeCoupon.discountPercentage / 100) : 0;
    const finalTotal = subtotal - discountAmount;

    return {
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      finalTotal: Number(finalTotal.toFixed(2))
    };
  };

  const cartMetrics = getCartTotals();
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col justify-between">
      
      {/* 1. TOP NAV HEADER */}
      <header className="bg-white border-b border-slate-100 shadow-xs sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          
          {/* Logo Brand */}
          <div className="flex items-center space-x-3 space-x-reverse cursor-pointer" onClick={() => setActiveView('products')}>
            <div className="w-10 h-10 rounded-2xl bg-linear-to-tr from-blue-700 to-sky-500 flex items-center justify-center text-white shadow-md">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-[#0f172a] text-base tracking-tight block">مجمع المتاجر الإلكترونية</span>
              <span className="text-[9px] font-mono text-blue-600 block leading-none">MUTLI-VENDOR SOUQ PLATFORM</span>
            </div>
          </div>

          {/* Navigation view links */}
          <nav className="flex flex-wrap items-center gap-1">
            <button
              onClick={() => setActiveView('products')}
              className={`text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                activeView === 'products' ? 'bg-blue-50 text-blue-700 font-extrabold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              🏛️ تصفح المنتجات
            </button>

            <button
              onClick={() => setActiveView('cart')}
              className={`text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer relative flex items-center space-x-1.5 space-x-reverse ${
                activeView === 'cart' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShoppingCart className="w-4 h-4 text-blue-600" />
              <span>سلة الشراء</span>
              {totalCartCount > 0 && (
                <span className="bg-rose-500 text-white font-mono font-bold text-[9px] w-5 h-5 rounded-full flex items-center justify-center animate-bounce">
                  {totalCartCount}
                </span>
              )}
            </button>

            {user && user.role === UserRole.CUSTOMER && (
              <button
                onClick={() => setActiveView('customer-dashboard')}
                className={`text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                  activeView === 'customer-dashboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                📦 مشترياتي الموثّقة
              </button>
            )}

            {user && user.role === UserRole.SELLER && (
              <button
                onClick={() => setActiveView('seller-dashboard')}
                className={`text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center space-x-1 space-x-reverse ${
                  activeView === 'seller-dashboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-850'
                }`}
              >
                <Store className="w-4 h-4 text-emerald-600" />
                <span>لوحة تحكم المتجر</span>
              </button>
            )}

            {user && user.role === UserRole.ADMIN && (
              <button
                onClick={() => setActiveView('admin-dashboard')}
                className={`text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center space-x-1 space-x-reverse ${
                  activeView === 'admin-dashboard' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:text-slate-850'
                }`}
              >
                <Shield className="w-4 h-4 text-purple-600" />
                <span>الكونسول الإداري للأدمن</span>
              </button>
            )}
          </nav>

          {/* Authentication session block */}
          <div className="flex items-center space-x-2 space-x-reverse">
            {user ? (
              <div className="flex items-center space-x-2 space-x-reverse">
                <div className="text-left shrink-0">
                  <span className="font-bold text-xs text-slate-800 block leading-tight">{user.name}</span>
                  <span className="text-[10px] text-slate-400 font-mono block leading-none">{user.email}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-rose-600 w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => handleSimulatedLogin('customer@souq.com', 'customer123')}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4 py-2 font-bold rounded-xl flex items-center space-x-1 border border-blue-600 transition-colors cursor-pointer shadow-xs"
              >
                <LogIn className="w-4 h-4" />
                <span>تسجيل دخول تجريبي</span>
              </button>
            )}
          </div>

        </div>
      </header>

      {/* 2. RAPID TESTING ROLE SWITCHER TOOLBAR */}
      <div className="bg-amber-50 border-b border-amber-200 py-2.5 px-4 shadow-inner">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center space-x-2 space-x-reverse font-bold">
            <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
            <span>⚡ لوحة التجربة الفورية للأدوار ومبادي ومسارات الشات البوت:</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleSimulatedLogin('customer@souq.com', 'customer123')}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-all cursor-pointer max-w-[200px] flex items-center space-x-1 space-x-reverse ${
                user?.role === UserRole.CUSTOMER
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-white text-amber-800 hover:bg-amber-100/50 border-amber-205'
              }`}
            >
              <span>👤 عميل موثّق (خالد)</span>
            </button>

            <button
              onClick={() => handleSimulatedLogin('seller1@souq.com', 'seller123')}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-all cursor-pointer max-w-[200px] flex items-center space-x-1 space-x-reverse ${
                user?.role === UserRole.SELLER && user?.id === 'usr_seller1'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-white text-amber-800 hover:bg-amber-100/50 border-amber-205'
              }`}
            >
              <span>🏪 بائع نشط تقني (أحمد)</span>
            </button>

            <button
              onClick={() => handleSimulatedLogin('seller2@souq.com', 'seller123')}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-all cursor-pointer max-w-[200px] flex items-center space-x-1 space-x-reverse ${
                user?.role === UserRole.SELLER && user?.id === 'usr_seller2'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-white text-amber-800 hover:bg-amber-100/50 border-amber-205'
              }`}
            >
              <span>👕 بائع أزياء (مريم)</span>
            </button>

            <button
              onClick={() => handleSimulatedLogin('admin@souq.com', 'admin123')}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-all cursor-pointer max-w-[200px] flex items-center space-x-1 space-x-reverse ${
                user?.role === UserRole.ADMIN
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-white text-amber-800 hover:bg-amber-100/50 border-amber-205'
              }`}
            >
              <span>👑 أدمين المنصة (طارق)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. MAIN WORKSPACE */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
        
        {/* TAB 1: PRODUCT CATALOG VIEWS */}
        {activeView === 'products' && (
          <div className="space-y-6">
            <div className="space-y-2 text-right">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">استكشف المنتجات والمتاجر المميزة 🌟</h2>
              <p className="text-xs text-slate-400 font-normal">تسوق بأمان عبر بوابات مشفرة وتتبع تقدم شحنتك المباشرة خطوة بخطوة بالذكاء الاصطناعي.</p>
            </div>
            
            <ProductSection
              onAddToLocalCart={handleAddToLocalCart}
              productsVersion={productsVersion}
            />
          </div>
        )}

        {/* TAB 2: SHOPPING CART & CHECKOUT PAGE */}
        {activeView === 'cart' && (
          <div className="space-y-6">
            <div className="space-y-1 text-right border-b border-slate-100 pb-3">
              <h2 className="text-xl font-bold text-slate-800">تفاصيل سلة مشترياتك 🛒</h2>
              <p className="text-xs text-slate-400 font-semibold">خطوتك الأخيرة قبل الدوران في شبكة الشحن المؤمنة.</p>
            </div>

            {cart.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 space-y-4">
                <p className="text-slate-400 text-sm font-semibold">سلتك خالية من السلع الشائعة حالياً.</p>
                <button
                  onClick={() => setActiveView('products')}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer shadow-xs"
                >
                  🛒 تصفح السلع الآن
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Cart list columns */}
                <div className="lg:col-span-2 space-y-4">
                  {cart.map((item) => {
                    const cached = productsCache.find(p => p.id === item.productId);
                    if (!cached) return null;
                    const singlePrice = cached.price * (1 - cached.discount/100);

                    return (
                      <div key={item.productId} className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex items-center justify-between gap-4">
                        <div className="flex items-center space-x-3 space-x-reverse">
                          <img
                            src={cached.images[0]}
                            alt={cached.name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-2xl object-cover border border-slate-10s shrink-0"
                          />
                          <div>
                            <span className="text-[10px] text-slate-400 font-semibold block">{cached.storeName}</span>
                            <span className="font-extrabold text-[#0f172a] text-sm block max-w-[200px] truncate">{cached.name}</span>
                            <span className="text-xs font-bold text-blue-600 block mt-1 font-mono">${singlePrice.toFixed(2)}</span>
                          </div>
                        </div>

                        {/* Quantity controls counter */}
                        <div className="flex items-center space-x-2 space-x-reverse bg-slate-50 border border-slate-150 p-1.5 rounded-xl">
                          <button
                            onClick={() => handleUpdateCartQty(item.productId, -1)}
                            className="w-7 h-7 bg-white hover:bg-slate-100 text-slate-500 font-bold border border-slate-205 rounded-lg flex items-center justify-center cursor-pointer text-xs"
                          >
                            -
                          </button>
                          <span className="font-mono font-extrabold text-xs text-slate-700 px-2">{item.quantity}</span>
                          <button
                            onClick={() => handleUpdateCartQty(item.productId, 1)}
                            className="w-7 h-7 bg-white hover:bg-slate-100 text-slate-500 font-bold border border-slate-205 rounded-lg flex items-center justify-center cursor-pointer text-xs"
                          >
                            +
                          </button>
                        </div>

                        {/* Removal */}
                        <button
                          onClick={() => handleRemoveFromCart(item.productId)}
                          className="text-slate-400 hover:text-rose-600 p-2 rounded-xl hover:bg-slate-50 shrink-0 cursor-pointer transition-colors"
                          title="حذف من السلة"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Coupons + Invoice checkout inputs columns */}
                <div className="space-y-4">
                  {/* Coupon Validation */}
                  <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs space-y-3 text-right">
                    <h3 className="font-bold text-xs text-slate-800 flex items-center">
                      <Ticket className="w-4 h-4 ml-1.5 text-blue-600 ml-reverse" />
                      هل لديك قسيمة أو كوبون شراء؟
                    </h3>
                    
                    <form onSubmit={handleValidateCoupon} className="flex gap-2 text-xs">
                      <input
                        type="text"
                        placeholder="جرب SOUQ100 أو EID2026"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-hidden text-center uppercase font-bold"
                      />
                      <button
                        type="submit"
                        className="bg-slate-900 border border-slate-900 hover:bg-slate-950 text-white font-bold px-3 py-1 rounded-xl cursor-pointer"
                      >
                        تطبيق
                      </button>
                    </form>

                    {activeCoupon && (
                      <p className="text-[10px] text-emerald-600 font-semibold flex items-center">
                        ✓ تم تفعيل كوبون [{activeCoupon.code}] بنجاح بحسم {activeCoupon.discountPercentage}% !
                      </p>
                    )}
                    {couponError && (
                      <p className="text-[10px] text-rose-500 font-semibold flex items-center">
                        ✕ {couponError}
                      </p>
                    )}
                  </div>

                  {/* Checkout parameters & forms */}
                  <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs space-y-4 text-xs text-right">
                    <h3 className="font-bold text-sm text-slate-850">بيانات التوصيل وسداد الدفعة</h3>
                    
                    <form onSubmit={handleCheckoutSubmit} className="space-y-3">
                      <div>
                        <label className="font-semibold text-slate-400 block">اسم المستلم بالكامل *</label>
                        <input
                          type="text"
                          required
                          value={shippingForm.fullName}
                          onChange={(e) => setShippingForm(prev => ({ ...prev, fullName: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:outline-hidden"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-semibold text-slate-400 block">الهاتف والمحمول *</label>
                          <input
                            type="text"
                            required
                            value={shippingForm.phone}
                            onChange={(e) => setShippingForm(prev => ({ ...prev, phone: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium font-mono focus:outline-hidden"
                          />
                        </div>

                        <div>
                          <label className="font-semibold text-slate-400 block font-sans">المدينة الوجهة *</label>
                          <select
                            value={shippingForm.city}
                            onChange={(e) => setShippingForm(prev => ({ ...prev, city: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold focus:outline-hidden"
                          >
                            <option value="الرياض">الرياض</option>
                            <option value="جدة">جدة</option>
                            <option value="الدمام">الدمام</option>
                            <option value="أبها">أبها</option>
                            <option value="بريدة">بريدة</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-400 block">عنوان التوصيل التفصيلي *</label>
                        <input
                          type="text"
                          required
                          value={shippingForm.addressLine}
                          onChange={(e) => setShippingForm(prev => ({ ...prev, addressLine: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:outline-hidden"
                        />
                      </div>

                      {/* Invoice Summary */}
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 font-medium text-[11px] text-slate-500 space-y-2 mt-4">
                        <div className="flex justify-between">
                          <span>إجمالي السلع بالفاتورة:</span>
                          <span className="font-mono text-slate-700">${cartMetrics.subtotal}</span>
                        </div>
                        {cartMetrics.discountAmount > 0 && (
                          <div className="flex justify-between text-rose-500">
                            <span>قيمة الخصومات المحققة:</span>
                            <span className="font-mono">-${cartMetrics.discountAmount}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>تكاليف الشحن (أرامكس):</span>
                          <span className="text-emerald-600 font-bold">{cartMetrics.subtotal >= 100 ? 'مجاني بالكامل!' : '$5'}</span>
                        </div>
                        <div className="border-t border-slate-200/60 pt-2 flex justify-between font-bold text-slate-800 text-xs">
                          <span>الصافي كليا للدفع:</span>
                          <span className="font-mono text-blue-600">${cartMetrics.subtotal >= 100 ? cartMetrics.finalTotal : (cartMetrics.finalTotal + 5).toFixed(2)}</span>
                        </div>
                      </div>

                      {/* CTA checkout submit button */}
                      <button
                        type="submit"
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md border border-blue-600 transition-colors cursor-pointer flex items-center justify-center space-x-2 space-x-reverse mt-2"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>شراء الآن وسداد القيمة عبر بوابة دفع مؤمنة</span>
                      </button>
                    </form>
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

        {/* TAB 3: ADMIN CONSOLE */}
        {activeView === 'admin-dashboard' && token && (
          <AdminDashboard token={token} />
        )}

        {/* TAB 4: SELLER MANAGEMENT */}
        {activeView === 'seller-dashboard' && token && (
          <SellerDashboard token={token} />
        )}

        {/* TAB 5: CUSTOMER INVOICES & LIVE COMPASS TRACKER */}
        {activeView === 'customer-dashboard' && token && (
          <CustomerDashboard
            token={token}
            onRefreshProducts={fetchProductsCache}
          />
        )}

      </main>

      {/* 4. CHATBOT MODULUS OVERLYING */}
      <Chatbot
        token={token}
        onLoginRequest={() => {
          // open simulated login or redirect
          handleSimulatedLogin('customer@souq.com', 'customer123');
        }}
        onNavigateToProducts={() => {
          setActiveView('products');
        }}
      />

      {/* 5. FOOTER */}
      <footer className="bg-white border-t border-slate-100 py-4 text-center mt-12 shrink-0">
        <p className="text-[10px] text-slate-400 font-medium">© 2026 مجمع المتاجر المؤمن واللوجستيات الموحدة. تم التطوير كواجهة ويب كاملة (Full Stack) آمنة وسهلة التحقق.</p>
      </footer>

    </div>
  );
}
