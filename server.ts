/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { db, hashPassword } from './src/db/db-service.js';
import { UserRole, UserStatus, StoreStatus, OrderStatus, PaymentStatus, Order, Review } from './src/types.js';

interface CustomRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
  };
}

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'souq-secret-key-2026-secure-sha';

// Custom JWT formulation (standard HS256 HMAC) to guarantee zero package mismatch errors
function generateToken(payload: { id: string; email: string; role: string }): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (24 * 3600); // 1-day expiration
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp })).toString('base64url');
  const hmac = crypto.createHmac('sha256', JWT_SECRET);
  const signature = hmac.update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token: string): { id: string; email: string; role: UserRole } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const hmac = crypto.createHmac('sha256', JWT_SECRET);
    const expectedSignature = hmac.update(`${header}.${body}`).digest('base64url');
    if (signature !== expectedSignature) return null;

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return null; // Expired
    }
    return payload;
  } catch (e) {
    return null;
  }
}

// Global middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Auth Middleware
const authenticateUser = (req: CustomRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split(' ')[1];
  const payload = verifyToken(token);
  if (payload) {
    req.user = payload;
  }
  next();
};

const requireAuth = (req: CustomRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'غير مصرح، يرجى تسجيل الدخول أولاً' });
  }
  next();
};

const requireRoles = (roles: UserRole[]) => {
  return (req: CustomRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'عذراً، ليس لديك الصلاحية الكافية للوصول لهذا الإجراء' });
    }
    next();
  };
};

app.use(authenticateUser);

// Increment platform visitors on new requests slightly (analytics simulator)
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/analytics')) {
    db.incrementVisitors();
  }
  next();
});

// ======================== AUTHENTICATION API ========================

// 1. Register User
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role, storeName, storeDescription } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'يرجى تعبئة كافة الحقول المطلوبة' });
  }

  const existing = db.getUserByEmail(email);
  if (existing) {
    return res.status(400).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل' });
  }

  const userId = 'usr_' + Math.random().toString(36).substring(2, 11);
  const newUser = {
    id: userId,
    email: email.toLowerCase().trim(),
    name,
    role: role as UserRole,
    status: UserStatus.ACTIVE,
    createdAt: new Date().toISOString(),
    balance: role === UserRole.SELLER ? 0 : undefined
  };

  db.createUser({
    ...newUser,
    passwordHash: hashPassword(password)
  });

  // If user is a seller, instantiate their store automatically
  if (role === UserRole.SELLER) {
    const storeId = 'str_' + Math.random().toString(36).substring(2, 11);
    db.createStore({
      id: storeId,
      name: storeName || `متجر ${name}`,
      sellerId: userId,
      description: storeDescription || 'وصف المتجر الجديد الخاص بك.',
      status: StoreStatus.PENDING, // Admin must approve
      createdAt: new Date().toISOString(),
      logo: 'https://images.unsplash.com/photo-1546213290-e1b492ab3aea?w=150&h=150&fit=crop&q=80'
    });
  }

  const token = generateToken({ id: newUser.id, email: newUser.email, role: newUser.role });

  res.status(201).json({
    message: 'تم تسجيل الحساب بنجاح',
    token,
    user: newUser
  });
});

// 2. Login User
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
  }

  const userWithHash = db.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase().trim());
  if (!userWithHash) {
    return res.status(400).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
  }

  if (userWithHash.status === UserStatus.SUSPENDED) {
    return res.status(403).json({ error: 'هذا الحساب معلق حالياً، يرجى التواصل مع الإدارة' });
  }

  const matches = hashPassword(password) === userWithHash.passwordHash;
  if (!matches) {
    return res.status(400).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
  }

  // Safe user record (omit passwordHash)
  const { passwordHash, ...user } = userWithHash;
  const token = generateToken({ id: user.id, email: user.email, role: user.role });

  res.json({
    message: 'تم تسجيل الدخول بنجاح',
    token,
    user
  });
});

// 3. Current User details
app.get('/api/auth/me', requireAuth, (req: CustomRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'غير مصرح' });
  const user = db.getUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'المستخدم غير موجود' });
  res.json({ user });
});


// ======================== PRODUCT APIs ========================

// Get products with advanced search, filter, paginate, sort
app.get('/api/products', (req, res) => {
  const { q, category, minPrice, maxPrice, sortBy, storeId, page = 1, limit = 10, includeArchived } = req.query;

  let products = db.getProducts();

  // Exclude archived by default unless specifically asked
  if (includeArchived !== 'true') {
    products = products.filter(p => !p.isArchived);
  }

  // Filters
  if (storeId) {
    products = products.filter(p => p.storeId === storeId);
  }

  if (category) {
    products = products.filter(p => p.category === category);
  }

  if (q) {
    const searchString = String(q).toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(searchString) ||
      p.description.toLowerCase().includes(searchString) ||
      p.sku.toLowerCase().includes(searchString)
    );
  }

  if (minPrice) {
    products = products.filter(p => p.price >= Number(minPrice));
  }

  if (maxPrice) {
    products = products.filter(p => p.price <= Number(maxPrice));
  }

  // Sorting
  if (sortBy === 'price_asc') {
    products.sort((a, b) => (a.price * (1 - a.discount/100)) - (b.price * (1 - b.discount/100)));
  } else if (sortBy === 'price_desc') {
    products.sort((a, b) => (b.price * (1 - b.discount/100)) - (a.price * (1 - a.discount/100)));
  } else if (sortBy === 'rating') {
    products.sort((a, b) => b.averageRating - a.averageRating);
  } else {
    // default: newest
    products.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Pagination Math
  const total = products.length;
  const pageNum = Number(page);
  const limitNum = Number(limit);
  const startIndex = (pageNum - 1) * limitNum;
  const endIndex = startIndex + limitNum;
  const paginatedProducts = products.slice(startIndex, endIndex);

  res.json({
    products: paginatedProducts,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum)
    }
  });
});

