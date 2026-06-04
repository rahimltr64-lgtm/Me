/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  User, UserRole, UserStatus,
  Store, StoreStatus,
  Product,
  Order, OrderStatus, PaymentStatus, TrackingUpdate,
  Review, Coupon
} from '../types.js';

// We'll store our simple JSON database in a file inside the root folder
const DB_FILE = path.join(process.cwd(), 'data', 'db.json');

// Interface representing the structure of our JSON database
interface DatabaseSchema {
  users: (User & { passwordHash: string })[];
  stores: Store[];
  products: Product[];
  orders: Order[];
  reviews: Review[];
  coupons: Coupon[];
  analytics: {
    visitors: number;
    dailyStats: { date: string; sales: number; visitors: number; ordersCount: number }[];
  };
}

// Utility to hash passwords using built-in crypto module
export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// Default pre-seeded data when the database is empty
const defaultData: DatabaseSchema = {
  users: [
    {
      id: 'usr_admin',
      email: 'admin@souq.com',
      passwordHash: hashPassword('admin123'),
      name: 'طارق الأدمين (Admin)',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'usr_seller1',
      email: 'seller1@souq.com',
      passwordHash: hashPassword('seller123'),
      name: 'أحمد للتقنيات (Tech Seller)',
      role: UserRole.SELLER,
      status: UserStatus.ACTIVE,
      createdAt: new Date(Date.now() - 25 * 24 * 3600 * 1000).toISOString(),
      balance: 4850,
    },
    {
      id: 'usr_seller2',
      email: 'seller2@souq.com',
      passwordHash: hashPassword('seller123'),
      name: 'مريم للأزياء (Fashion Seller)',
      role: UserRole.SELLER,
      status: UserStatus.ACTIVE,
      createdAt: new Date(Date.now() - 20 * 24 * 3600 * 1000).toISOString(),
      balance: 1200,
    },
    {
      id: 'usr_seller3',
      email: 'seller3@souq.com',
      passwordHash: hashPassword('seller123'),
      name: 'سعيد للمنزل (Home Seller)',
      role: UserRole.SELLER,
      status: UserStatus.ACTIVE,
      createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
      balance: 0,
    },
    {
      id: 'usr_customer',
      email: 'customer@souq.com',
      passwordHash: hashPassword('customer123'),
      name: 'خالد العميل (Customer)',
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
      createdAt: new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString(),
    }
  ],
  stores: [
    {
      id: 'str_tech',
      name: 'منطقة التقنية (Tech Zone)',
      sellerId: 'usr_seller1',
      description: 'متجر متخصص ببيع أحدث الأجهزة الذكية ومحلقات الحواسب والهواتف المحمولة.',
      status: StoreStatus.APPROVED,
      createdAt: new Date(Date.now() - 24 * 24 * 3600 * 1000).toISOString(),
      logo: 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=150&h=150&fit=crop&q=80',
    },
    {
      id: 'str_fashion',
      name: 'ساحة الموضة (Fashion Arena)',
      sellerId: 'usr_seller2',
      description: 'أرقى الملابس العصرية والحقائب والأحذية لجميع الأذواق.',
      status: StoreStatus.APPROVED,
      createdAt: new Date(Date.now() - 19 * 24 * 3600 * 1000).toISOString(),
      logo: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=150&h=150&fit=crop&q=80',
    },
    {
      id: 'str_home',
      name: 'محور المنزل (Home Hub)',
      sellerId: 'usr_seller3',
      description: 'مستلزمات الغرف والديكورات العصرية الحديثة وأواني المطبخ الأنيقة.',
      status: StoreStatus.PENDING, // Pending approval for admin demos
      createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
      logo: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=150&h=150&fit=crop&q=80',
    }
  ],
  products: [
    {
      id: 'prd_iphone',
      storeId: 'str_tech',
      name: 'آيفون 15 برو ماكس (iPhone 15 Pro Max)',
      description: 'هاتف ذكي بسعة تخزين 256 جيجابايت، كاميرا سينمائية فائقة الدقة، وشريحة A17 برو القوية.',
      category: 'إلكترونيات',
      images: [
        'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400&h=400&fit=crop&q=80',
        'https://images.unsplash.com/photo-1695048132924-d2eabfd3d5df?w=400&h=400&fit=crop&q=80'
      ],
      price: 1299,
      discount: 5,
      sku: 'SKU-IPH-15PM',
      stock: 12,
      isArchived: false,
      averageRating: 4.8,
      reviewsCount: 2,
      createdAt: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'prd_headphones',
      storeId: 'str_tech',
      name: 'سماعات بلوتوث عازلة للضوضاء (Wireless Headphones)',
      description: 'سماعات رأس لاسلكية فوق الأذن مع ميزة إلغاء الضوضاء الفعال وبطارية تدوم لـ 40 ساعة متواصلة.',
      category: 'إلكترونيات',
      images: [
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop&q=80'
      ],
      price: 199,
      discount: 15,
      sku: 'SKU-HD-ANC',
      stock: 35,
      isArchived: false,
      averageRating: 4.5,
      reviewsCount: 2,
      createdAt: new Date(Date.now() - 9 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'prd_smartwatch',
      storeId: 'str_tech',
      name: 'ساعة ذكية رياضية (Sports Smartwatch)',
      description: 'مقاومة للماء بعمق 50 متراً، مستشعر لنبضات القلب، تتبع النوم ونظام تحديد المواقع GPS.',
      category: 'إلكترونيات',
      images: [
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&h=400&fit=crop&q=80'
      ],
      price: 249,
      discount: 10,
      sku: 'SKU-SW-SPORT',
      stock: 25,
      isArchived: false,
      averageRating: 4.0,
      reviewsCount: 1,
      createdAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'prd_dress',
      storeId: 'str_fashion',
      name: 'فستان صيفي قطني أنيق',
      description: 'فستان مريح وخفيف مصنوع من القطن العضوي 100% بلون جذاب وتصميم عصري ملائم لجميع المناسبات.',
      category: 'أزياء',
      images: [
        'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&h=400&fit=crop&q=80'
      ],
      price: 89,
      discount: 20,
      sku: 'SKU-FASH-DRS',
      stock: 40,
      isArchived: false,
      averageRating: 4.7,
      reviewsCount: 3,
      createdAt: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'prd_backpack',
      storeId: 'str_fashion',
      name: 'حقيبة جلدية فاخرة للظهر',
      description: 'مناسبة للجامعة والعمل والرحلات اليومية، تتسع لجهاز محمول مقاس 15.6 بوصة ومصنوعة من الجلد المقاوم للماء.',
      category: 'أزياء',
      images: [
        'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400&h=400&fit=crop&q=80'
      ],
      price: 120,
      discount: 0,
      sku: 'SKU-FASH-BPK',
      stock: 15,
      isArchived: false,
      averageRating: 5.0,
      reviewsCount: 1,
      createdAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
    }
  ],
  orders: [
    {
      id: 'ord_1001',
      customerId: 'usr_customer',
      customerName: 'خالد العميل (Customer)',
      storeId: 'str_tech',
      storeName: 'منطقة التقنية (Tech Zone)',
      items: [
        {
          productId: 'prd_iphone',
          productName: 'آيفون 15 برو ماكس (iPhone 15 Pro Max)',
          productImage: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400&h=400&fit=crop&q=80',
          price: 1234, // Discounted from 1299
          quantity: 1,
          sku: 'SKU-IPH-15PM'
        },
        {
          productId: 'prd_headlines',
          productName: 'سماعات بلوتوث عازلة للضوضاء (Wireless Headphones)',
          productImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop&q=80',
          price: 169.15, // Discounted from 199
          quantity: 1,
          sku: 'SKU-HD-ANC'
        }
      ],
      total: 1403.15,
      discountAmount: 100, // Coupon discount
      finalTotal: 1303.15,
      status: OrderStatus.SHIPPED, // Already Shipped for track order simulation
      shippingAddress: {
        fullName: 'خالد العتيبي',
        phone: '0501234567',
        city: 'الرياض',
        addressLine: 'حي الياسمين، شارع العليا العام'
      },
      paymentStatus: PaymentStatus.PAID,
      couponCode: 'SOUQ100',
      createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
      trackingUpdates: [
        {
          status: OrderStatus.PENDING,
          timestamp: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
          description: 'تم تلقي الطلب بنجاح وهو تحت المراجعة من قبل المتجر.'
        },
        {
          status: OrderStatus.PROCESSING,
          timestamp: new Date(Date.now() - 2.5 * 24 * 3600 * 1000).toISOString(),
          description: 'يتم الآن تغليف المنتجات وتحضيرها للشحن.'
        },
        {
          status: OrderStatus.SHIPPED,
          timestamp: new Date(Date.now() - 1.5 * 24 * 3600 * 1000).toISOString(),
          description: 'تم تسليم الشحنة لشركة أرامكس للخدمات اللوجستية. رقم التتبع: ARAMEX98745'
        }
      ]
    },
    {
      id: 'ord_1002',
      customerId: 'usr_customer',
      customerName: 'خالد العميل (Customer)',
      storeId: 'str_fashion',
      storeName: 'ساحة الموضة (Fashion Arena)',
      items: [
        {
          productId: 'prd_dress',
          productName: 'فستان صيفي قطني أنيق',
          productImage: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&h=400&fit=crop&q=80',
          price: 71.20,
          quantity: 2,
          sku: 'SKU-FASH-DRS'
        }
      ],
      total: 142.40,
      discountAmount: 0,
      finalTotal: 142.40,
      status: OrderStatus.DELIVERED,
      shippingAddress: {
        fullName: 'خالد العتيبي',
        phone: '0501234567',
        city: 'الرياض',
        addressLine: 'حي الياسمين، شارع العليا العام'
      },
      paymentStatus: PaymentStatus.PAID,
      createdAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
      trackingUpdates: [
        {
          status: OrderStatus.PENDING,
          timestamp: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
          description: 'تم تلقي الطلب.'
        },
        {
          status: OrderStatus.DELIVERED,
          timestamp: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
          description: 'تم تسليم الشحنة إلى العنوان بنجاح.'
        }
      ]
    }
  ],
  reviews: [
    {
      id: 'rev_1',
      productId: 'prd_iphone',
      customerId: 'usr_customer',
      customerName: 'صالح العتيبي',
      rating: 5,
      comment: 'هاتف مذهل وسرعة تتبع وتنفيذ ممتازة من المتجر!',
      createdAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'rev_2',
      productId: 'prd_iphone',
      customerId: 'usr_customer',
      customerName: 'فارس المولد',
      rating: 4,
      comment: 'الجهاز ممتاز جداً، التوصيل تأخر يوماً واحداً فقط ولكن الخدمة جيدة.',
      createdAt: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'rev_3',
      productId: 'prd_headphones',
      customerId: 'usr_customer',
      customerName: 'منى العمري',
      rating: 5,
      comment: 'العزل رهيب ومريحة جداً للاذن في الاستخدام الطويل.',
      createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    }
  ],
  coupons: [
    {
      code: 'SOUQ100',
      discountPercentage: 10,
      expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
      isActive: true,
    },
    {
      code: 'EID2026',
      discountPercentage: 20,
      expiryDate: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString(),
      isActive: true,
    }
  ],
  analytics: {
    visitors: 342,
    dailyStats: [
      { date: '05/29', sales: 420, visitors: 80, ordersCount: 3 },
      { date: '05/30', sales: 650, visitors: 110, ordersCount: 5 },
      { date: '05/31', sales: 980, visitors: 150, ordersCount: 8 },
      { date: '06/01', sales: 1200, visitors: 140, ordersCount: 6 },
      { date: '06/02', sales: 1303, visitors: 165, ordersCount: 7 },
      { date: '06/03', sales: 1450, visitors: 180, ordersCount: 9 },
      { date: '06/04', sales: 1720, visitors: 210, ordersCount: 11 }
    ]
  }
};

// Internal Database Manager class to handle load/save safely
class SimpleDatabase {
  private data: DatabaseSchema | null = null;

  constructor() {
    this.ensureDirExists();
    this.load();
  }

  private ensureDirExists() {
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(fileContent);
      } else {
        this.data = defaultData;
        this.save();
      }
    } catch (e) {
      console.error('Error loading database file, fallback to in-memory', e);
      this.data = defaultData;
    }
  }

  private save() {
    try {
      if (this.data) {
        fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
      }
    } catch (e) {
      console.error('Failed to save to database file', e);
    }
  }

  // Database operations
  getUsers() {
    this.load();
    return this.data!.users;
  }

  getUserById(id: string) {
    this.load();
    return this.data!.users.find(u => u.id === id);
  }

  getUserByEmail(email: string) {
    this.load();
    return this.data!.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  createUser(user: User & { passwordHash: string }) {
    this.load();
    this.data!.users.push(user);
    this.save();
    return user;
  }

  updateUserStatus(id: string, status: UserStatus) {
    this.load();
    const user = this.data!.users.find(u => u.id === id);
    if (user) {
      user.status = status;
      this.save();
    }
    return user;
  }

  getStores() {
    this.load();
    return this.data!.stores;
  }

  getStoreById(id: string) {
    this.load();
    return this.data!.stores.find(s => s.id === id);
  }

  getStoreBySellerId(sellerId: string) {
    this.load();
    return this.data!.stores.find(s => s.sellerId === sellerId);
  }

  createStore(store: Store) {
    this.load();
    this.data!.stores.push(store);
    this.save();
    return store;
  }

  updateStoreStatus(id: string, status: StoreStatus) {
    this.load();
    const store = this.data!.stores.find(s => s.id === id);
    if (store) {
      store.status = status;
      this.save();
    }
    return store;
  }

  getProducts() {
    this.load();
    // Dynamically inject storeName for convinience
    const stores = this.getStores();
    return this.data!.products.map(p => {
      const store = stores.find(s => s.id === p.storeId);
      return {
        ...p,
        storeName: store ? store.name : 'Unknown Store'
      };
    });
  }

  getProductById(id: string) {
    const products = this.getProducts();
    return products.find(p => p.id === id);
  }

  createProduct(product: Product) {
    this.load();
    this.data!.products.push(product);
    this.save();
    return product;
  }

  updateProduct(id: string, updatedFields: Partial<Product>) {
    this.load();
    const productIndex = this.data!.products.findIndex(p => p.id === id);
    if (productIndex !== -1) {
      this.data!.products[productIndex] = {
        ...this.data!.products[productIndex],
        ...updatedFields
      } as Product;
      this.save();
      return this.data!.products[productIndex];
    }
    return null;
  }

  deleteProduct(id: string) {
    this.load();
    const lenBefore = this.data!.products.length;
    this.data!.products = this.data!.products.filter(p => p.id !== id);
    if (this.data!.products.length !== lenBefore) {
      this.save();
      return true;
    }
    return false;
  }

  getOrders() {
    this.load();
    return this.data!.orders;
  }

  getOrderById(id: string) {
    this.load();
    return this.data!.orders.find(o => o.id === id);
  }

  getOrdersByCustomerId(customerId: string) {
    this.load();
    return this.data!.orders.filter(o => o.customerId === customerId);
  }

  getOrdersByStoreId(storeId: string) {
    this.load();
    return this.data!.orders.filter(o => o.storeId === storeId);
  }

  createOrder(order: Order) {
    this.load();
    this.data!.orders.push(order);

    // Update balances and stock inventories
    const stores = this.getStores();
    const store = stores.find(s => s.id === order.storeId);
    if (store) {
      const seller = this.data!.users.find(u => u.id === store.sellerId);
      if (seller) {
        seller.balance = (seller.balance || 0) + order.finalTotal;
      }
    }

    // Deduct stock for items
    order.items.forEach(item => {
      const product = this.data!.products.find(p => p.id === item.productId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
      }
    });

    // Update dailyStats inside analytics
    const todayStr = new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' });
    const todayStat = this.data!.analytics.dailyStats.find(s => s.date === todayStr);

    if (todayStat) {
      todayStat.sales += order.finalTotal;
      todayStat.ordersCount += 1;
    } else {
      this.data!.analytics.dailyStats.push({
        date: todayStr,
        sales: order.finalTotal,
        visitors: Math.floor(Math.random() * 50) + 10,
        ordersCount: 1
      });
      // Keep only last 10 days
      if (this.data!.analytics.dailyStats.length > 10) {
        this.data!.analytics.dailyStats.shift();
      }
    }

    this.save();
    return order;
  }

  updateOrderStatus(id: string, status: OrderStatus, description: string) {
    this.load();
    const order = this.data!.orders.find(o => o.id === id);
    if (order) {
      order.status = status;
      order.trackingUpdates.push({
        status,
        timestamp: new Date().toISOString(),
        description
      });
      this.save();
    }
    return order;
  }

  getReviews() {
    this.load();
    return this.data!.reviews;
  }

  getReviewsByProductId(productId: string) {
    this.load();
    return this.data!.reviews.filter(r => r.productId === productId);
  }

  createReview(review: Review) {
    this.load();
    this.data!.reviews.push(review);

    // Recalculate average rating of product
    const product = this.data!.products.find(p => p.id === review.productId);
    if (product) {
      const productReviews = this.data!.reviews.filter(r => r.productId === review.productId);
      const totalRating = productReviews.reduce((sum, r) => sum + r.rating, 0);
      product.reviewsCount = productReviews.length;
      product.averageRating = Number((totalRating / productReviews.length).toFixed(1));
    }

    this.save();
    return review;
  }

  getCoupons() {
    this.load();
    return this.data!.coupons;
  }

  getCouponByCode(code: string) {
    this.load();
    return this.data!.coupons.find(c => c.code.toUpperCase() === code.toUpperCase() && c.isActive);
  }

  createCoupon(coupon: Coupon) {
    this.load();
    this.data!.coupons.push(coupon);
    this.save();
    return coupon;
  }

  getAnalytics() {
    this.load();
    return this.data!.analytics;
  }

  incrementVisitors() {
    this.load();
    this.data!.analytics.visitors += 1;
    
    // Add visitor stat for today
    const todayStr = new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' });
    const todayStat = this.data!.analytics.dailyStats.find(s => s.date === todayStr);
    if (todayStat) {
      todayStat.visitors += 1;
    }
    this.save();
  }
}

export const db = new SimpleDatabase();
