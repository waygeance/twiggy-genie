import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

export const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;
export type Diet = (typeof DIETS)[number];
export const VEG_TYPES = ['veg', 'egg', 'nonveg'] as const;
export type VegType = (typeof VEG_TYPES)[number];
export const ORDER_STATUSES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// ---------- User ----------
const addressSchema = new Schema(
  { line: { type: String, default: '' }, city: { type: String, default: 'Bengaluru' }, lat: { type: Number, default: 0 }, lng: { type: Number, default: 0 } },
  { _id: false },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true },
    phone: { type: String },
    address: { type: addressSchema, default: () => ({}) },
    diet: { type: String, enum: DIETS, default: 'nonveg' },
    allergens: { type: [String], default: [], set: (v: string[]) => (v ?? []).map((a) => String(a).toLowerCase().trim()) },
    defaultBudget: { type: Number, default: 1000 },
    isEval: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export interface Address { line: string; city: string; lat: number; lng: number }
export interface IUser {
  _id: mongoose.Types.ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  phone?: string;
  address: Address;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  isEval: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
export const User: Model<IUser> = (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>('User', userSchema);

// ---------- Restaurant ----------
const restaurantSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    city: { type: String, required: true, index: true },
    cuisine: { type: String, required: true },
    description: { type: String, default: '' },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    rating: { type: Number, default: 0 },
    openHours: { type: String, default: '' },
    isOpen: { type: Boolean, default: true },
    priceBand: { type: Number, default: 2 },
  },
  { timestamps: false, versionKey: false },
);
export interface IRestaurant {
  _id: string; name: string; city: string; cuisine: string; description: string;
  lat: number; lng: number; rating: number; openHours: string; isOpen: boolean; priceBand: number;
}
export const Restaurant: Model<IRestaurant> =
  (mongoose.models.Restaurant as Model<IRestaurant>) || mongoose.model<IRestaurant>('Restaurant', restaurantSchema);

// ---------- Dish ----------
const dishSchema = new Schema(
  {
    _id: { type: String, required: true },
    restaurantId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    vegType: { type: String, enum: VEG_TYPES, required: true },
    jainFriendly: { type: Boolean, default: false },
    spiceLevel: { type: Number, min: 1, max: 5, default: 1 },
    allergens: { type: [String], default: [] },
    price: { type: Number, required: true },
    prepMinutes: { type: Number, default: 15 },
    rating: { type: Number, default: 0 },
  },
  { versionKey: false },
);
export interface IDish {
  _id: string; restaurantId: string; name: string; vegType: VegType; jainFriendly: boolean;
  spiceLevel: number; allergens: string[]; price: number; prepMinutes: number; rating: number;
}
export const Dish: Model<IDish> = (mongoose.models.Dish as Model<IDish>) || mongoose.model<IDish>('Dish', dishSchema);

// ---------- Cart ----------
const cartItemSchema = new Schema(
  { dishId: { type: String, required: true }, name: String, price: Number, quantity: { type: Number, min: 1 } },
  { _id: false },
);
const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    restaurantId: { type: String, default: null },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);
export interface ICartItem { dishId: string; name: string; price: number; quantity: number }
export interface ICart {
  _id: mongoose.Types.ObjectId; userId: mongoose.Types.ObjectId; restaurantId: string | null; items: ICartItem[]; updatedAt?: Date;
}
export const Cart: Model<ICart> = (mongoose.models.Cart as Model<ICart>) || mongoose.model<ICart>('Cart', cartSchema);

// ---------- OrderConfirmation ----------
const confirmationSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cartHash: { type: String, required: true },
    total: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);
// Keep expired confirmations around for an hour so callers get CONFIRMATION_EXPIRED instead of INVALID.
confirmationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
export interface IOrderConfirmation {
  _id: string; userId: mongoose.Types.ObjectId; cartHash: string; total: number; expiresAt: Date; usedAt: Date | null;
}
export const OrderConfirmation: Model<IOrderConfirmation> =
  (mongoose.models.OrderConfirmation as Model<IOrderConfirmation>) ||
  mongoose.model<IOrderConfirmation>('OrderConfirmation', confirmationSchema);

// ---------- Order ----------
const orderSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurantId: { type: String, required: true },
    items: { type: [cartItemSchema], default: [] },
    subtotal: Number,
    deliveryFee: Number,
    total: Number,
    etaMinutes: Number,
    status: { type: String, enum: ORDER_STATUSES, default: 'PLACED', index: true },
    statusHistory: { type: [{ _id: false, status: { type: String, enum: ORDER_STATUSES }, at: Date }], default: [] },
    address: { type: addressSchema },
    placedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);
export interface IOrder {
  _id: string; userId: mongoose.Types.ObjectId; restaurantId: string; items: ICartItem[];
  subtotal: number; deliveryFee: number; total: number; etaMinutes: number; status: OrderStatus;
  statusHistory: { status: OrderStatus; at: Date }[]; address: Address; placedAt: Date;
}
export const Order: Model<IOrder> = (mongoose.models.Order as Model<IOrder>) || mongoose.model<IOrder>('Order', orderSchema);

// ---------- ChatSession ----------
const chatSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    messages: {
      type: [{ _id: false, role: String, content: String, toolCalls: Schema.Types.Mixed, createdAt: { type: Date, default: Date.now } }],
      default: [],
    },
  },
  { timestamps: true },
);
export interface IChatMessage { role: string; content: string; toolCalls?: unknown; createdAt?: Date }
export interface IChatSession { _id: mongoose.Types.ObjectId; userId: mongoose.Types.ObjectId; messages: IChatMessage[] }
export const ChatSession: Model<IChatSession> =
  (mongoose.models.ChatSession as Model<IChatSession>) || mongoose.model<IChatSession>('ChatSession', chatSessionSchema);

export type UserDoc = IUser;
export type RestaurantDoc = IRestaurant;
export type DishDoc = IDish;
export type CartDoc = ICart;
export type OrderDoc = IOrder;
export { mongoose };
export type { InferSchemaType };