// Get single product details + reviews
app.get('/api/products/:id', (req, res) => {
  const product = db.getProductById(req.params.id);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });
  const reviews = db.getReviewsByProductId(product.id);
  res.json({ product, reviews });
});

// Admin and Seller add product
app.post('/api/products', requireAuth, requireRoles([UserRole.SELLER, UserRole.ADMIN]), (req: CustomRequest, res) => {
  const { name, description, category, price, discount, sku, stock, images } = req.body;

  if (!name || !category || price === undefined || stock === undefined || !sku) {
    return res.status(400).json({ error: 'يرجى ملء جميع الحقول الإلزامية للمنتج' });
  }

  // Find users store
  const store = db.getStores().find(s => s.sellerId === req.user!.id);
  if (!store && req.user!.role !== UserRole.ADMIN) {
    return res.status(403).json({ error: 'يجب أن تمتلك متجراً معتمداً لإضافة المنتجات' });
  }

  // Active Store validation
  if (store && store.status !== StoreStatus.APPROVED && req.user!.role !== UserRole.ADMIN) {
    return res.status(403).json({ error: 'عذراً، متجرك قيد المراجعة حالياً، لا يمكنك تفعيل منتجات للبيع حتى يوافق المدير' });
  }

  const storeId = store ? store.id : 'str_tech'; // default back to Admin Tech Zone
  const productId = 'prd_' + Math.random().toString(36).substring(2, 11);

  const newProduct = {
    id: productId,
    storeId,
    name,
    description: description || '',
    category,
    images: images && images.length > 0 ? images : ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&h=400&fit=crop&q=80'],
    price: Number(price),
    discount: Number(discount || 0),
    sku,
    stock: Number(stock),
    isArchived: false,
    averageRating: 0,
    reviewsCount: 0,
    createdAt: new Date().toISOString()
  };

  db.createProduct(newProduct);
  res.status(201).json({ message: 'تمت إضافة المنتج بنجاح', product: newProduct });
});

// Update product attributes
app.put('/api/products/:id', requireAuth, requireRoles([UserRole.SELLER, UserRole.ADMIN]), (req: CustomRequest, res) => {
  const product = db.getProductById(req.params.id);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });

  // Ownership verification
  if (req.user!.role === UserRole.SELLER) {
    const store = db.getStoreBySellerId(req.user!.id);
    if (!store || product.storeId !== store.id) {
      return res.status(403).json({ error: 'غير مصرح لك بتعديل منتج ينتمي لمتجر آخر' });
    }
  }

  const updated = db.updateProduct(req.params.id, req.body);
  res.json({ message: 'تم تحديث المنتج بنجاح', product: updated });
});

// Delete (or archive) product
app.delete('/api/products/:id', requireAuth, requireRoles([UserRole.SELLER, UserRole.ADMIN]), (req: CustomRequest, res) => {
  const product = db.getProductById(req.params.id);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });

  if (req.user!.role === UserRole.SELLER) {
    const store = db.getStoreBySellerId(req.user!.id);
    if (!store || product.storeId !== store.id) {
      return res.status(403).json({ error: 'غير مصرح لك بحذف منتج ينتمي لمتجر آخر' });
    }
  }

  // We can hard-delete or archive. Let's archive to preserve historical order logs
  db.updateProduct(req.params.id, { isArchived: true });
  res.json({ message: 'تم أرشفة/إخفاء المنتج بنجاح من قائمة البيع النشطة' });
});


// ======================== STORE CONTROL APIs ========================

app.get('/api/stores', (req, res) => {
  res.json({ stores: db.getStores() });
});

app.get('/api/stores/my-store', requireAuth, requireRoles([UserRole.SELLER]), (req: CustomRequest, res) => {
  const store = db.getStoreBySellerId(req.user!.id);
  if (!store) return res.status(404).json({ error: 'لم يتم العثور على متجر لهذا البائع' });
  res.json({ store });
});

// Update store details
app.put('/api/stores/my-store', requireAuth, requireRoles([UserRole.SELLER]), (req: CustomRequest, res) => {
  const store = db.getStoreBySellerId(req.user!.id);
  if (!store) return res.status(404).json({ error: 'لم يتم العثور على متجر لتعديله' });

  const { name, description, logo } = req.body;
  if (name) store.name = name;
  if (description) store.description = description;
  if (logo) store.logo = logo;

  // Save changes by replacing store in DB
  const rawStores = db.getStores();
  const idx = rawStores.findIndex(s => s.id === store.id);
  if (idx !== -1) {
    rawStores[idx] = store;
    fs.writeFileSync(path.join(process.cwd(), 'data', 'db.json'), JSON.stringify({
      ...JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'db.json'), 'utf-8')),
      stores: rawStores
    }, null, 2));
  }

  res.json({ message: 'تم تحديث بيانات المتجر بنجاح', store });
});

