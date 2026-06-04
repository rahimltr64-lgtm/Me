/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum UserRole {
  ADMIN = 'admin',
  SELLER = 'seller',
  CUSTOMER = 'customer'
}

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended'
}

export enum StoreStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected'
}

export enum OrderStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled'
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed'
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  balance?: number; // For seller earnings, etc.
}

export interface Store {
  id: string;
  name: string;
  sellerId: string;
  description: string;
  status: StoreStatus;
  createdAt: string;
  logo: string;
}

export interface Product {
  id: string;
  storeId: string;
  storeName?: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  price: number;
  discount: number; // percentage e.g., 10 for 10%
  sku: string;
  stock: number;
  isArchived: boolean;
  averageRating: number;
  reviewsCount: number;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  price: number; // price at time of purchase
  quantity: number;
  sku: string;
}

export interface TrackingUpdate {
  status: OrderStatus;
  timestamp: string;
  description: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  storeId: string;
  storeName: string;
  items: OrderItem[];
  total: number;
  discountAmount: number;
  finalTotal: number;
  status: OrderStatus;
  shippingAddress: {
    fullName: string;
    phone: string;
    city: string;
    addressLine: string;
  };
  paymentStatus: PaymentStatus;
  couponCode?: string;
  createdAt: string;
  trackingUpdates: TrackingUpdate[];
}

export interface Review {
  id: string;
  productId: string;
  customerId: string;
  customerName: string;
  rating: number; // 1-5
  comment: string;
  createdAt: string;
}

export interface Coupon {
  code: string;
  discountPercentage: number;
  expiryDate: string;
  isActive: boolean;
}
