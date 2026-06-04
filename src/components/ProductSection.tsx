/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, ShoppingCart, Star, Clock, Heart, ArrowLeftRight, Check, X, Tag } from 'lucide-react';
import { Product, Review } from '../types.js';

interface ProductSectionProps {
  onAddToLocalCart: (productId: string) => void;
  productsVersion: number; // to trigger reload when products get added or updated
}

export default function ProductSection({ onAddToLocalCart, productsVersion }: ProductSectionProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('newest');
  
  // Details Modal states
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productReviews, setProductReviews] = useState<Review[]>([]);
  const [modalLoading, setModalLoading] = useState(false);

  // Pagination fields
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const categories = [
    { label: '📦 الكل', value: '' },
    { label: '📱 إلكترونيات', value: 'إلكترونيات' },
    { label: '👕 أزياء وموضة', value: 'أزياء' },
    { label: '🏠 مستلزمات المنزل', value: 'منزل' },
    { label: '💄 جمال وتطوير ذكاء', value: 'جمال' },
    { label: '📚 كتب وعلم وعمل', value: 'كتب' }
  ];

  useEffect(() => {
    fetchProducts();
  }, [activeCategory, searchQuery, sortBy, page, productsVersion]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '6'
      });
      if (activeCategory) params.append('category', activeCategory);
      if (searchQuery) params.append('q', searchQuery);
      if (sortBy) params.append('sortBy', sortBy);

      const res = await fetch(`/api/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products);
        setTotalPages(data.pagination.totalPages || 1);
      }
    } catch (err) {
      console.error('Error fetching inventory products', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDetails = async (product: Product) => {
    setSelectedProduct(product);
    setProductReviews([]);
    setModalLoading(true);
    try {
      const res = await fetch(`/api/products/${product.id}`);
      if (res.ok) {
        const data = await res.json();
        // Set fetched detailed reviews
        setProductReviews(data.reviews || []);
      }
    } catch (err) {
      console.error('Error fetching reviews trace', err);
    } finally {
      setModalLoading(false);
    }
  };

  const getRatingStars = (rating: number) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    for (let i = 1; i <= 5; i++) {
      if (i <= fullStars) {
        stars.push(<Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />);
      } else {
        stars.push(<Star key={i} className="w-3.5 h-3.5 text-slate-200" />);
      }
    }
    return <span className="flex space-x-0.5 space-x-reverse">{stars}</span>;
  };

  return (
    <div id="product-section-root" className="space-y-6">
      
      {/* 1. Filtering & Search controls panel */}
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs space-y-4">
        
        {/* Row 1: Category tags quick selector chips */}
        <div className="flex flex-wrap gap-2">
          {categories.map((cat, idx) => (
            <button
              key={idx}
              onClick={() => {
                setActiveCategory(cat.value);
                setPage(1); // backtrack to page 1
              }}
              className={`text-xs px-4 py-2 rounded-xl border transition-all cursor-pointer font-bold duration-150 ${
                activeCategory === cat.value
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Row 2: Search line and order selector combo */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث عن المنتجات بكتابة الاسم، الماركة، أو رمز SKU..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pr-11 pl-4 py-2.5 text-xs focus:outline-hidden focus:border-blue-400 font-medium"
            />
            <Search className="w-5 h-5 text-slate-400 absolute right-4 top-3" />
          </div>

          <div className="flex items-center space-x-2 space-x-reverse shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs font-semibold focus:outline-hidden"
            >
              <option value="newest">🆕 الأحدث تسجيلاً</option>
              <option value="price_asc">💵 السعر: من الأقل للأعلى</option>
              <option value="price_desc">📈 السعر: من الأعلى للأقل</option>
              <option value="rating">⭐️ الأعلى تقييماً</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Grid contents list */}
      {loading ? (
        <div id="catalog-loader" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((skeleton) => (
            <div key={skeleton} className="bg-white rounded-3xl border border-slate-100 p-4 space-y-4 animate-pulse">
              <div className="bg-slate-100 rounded-2xl h-48 w-full"></div>
              <div className="h-4 bg-slate-100 rounded-md w-3/4"></div>
              <div className="h-3 bg-slate-100 rounded-md w-1/2"></div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div id="no-products-msg" className="bg-white border rounded-3xl p-12 text-center text-slate-500 text-sm space-y-2">
          <p className="font-bold text-slate-700">لم نعثر على أي بضائع مطابقة لبحثك!</p>
          <p className="text-[11px] text-slate-400">حاول البحث بكلمة مرادفة أعمّ أو تصفية تصنيف آخر.</p>
        </div>
      ) : (
        <div id="catalog-grid" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {products.map((p) => {
            const priceAfterDiscount = p.price * (1 - p.discount/100);

            return (
              <div
                key={p.id}
                className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 group flex flex-col h-full"
              >
                {/* Photo canvas */}
                <div className="relative overflow-hidden bg-slate-50 h-52 shrink-0">
                  <img
                    src={p.images[0]}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  
                  {/* Category badge */}
                  <span className="absolute top-3 right-3 bg-slate-900/85 backdrop-blur-xs text-white text-[9px] px-2.5 py-1 rounded-full font-bold">
                    {p.category}
                  </span>

                  {/* Discount tag if any */}
                  {p.discount > 0 && (
                    <span className="absolute top-3 left-3 bg-rose-500 text-white text-[9px] px-2.5 py-1 rounded-full font-extrabold flex items-center shadow-xs font-mono">
                      <Tag className="w-3 h-3 ml-1 ml-reverse" />
                      حسم {p.discount}%
                    </span>
                  )}
                </div>

                {/* Content body info */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] text-slate-400 font-semibold">{p.storeName}</span>
                    <h4
                      onClick={() => handleOpenDetails(p)}
                      className="font-bold text-slate-800 text-sm cursor-pointer hover:text-blue-600 line-clamp-1 truncate transition-colors"
                    >
                      {p.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 line-clamp-2 min-h-8 leading-relaxed font-normal">{p.description}</p>
                  </div>

                  {/* Rating reviews counts */}
                  <div className="flex items-center space-x-2 space-x-reverse text-[11px] text-slate-400">
                    {getRatingStars(p.averageRating)}
                    <span className="font-mono text-[10px] font-semibold text-slate-500">
                      ({p.reviewsCount > 0 ? p.averageRating : 'لا تقييم'})
                    </span>
                  </div>

                  {/* Price info and Purchase CTA buttons */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 bg-slate-50/20 p-2 rounded-2xl">
                    <div>
                      <span className="text-xl font-bold text-blue-600 font-mono block">
                        ${priceAfterDiscount.toFixed(2)}
                      </span>
                      {p.discount > 0 && (
                        <span className="text-[10px] text-slate-400 line-through font-mono block">
                          ${p.price}
                        </span>
                      )}
                    </div>

                    <div className="flex space-x-1 space-x-reverse shrink-0">
                      <button
                        onClick={() => handleOpenDetails(p)}
                        className="text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-[10px] font-bold cursor-pointer transition-all"
                      >
                        تفاصيل
                      </button>
                      <button
                        onClick={() => {
                          if (p.stock > 0) {
                            onAddToLocalCart(p.id);
                          } else {
                            alert('عذراً، نفد مخزون هذا المنتج من مستودعات المتجر الإلكتروني حالياً.');
                          }
                        }}
                        disabled={p.stock <= 0}
                        className={`text-white text-xs px-3 py-1.5 rounded-xl font-bold flex items-center space-x-1 space-x-reverse cursor-pointer transition-all ${
                          p.stock <= 0 ? 'bg-slate-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                        }`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>{p.stock <= 0 ? 'نفد' : 'أضف للسلة'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Pagination bar */}
      {totalPages > 1 && (
        <div id="catalog-paginator" className="flex justify-center items-center space-x-2 space-x-reverse pt-4">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 text-slate-600"
          >
            السابق
          </button>
          <span className="text-xs font-semibold text-slate-500">صفحة {page} من {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 text-slate-600"
          >
            التالي
          </button>
        </div>
      )}

      {/* 4. Product Details Modal screen overlying */}
      {selectedProduct && (
        <div id="product-details-modal-backing" className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <dialog
            open
            className="bg-white rounded-3xl border border-slate-105 max-w-2xl w-full p-6 shadow-2xl flex flex-col space-y-4 animate-in fade-in zoom-in-95 duration-150 overflow-y-auto max-h-[90vh]"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <span className="text-[10px] bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-bold">بائع معتمد بالمنصة</span>
              <button
                onClick={() => setSelectedProduct(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Product Photos */}
              <div className="space-y-2">
                <img
                  src={selectedProduct.images[0]}
                  alt={selectedProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-64 object-cover rounded-2xl border border-slate-100"
                />
                
                {selectedProduct.images.length > 1 && (
                  <div className="flex gap-2">
                    {selectedProduct.images.slice(1).map((pic, picIdx) => (
                      <img
                        key={picIdx}
                        src={pic}
                        alt="additional"
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 object-cover rounded-xl border border-slate-100 cursor-pointer"
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Specs & info list */}
              <div className="space-y-3 text-xs text-right">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block">{selectedProduct.storeName}</span>
                  <h3 className="font-bold text-slate-800 text-base mt-0.5">{selectedProduct.name}</h3>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed font-normal">{selectedProduct.description}</p>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1.5 font-mono text-[10px] text-slate-500">
                  <p>📦 التصنيف: <span className="font-bold text-slate-700 font-sans">{selectedProduct.category}</span></p>
                  <p>🏷️ الرمز المرجعي: <span className="font-bold text-slate-700">{selectedProduct.sku}</span></p>
                  <p>🔋 المخزون المتاح: <span className={`font-bold ${selectedProduct.stock < 5 ? 'text-rose-500' : 'text-slate-700'}`}>{selectedProduct.stock} قطعة</span></p>
                </div>

                <div className="flex items-center space-x-3 space-x-reverse">
                  <span className="text-2xl font-bold text-blue-600 font-mono">
                    ${(selectedProduct.price * (1 - selectedProduct.discount/100)).toFixed(2)}
                  </span>
                  {selectedProduct.discount > 0 && (
                    <span className="text-xs text-slate-400 line-through font-mono">
                      ${selectedProduct.price}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => {
                    if (selectedProduct.stock > 0) {
                      onAddToLocalCart(selectedProduct.id);
                      setSelectedProduct(null);
                    } else {
                      alert('نفدت هذه السلعة حالياً');
                    }
                  }}
                  disabled={selectedProduct.stock <= 0}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold py-3 rounded-xl flex items-center justify-center space-x-2 space-x-reverse cursor-pointer transition-colors"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{selectedProduct.stock <= 0 ? 'مباع بالكامل' : 'إيداع بسلة التسوق ($)'}</span>
                </button>
              </div>
            </div>

            {/* Verified Reviews Section inside detailed Modal */}
            <div className="border-t border-slate-100 pt-4 mt-2 space-y-3 text-right">
              <h4 className="font-bold text-xs text-slate-800">مراجعات العملاء الموثّقة ({productReviews.length})</h4>

              {modalLoading ? (
                <div className="text-center py-4 text-slate-400">جاري تحميل تقييمات المشترين...</div>
              ) : productReviews.length === 0 ? (
                <p className="text-slate-400 text-[11px] py-4 text-center">لا توجد مراجعات مكتوبة لهذا المستند حالياً. العملاء الموثقون بالشراء يستطيعون كتابة التقييمات عبر لوحة تحكمهم.</p>
              ) : (
                <div className="space-y-3 max-h-48 overflow-y-auto">
                  {productReviews.map((rev) => (
                    <div key={rev.id} className="bg-slate-50/50 p-3 rounded-2xl border border-slate-100 space-y-1 text-xs">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center space-x-2 space-x-reverse">
                          <span className="font-bold text-slate-800">{rev.customerName}</span>
                          <span className="text-[10px] bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded-md font-bold text-[9px]">مشتري موثق</span>
                        </div>
                        {getRatingStars(rev.rating)}
                      </div>
                      <p className="text-slate-600 font-medium">{rev.comment}</p>
                      <span className="block text-[9px] text-slate-400 font-mono text-left">{new Date(rev.createdAt).toLocaleDateString('ar-EG')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </dialog>
        </div>
      )}
    </div>
  );
}