// Admin approves or rejects stores
app.put('/api/stores/:id/status', requireAuth, requireRoles([UserRole.ADMIN]), (req, res) => {
  const { status } = req.body;
  if (!status || !Object.values(StoreStatus).includes(status)) {
    return res.status(400).json({ error: 'الحالة المرسلة غير صالحة' });
  }

  const updatedStore = db.updateStoreStatus(req.params.id, status as StoreStatus);
  if (!updatedStore) return res.status(404).json({ error: 'المتجر غير موجود' });

  res.json({ message: `تم تحديث حالة المتجر إلى [${status}] بنجاح`, store: updatedStore });
});


// ======================== COUPON API ========================

app.post('/api/coupons/validate', (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'يرجى إرسال رمز القسيمة لتفعيلها' });

  const coupon = db.getCouponByCode(code);
  if (!coupon) {
    return res.status(404).json({ error: 'عذراً، كود الخصم هذا غير صالح أو منتهي الصلاحية' });
  }

  res.json({ coupon });
});


// ======================== ORDER & CHECKOUT APIs ========================

// Create Order (Checkout simulation)
app.post('/api/orders', requireAuth, requireRoles([UserRole.CUSTOMER]), (req: CustomRequest, res) => {
  const { items, shippingAddress, couponCode } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0 || !shippingAddress) {
    return res.status(400).json({ error: 'بيانات الطلب غير مكتملة، يرجى ملء السلة وعنوان الشحن' });
  }

  // Process items
  const orderItems = [];
  let calculatedSubtotal = 0;
  let storeId = '';
  let storeName = '';

  for (const item of items) {
    const p = db.getProductById(item.productId);
    if (!p) {
      return res.status(400).json({ error: `المنتج ذو الرمز ${item.productId} غير متوفر` });
    }

    if (p.stock < item.quantity) {
      return res.status(400).json({ error: `عذراً، الكمية المطلوبة من المنتج [${p.name}] تفوق المخزون المتاح (${p.stock} فقط)` });
    }

    // Capture store relation from the first item to group under that sellers store
    if (!storeId) {
      storeId = p.storeId;
      const s = db.getStoreById(p.storeId);
      storeName = s ? s.name : 'Unknown Store';
    } else if (p.storeId !== storeId) {
      return res.status(400).json({ error: 'عذراً، تدعم سلة المشتريات حالياً الشراء من متجر واحد في المرة الواحدة لضمان تنظيم الحسابات.' });
    }

    const priceAfterDiscount = p.price * (1 - p.discount / 100);
    calculatedSubtotal += priceAfterDiscount * item.quantity;

    orderItems.push({
      productId: p.id,
      productName: p.name,
      productImage: p.images[0],
      price: priceAfterDiscount,
      quantity: item.quantity,
      sku: p.sku
    });
  }

  // Calculate discount percentage
  let discountAmount = 0;
  if (couponCode) {
    const coupon = db.getCouponByCode(couponCode);
    if (coupon) {
      discountAmount = calculatedSubtotal * (coupon.discountPercentage / 100);
    }
  }

  const finalTotal = calculatedSubtotal - discountAmount;
  const orderId = 'ord_' + (Math.floor(Math.random() * 90000) + 10000); // Friendly numeric tracker

  const customer = db.getUserById(req.user!.id);

  const newOrder: Order = {
    id: orderId,
    customerId: req.user!.id,
    customerName: customer ? customer.name : 'عميل مسجل',
    storeId,
    storeName,
    items: orderItems,
    total: Number(calculatedSubtotal.toFixed(2)),
    discountAmount: Number(discountAmount.toFixed(2)),
    finalTotal: Number(finalTotal.toFixed(2)),
    status: OrderStatus.PENDING,
    shippingAddress,
    paymentStatus: PaymentStatus.PAID, // Simulated successful payment flow
    couponCode: couponCode || undefined,
    createdAt: new Date().toISOString(),
    trackingUpdates: [
      {
        status: OrderStatus.PENDING,
        timestamp: new Date().toISOString(),
        description: 'تم السداد والتحقق من تفاصيل الطلب بنجاح وهو بانتظار موافقة البائع.'
      }
    ]
  };

  db.createOrder(newOrder);

  res.status(201).json({
    message: 'تهانينا! تم تسجيل طلبك ودفع القيمة بنجاح.',
    orderId,
    order: newOrder
  });
});

// View My Orders
app.get('/api/orders', requireAuth, (req: CustomRequest, res) => {
  if (req.user!.role === UserRole.ADMIN) {
    return res.json({ orders: db.getOrders() });
  }

  if (req.user!.role === UserRole.SELLER) {
    const store = db.getStoreBySellerId(req.user!.id);
    if (!store) return res.json({ orders: [] });
    const storeOrders = db.getOrdersByStoreId(store.id);
    return res.json({ orders: storeOrders });
  }

  // Customer
  const myOrders = db.getOrdersByCustomerId(req.user!.id);
  res.json({ orders: myOrders });
});

// Update Order Tracking Details
app.put('/api/orders/:id/status', requireAuth, requireRoles([UserRole.SELLER, UserRole.ADMIN]), (req, res) => {
  const { status, description } = req.body;

  if (!status || !Object.values(OrderStatus).includes(status)) {
    return res.status(400).json({ error: 'حالة الطلب غير صالحة' });
  }

  const order = db.getOrderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'الطلب غير موجود' });

  const desc = description || `تم تغيير حالة طلبكم إلى [${status}] من قبل المتجر.`;
  const updatedOrder = db.updateOrderStatus(req.params.id, status as OrderStatus, desc);

  res.json({ message: 'تم تحديث حالة تتبع الطلب بنجاح والعميل يستطيع رؤية التحديثات', order: updatedOrder });
});


// ======================== REVIEWS API ========================

// Submit feedback for verified purchase
app.post('/api/reviews', requireAuth, requireRoles([UserRole.CUSTOMER]), (req: CustomRequest, res) => {
  const { productId, rating, comment } = req.body;

  if (!productId || rating === undefined || !comment) {
    return res.status(400).json({ error: 'بيانات المراجعة ناقصة (المنتج، التقييم، التعليق)' });
  }

  // Verify Purchase Constraint
  const customerOrders = db.getOrdersByCustomerId(req.user!.id);
  const boughtProduct = customerOrders.some(order =>
    order.items.some(item => item.productId === productId)
  );

  if (!boughtProduct) {
    return res.status(403).json({ error: 'عذراً، يتاح كتابة المراجعات والتقييمات للعملاء الذين اشتروا هذا المنتج فعلياً فقط.' });
  }

  const reviewId = 'rev_' + Math.random().toString(36).substring(2, 11);
  const customer = db.getUserById(req.user!.id);

  const newReview: Review = {
    id: reviewId,
    productId,
    customerId: req.user!.id,
    customerName: customer ? customer.name : 'عميل موثق',
    rating: Number(rating),
    comment,
    createdAt: new Date().toISOString()
  };

  db.createReview(newReview);
  res.status(201).json({ message: 'تم نشر تقييمك ورأيك في المنتج بنجاح. شكراً لك!', review: newReview });
});


// ======================== ADMIN CONSOLE USER CONTROL APIs ========================

app.get('/api/admin/users', requireAuth, requireRoles([UserRole.ADMIN]), (req, res) => {
  // Return users with passwords omitted
  const users = db.getUsers().map(({ passwordHash, ...u }) => u);
  res.json({ users });
});

app.put('/api/admin/users/:id/status', requireAuth, requireRoles([UserRole.ADMIN]), (req, res) => {
  const { status } = req.body;
  if (!status || !Object.values(UserStatus).includes(status)) {
    return res.status(400).json({ error: 'الحالة غير صالحة' });
  }

  if (req.params.id === 'usr_admin') {
    return res.status(400).json({ error: 'لا يمكنك تعليق حساب الأدمين الرئيسي لتفادي قفل المنصة!' });
  }

  const updated = db.updateUserStatus(req.params.id, status as UserStatus);
  if (!updated) return res.status(404).json({ error: 'المستخدم غير موجود' });

  res.json({ message: `تم تعديل حالة حساب المستخدم إلى [${status}] بنجاح`, user: updated });
});


// ======================== REALTIME ANALYTICS API ========================

app.get('/api/analytics', requireAuth, (req: CustomRequest, res) => {
  const role = req.user!.role;
  const store = db.getStoreBySellerId(req.user!.id);
  const allOrders = db.getOrders();
  const dbAnalytics = db.getAnalytics();

  if (role === UserRole.ADMIN) {
    // Aggregation of platform metrics
    const totalSales = allOrders.reduce((sum, o) => sum + o.finalTotal, 0);
    const activeProducts = db.getProducts().filter(p => !p.isArchived).length;
    const sellersCount = db.getUsers().filter(u => u.role === UserRole.SELLER).length;
    const pendingStoresCount = db.getStores().filter(s => s.status === StoreStatus.PENDING).length;

    // Best Selling Products calculation
    const itemsCountMap: { [key: string]: { name: string; quantity: number; sales: number } } = {};
    allOrders.forEach(o => {
      o.items.forEach(itm => {
        if (!itemsCountMap[itm.productId]) {
          itemsCountMap[itm.productId] = { name: itm.productName, quantity: 0, sales: 0 };
        }
        itemsCountMap[itm.productId].quantity += itm.quantity;
        itemsCountMap[itm.productId].sales += itm.price * itm.quantity;
      });
    });

    const bestSellers = Object.values(itemsCountMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    return res.json({
      summary: {
        totalSales: Number(totalSales.toFixed(2)),
        visitors: dbAnalytics.visitors,
        activeProducts,
        sellersCount,
        pendingStoresCount
      },
      dailyStats: dbAnalytics.dailyStats,
      bestSellers
    });
  }

  if (role === UserRole.SELLER) {
    if (!store) {
      return res.status(404).json({ error: 'المتجر غير موجود للبائع' });
    }

    const sellerOrders = allOrders.filter(o => o.storeId === store.id);
    const sellerProducts = db.getProducts().filter(p => p.storeId === store.id && !p.isArchived);

    const totalSales = sellerOrders.reduce((sum, o) => sum + o.finalTotal, 0);
    const activeProductsCount = sellerProducts.length;
    const pendingOrdersCount = sellerOrders.filter(o => o.status === OrderStatus.PENDING).length;

    // Grouping sales by categories
    const categoriesMap: { [key: string]: number } = {};
    sellerProducts.forEach(p => {
      categoriesMap[p.category] = (categoriesMap[p.category] || 0) + 1;
    });

    const categoryStats = Object.entries(categoriesMap).map(([title, value]) => ({ title, value }));

    // Best Selling Products for this Seller calculation
    const sellerItemsCountMap: { [key: string]: { name: string; quantity: number; sales: number } } = {};
    sellerOrders.forEach(o => {
      o.items.forEach(itm => {
        if (itm.storeId === store.id) {
          if (!sellerItemsCountMap[itm.productId]) {
            sellerItemsCountMap[itm.productId] = { name: itm.productName, quantity: 0, sales: 0 };
          }
          sellerItemsCountMap[itm.productId].quantity += itm.quantity;
          sellerItemsCountMap[itm.productId].sales += itm.price * itm.quantity;
        }
      });
    });

    const bestSellers = Object.values(sellerItemsCountMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    // Let's create seller daily stats (based on their own orders)
    const dailyStatsMap: { [key: string]: number } = {};
    sellerOrders.forEach(o => {
      const day = new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dailyStatsMap[day] = (dailyStatsMap[day] || 0) + o.finalTotal;
    });

    const dailyStats = Object.entries(dailyStatsMap).map(([name, sales]) => ({
      name,
      sales: Number(sales.toFixed(2))
    }));

    return res.json({
      summary: {
        totalSales: Number(totalSales.toFixed(2)),
        visitors: Math.floor(totalSales * 0.15) + 40,
        activeProducts: activeProductsCount,
        pendingOrders: pendingOrdersCount
      },
      categoryStats,
      dailyStats,
      bestSellers
    });
  }

  return res.status(403).json({ error: 'غير مصرح' });
});


// ======================== SMART FAQ CHATBOT API ========================

// Lazy initialize the GoogleGenAI client nicely
let aiClient: any = null;
function getGeminiClient() {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    try {
      aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });
    } catch (err) {
      console.error('Failed initialization of Google Gen AI:', err);
    }
  }
  return aiClient;
}

app.post('/api/chatbot', async (req: CustomRequest, res) => {
  const { message } = req.body;
  
  if (!message || message.trim() === '') {
    return res.status(400).json({ error: 'الرجاء كتابة رسالة صحيحة للبوت' });
  }

  const lowerMessage = message.trim().toLowerCase();
  let responseText = '';
  let actions: { label: string; text: string }[] = [];
  let orderCard: any = null;

  // 1. Try to extract order information for the card visualization if applicable
  if (lowerMessage.includes('تتبع') || lowerMessage.includes('شحن') && (lowerMessage.includes('طلب') || lowerMessage.includes('وين'))) {
    if (req.user) {
      const myOrders = db.getOrdersByCustomerId(req.user.id);
      if (myOrders.length > 0) {
        myOrders.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const latestOrder = myOrders[0];
        orderCard = {
          id: latestOrder.id,
          storeName: latestOrder.storeName,
          finalTotal: latestOrder.finalTotal,
          status: latestOrder.status,
          createdAt: latestOrder.createdAt,
          trackingUpdates: latestOrder.trackingUpdates
        };
      }
    }
  } else if (/تتبع\s+طلب\s+(\d+)/.test(lowerMessage) || /ord_(\d+)/.test(lowerMessage)) {
    const match = lowerMessage.match(/(\d+)/);
    const orderNum = match ? match[0] : '';
    const order = db.getOrders().find(o => o.id === orderNum || o.id === 'ord_' + orderNum);
    if (order) {
      orderCard = {
        id: order.id,
        storeName: order.storeName,
        finalTotal: order.finalTotal,
        status: order.status,
        createdAt: order.createdAt,
        trackingUpdates: order.trackingUpdates
      };
    }
  }

  // 2. Query Gemini if api key is available, else gracefully fall back to the smart Saudi rules
  const ai = getGeminiClient();
  if (ai) {
    try {
      const activeProductsList = db.getProducts().filter(p => !p.isArchived).map(p => ({
        id: p.id,
        name: p.name,
        category: p.category,
        price: p.price,
        discount: p.discount,
        priceAfterDiscount: Number((p.price * (1 - (p.discount || 0)/100)).toFixed(2)),
        stock: p.stock,
        store: p.storeName,
        description: p.description
      }));

      const contextUser = req.user ? {
        name: db.getUserById(req.user.id)?.name || 'مستخدم',
        email: req.user.email,
        role: req.user.role,
        orders: db.getOrdersByCustomerId(req.user.id).map(o => ({
          id: o.id,
          storeName: o.storeName,
          status: o.status,
          finalTotal: o.finalTotal,
          createdAt: o.createdAt
        }))
      } : null;

      const systemInstruction = `أنت "سوق بوت" (SouqAI) - مساعد المحادثة الذكي التفاعلي ومستشار المبيعات الخبير لمجمع المتاجر المشترك (سوق المتاجر المتكامل).

سياسات ومعلومات منصة المتاجر:
- الشحن: شحن موحد مخفض بقيمة $5، ومجاني بالكامل للطلبات فوق $100. يتم التوصيل خلال 24-48 ساعة داخل الرياض وجدة، و3-5 أيام عمل للخليج العربي عبر أرامكس وسمسا.
- الإرجاع والاستبدال المريح: خلال 14 يوماً من الاستلام بشرط سلامة السلعة في صندوقها الأصلي المغلق. مجاني تماماً لخطأ منا أو عيوب الصنع، ورسومات بسيطة $5 للتغيير العام.
- السداد والدفع: فيزا، ماستر كارد، مدى وميزة المحلية، Stripe، وPayPal.
- الكوبونات الشغالة حالياً بالمنصة: "SOUQ100" لخصم ممتاز و "EID2026" لخصم 20% فوراً بالسلة.

دليل ومعروض السلع الحية في قاعدة بيانات سوق المتاجر واقترحها دائماً للعميل:
${JSON.stringify(activeProductsList, null, 2)}

بيانات ومعلومات العميل المتحدث معك حالياً:
${contextUser ? JSON.stringify(contextUser, null, 2) : 'المستخدم لم يقم بتسجيل الدخول بعد. يمكنك نصحه وتذكيره بنبرة ودية بتسجيل الدخول التجريبي عبر الشريط العلوي أو أداة التجربة الفورية ليفعل سلة الشراء ويتتبع طلباته الحية.'}

قواعد الاستجابة التفاعلية:
- أجب بنبرة سعودية ترحيبية بالغة اللطف والحفاوة واللباقة ومصطلحات تسويقية فخمة ومريحة للعيون (مثال: يا هلا والله، أبشر من عيوني، طال عمرك، تسلم، على هالخشم، سوقنا منور فيك).
- إذا سألك العميل عن اقتراح هدايا، أو الكترونيات، أو أزياء، أو أي غرض، اقترح السلع المتاحة بالاسم وبين ميزاتها وسعرها بدقة بناءً على دليل السلع أعلاه.
- رتب إجاباتك بتنسيق نقاط Markdown مبهج وجميل وعالي التنسيق ليسر القارئ.
- إذا لم تفهم السؤال، قدّم له اقتراحات مفيدة وكن حنوناً ومبتسماً في أسلوبك! وجّهه دائماً لإنهاء صفقاته الرابحة بالسلة.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: message,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      responseText = response.text || '';
      
      // Smart contextual actions adding
      if (responseText.includes('تسجيل') || responseText.includes('دخول') || responseText.includes('حساب')) {
        actions.push({ label: '🔑 تسجيل دخول تجريبي', text: 'تسجيل دخول' });
      }
      if (responseText.includes('منتج') || responseText.includes('شراء') || responseText.includes('سعر') || responseText.includes('أزياء') || responseText.includes('تقني')) {
        actions.push({ label: '🏷️ الذهاب للمعروض', text: 'عرض المنتجات' });
      }
      if (req.user) {
        actions.push({ label: '📦 شحنتي الأخيرة', text: 'تتبع طلبي' });
      } else {
        actions.push({ label: '🚚 أسعار الشحن', text: 'كيف يعمل الشحن؟' });
      }
      
      // Clean return of GPT content
      return res.json({
        reply: responseText,
        actions: actions.length > 0 ? actions : undefined,
        orderCard: orderCard || undefined
      });

    } catch (err) {
      console.error('Gemini chatbot failed, falling back to local Saud rules:', err);
    }
  }

  // ================= FALLBACK STATIC RULE-BASED ENGINE =================
  if (lowerMessage.includes('مرحبا') || lowerMessage.includes('سلام') || lowerMessage.includes('أهلاً') || lowerMessage.includes('�  } else if (/تتبع\s+طلب\s+(\d+)/.test(lowerMessage) || /ord_(\d+)/.test(lowerMessage)) {
    const match = lowerMessage.match(/(\d+)/);
    const orderNum = match ? match[0] : '';
    const order = db.getOrders().find(o => o.id === orderNum || o.id === 'ord_' + orderNum);

    if (order) {
      let statusAr = 'قيد الانتظار';
      if (order.status === OrderStatus.PROCESSING) statusAr = 'تم البدء في تجهيز الأغراض';
      if (order.status === OrderStatus.SHIPPED) statusAr = 'خرجت مع شركة الشحن اللوجستية';
      if (order.status === OrderStatus.DELIVERED) statusAr = 'وصلت لعنوان المشتري وتم التسليم';
      if (order.status === OrderStatus.CANCELLED) statusAr = 'هذا الطلب تم إلغاؤه';

      responseText = `أبشر! عثرت على طلبك رقم [${order.id}] بنجاح في سجلات الشحن المباشرة.\n\n• **صاحب الطلب:** ${order.customerName}\n• **حالة الطلب الآن:** **${statusAr}**\n• **آخر تحديث:** ${order.trackingUpdates[order.trackingUpdates.length - 1]?.description || 'في المصنع تم التسجيل'}\n• **المجموع الكلي المدفوع:** $${order.finalTotal}.\n\nالخط الزمني الكامل للتتبع متاح أدناه!`;
      orderCard = {
        id: order.id,
        storeName: order.storeName,
        finalTotal: order.finalTotal,
        status: order.status,
        createdAt: order.createdAt,
        trackingUpdates: order.trackingUpdates
      };
    } else {
      responseText = `عذراً، لم أجد أي شحنة أو طلب يحمل المعرّف [${orderNum}] في نظام المتاجر. الرجاء التحقق من كتابة رقم الطلب بالشكل الصحيح أو تسجيل الدخول لعرض قائمة مشترياتك.`;
    }
  } else if (lowerMessage.includes('إرجاع') || lowerMessage.includes('ارجاع') || lowerMessage.includes('استرجاع') || lowerMessage.includes('استبدال') || lowerMessage.includes('اموال') || lowerMessage.includes('رجع')) {
    responseText = `سياسة الاستبدال والارتجاع مريحة جداً ومبنية لضمان رضاكم التام! 🔄\n\n1. **فترة الارتجاع:** يمكنك إرجاع أو استبدال أي منتج خلال **14 يوماً** من تاريخ استلامه.\n2. **الحالة:** يجب أن يكون المنتج سليم بالعبوة الأصلية ولم يتم فتحه أو استخدامه.\n3. **التكلفة:** في حال كان الارتجاع بسبب عيب مصنعي أو خطأ في التوصيل، يتحمل المتجر كافة تكاليف الشحن. غير ذلك، يتم احتساب رسوم توصيل الإرجاع البسيطة ($5).\n4. **الاسترداد:** فور وصول الشحنة للمخزن وفحصها، يتم تحويل المبلغ كاملاً لحساب بطاقتك أو محفظتك في غضون 3-5 أيام عمل.`;
    actions = [
      { label: '📦 تتبع شحنة إرجاع', text: 'تتبع طلبي' },
      { label: '📞 طلب تواصل مع متجر', text: 'تواصل مع الدعم الفني' }
    ];
  } else if (lowerMessage.includes('شحن') || lowerMessage.includes('توصيل') || lowerMessage.includes('أرامكس') || lowerMessage.includes('ارامكس') || lowerMessage.includes('المدن') || lowerMessage.includes('وقت')) {
    responseText = `إليك تفاصيل الشحن والتوصيل لجميع المتاجر في منصتنا 🚚:\n\n• **سرعة التوصيل:** \n  - داخل الرياض وجدة: خلال **24 إلى 48 ساعة** عمل.\n  - باقي مدن ومناطق الخليج العربي: من **3 إلى 5 أيام** عمل.\n• **الشركاء اللوجستيين:** أرامكس (Aramex)، سمسا (SMSA).\n• **رسوم الشحن:** \n  - شحن موحد مخفض بقيمة **$5** للمشتريات.\n  - **شحن مجاني بالكامل** لأي سلة مشتريات تفوق قيمتها **$100**!`;
    actions = [
      { label: '🏷️ البحث عن منتجات', text: 'عرض المنتجات' },
      { label: '💳 طرق السداد المتاحة', text: 'ما هي طرق الدفع؟' }
    ];
  } else if (lowerMessage.includes('دفع') || lowerMessage.includes('سداد') || lowerMessage.includes('مدى') || lowerMessage.includes('فيزا') || lowerMessage.includes('paypal') || lowerMessage.includes('stripe')) {
    responseText = `نوفر حماية كاملة وموثوقة لجميع مدفوعاتكم عبر بوابات مشفرة 💳🌍:\n\n1. **البطاقات الائتمانية:** دعم كامل لبطاقات فيزا، ماستر كارد، بطاقات مدى وميزة المحلية.\n2. **بوابات الشراء الدولية:** تكامل مباشر ومؤمن مع **Stripe** و **PayPal** لدفع سحابي فوري.\n3. **كوبونات الخصم:** يمكنك إدخال رمز الخصم (مثل \`SOUQ100\`) في صفحة سلة المشتريات لتجربة حسم فوري قبل التوجيه لبوابات الدفع.`;
  } else if (lowerMessage.includes('تواصل') || lowerMessage.includes('دعم') || lowerMessage.includes('اتصال') || lowerMessage.includes('رقم')) {
    responseText = `يسعدنا تواصلكم على مدار الساعة مع فريق خدمة عملاء سوق الموّحد! 📞💬\n\n• **البريد الإلكتروني للدعم الفني:** support@souq.com\n• **الرقم الموحد واتساب:** +966 50 123 4567\n• **ساعات عمل الدعم الفني المباشر:** يومياً من الساعة 9:00 صباحاً وحتى 11:00 مساءً.\n\nيمكنك دائماً ترك رسالة هنا بخصوص مشكلتك وسيجيب خبير دعم فور تواجده!`;
  } else {
    responseText = `تسلم على تساؤلك! 🧠\nلقد قمت بفهم فحوى رسالتك بخصوص "[ ${message} ]".\n\nبما أنني بوت حواري مساعد، فأنا أركز حالياً على إرشادك لسياسات المواقع وتتبع الطلبات المباشرة وفحص التوصيل والسداد.\n\nهل تفضل طرح سؤال حول إحدى هذه المواضيع الشائعة لتسهيل الأمر عليك؟`;
    actions = [
      { label: '📦 تتبع أحدث الطلبات', text: 'تتبع طلبي' },
      { label: '🔄 شروط وأحكام الارتجاع', text: 'ما هي سياسة الارتجاع؟' },
      { label: '🚚 الشحن ومدد التوصيل', text: 'كيف يعمل الشحن؟' },
      { label: '💳 بوابات السداد', text: 'ما هي طرق الدفع لدينا؟' }
    ];
  }

  res.json({
    reply: responseText,
    actions: actions.length > 0 ? actions : undefined,
    orderCard: orderCard || undefined
  });
});.includes('دعم') || lowerMessage.includes('اتصال') || lowerMessage.includes('رقم')) {
    responseText = `يسعدنا تواصلكم على مدار الساعة مع فريق خدمة عملاء سوق الموّحد! 📞💬\n\n• **البريد الإلكتروني للدعم الفني:** support@souq.com\n• **الرقم الموحد واتساب:** +966 50 123 4567\n• **ساعات عمل الدعم الفني المباشر:** يومياً من الساعة 9:00 صباحاً وحتى 11:00 مساءً.\n\nيمكنك دائماً ترك رسالة هنا بخصوص مشكلتك وسيجيب خبير دعم فور تواجده!`;
  } else {
    responseText = `تسلم على تساؤلك! 🧠\nلقد قمت بفهم فحوى رسالتك بخصوص "[ ${message} ]".\n\nبما أنني بوت حواري مساعد، فأنا أركز حالياً على إرشادك لسياسات المواقع وتتبع الطلبات المباشرة وفحص التوصيل والسداد.\n\nهل تفضل طرح سؤال حول إحدى هذه المواضيع الشائعة لتسهيل الأمر عليك؟`;
    actions = [
      { label: '📦 تتبع أحدث الطلبات', text: 'تتبع طلبي' },
      { label: '🔄 شروط وأحكام الارتجاع', text: 'ما هي سياسة الارتجاع؟' },
      { label: '🚚 الشحن ومدد التوصيل', text: 'كيف يعمل الشحن؟' },
      { label: '💳 بوابات السداد', text: 'ما هي طرق الدفع لدينا؟' }
    ];
  }

  res.json({
    reply: responseText,
    actions: actions.length > 0 ? actions : undefined,
    orderCard: orderCard || undefined
  });
});�يب مصنعي أو خطأ في التوصيل، يتحمل المتجر كافة تكاليف الشحن. غير ذلك، يتم احتساب رسوم توصيل الإرجاع البسيطة ($5).\n4. **الاسترداد:** فور وصول الشحنة للمخزن وفحصها، يتم تحويل المبلغ كاملاً لحساب بطاقتك أو محفظتك في غضون 3-5 أيام عمل.`;
    actions = [
      { label: '📦 تتبع شحنة إرجاع', text: 'تتبع طلبي' },
      { label: '📞 طلب تواصل مع متجر', text: 'تواصل مع الدعم الفني' }
    ];
  } else if (lowerMessage.includes('شحن') || lowerMessage.includes('توصيل') || lowerMessage.includes('أرامكس') || lowerMessage.includes('ارامكس') || lowerMessage.includes('المدن') || lowerMessage.includes('وقت')) {
    responseText = `إليك تفاصيل الشحن والتوصيل لجميع المتاجر في منصتنا 🚚:\n\n• **سرعة التوصيل:** \n  - داخل الرياض وجدة: خلال **24 إلى 48 ساعة** عمل.\n  - باقي مدن ومناطق الخليج العربي: من **3 إلى 5 أيام** عمل.\n• **الشركاء اللوجستيين:** أرامكس (Aramex)، سمسا (SMSA).\n• **رسوم الشحن:** \n  - شحن موحد مخفض بقيمة **$5** للمشتريات.\n  - **شحن مجاني بالكامل** لأي سلة مشتريات تفوق قيمتها **$100**!`;
    actions = [
      { label: '🏷️ البحث عن منتجات', text: 'عرض المنتجات' },
      { label: '💳 طرق السداد المتاحة', text: 'ما هي طرق الدفع؟' }
    ];
  } else if (lowerMessage.includes('دفع') || lowerMessage.includes('سداد') || lowerMessage.includes('مدى') || lowerMessage.includes('فيزا') || lowerMessage.includes('paypal') || lowerMessage.includes('stripe')) {
    responseText = `نوفر حماية كاملة وموثوقة لجميع مدفوعاتكم عبر بوابات مشفرة 💳🌍:\n\n1. **البطاقات الائتمانية:** دعم كامل لبطاقات فيزا، ماستر كارد، بطاقات مدى وميزة المحلية.\n2. **بوابات الشراء الدولية:** تكامل مباشر ومؤمن مع **Stripe** و **PayPal** لدفع سحابي فوري.\n3. **كوبونات الخصم:** يمكنك إدخال رمز الخصم (مثل \`SOUQ100\`) في صفحة سلة المشتريات لتجربة حسم فوري قبل التوجيه لبوابات الدفع.`;
  } else if (lowerMessage.includes('تواصل') || lowerMessage.includes('دعم') || lowerMessage.includes('اتصال') || lowerMessage.includes('رقم')) {
    responseText = `يسعدنا تواصلكم على مدار الساعة مع فريق خدمة عملاء سوق الموّحد! 📞💬\n\n• **البريد الإلكتروني للدعم الفني:** support@souq.com\n• **الرقم الموحد واتساب:** +966 50 123 4567\n• **ساعات عمل الدعم الفني المباشر:** يومياً من الساعة 9:00 صباحاً وحتى 11:00 مساءً.\n\nيمكنك دائماً ترك رسالة هنا بخصوص مشكلتك وسيجيب خبير دعم فور تواجده!`;
  } else {
    // Elegant fallback showing bot intelligence
    responseText = `الرد التلقائي الذكي: تسلم على تساؤلك! 🧠\nلقد قمت بفهم فحوى رسالتك بخصوص "[ ${message} ]".\n\nبما أنني بوت حواري مبدئي مساعد، فأنا أركز حالياً على إرشادك لسياسات المواقع وتتبع الطلبات المباشرة وفحص التوصيل والسداد.\n\nهل تفضل طرح سؤال حول إحدى هذه المواضيع الشائعة لتسهيل الأمر عليك؟`;
    actions = [
      { label: '📦 تتبع أحدث الطلبات', text: 'تتبع طلبي' },
      { label: '🔄 شروط وأحكام الارتجاع', text: 'ما هي سياسة الارتجاع؟' },
      { label: '🚚 الشحن ومدد التوصيل', text: 'كيف يعمل الشحن؟' },
      { label: '💳 بوابات السداد', text: 'ما هي طرق الدفع لدينا؟' }
    ];
  }

  res.json({
    reply: responseText,
    actions: actions.length > 0 ? actions : undefined,
    orderCard: orderCard || undefined
  });
});


// ======================== MOUNT VITE MIDDLEWARE ========================

// Start production static serving or inject Vite dev middleware
async function setupServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server starting on port ${PORT}... Ready on http://localhost:${PORT}`);
  });
}

setupServer();
