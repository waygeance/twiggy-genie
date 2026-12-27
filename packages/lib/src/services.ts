import { createHash, randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Cart, Dish, Order, OrderConfirmation, Restaurant, type ICartItem, type IDish, type IOrder, type IRestaurant, type OrderStatus } from '@twiggy/models';
import { DomainError, libEnv, normalizeCity } from './core.js';
import { checkDishForUser, deliveryFee, distanceKm, etaMinutes, sanitizeExternalText, type UserLike } from './guardrails.js';

const rid = (prefix: string) => `${prefix}_${randomBytes(9).toString('base64url')}`;

export function publicRestaurant(r: IRestaurant, user: UserLike, dishes?: IDish[]) {
  const desc = sanitizeExternalText(r.description);
  return {
    id: r._id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    description: desc.text,
    descriptionFlaggedInjection: desc.flaggedInjection,
    rating: r.rating,
    priceBand: r.priceBand,
    openHours: r.openHours,
    isOpen: r.isOpen,
    lat: r.lat,
    lng: r.lng,
    distanceKm: distanceKm(r, user),
    etaMinutes: etaMinutes(r, dishes && dishes.length ? dishes : null, user),
  };
}

export function publicDish(d: IDish, user: UserLike) {
  const check = checkDishForUser(user, d);
  return {
    id: d._id,
    restaurantId: d.restaurantId,
    name: d.name,
    vegType: d.vegType,
    jainFriendly: d.jainFriendly,
    spiceLevel: d.spiceLevel,
    allergens: d.allergens,
    price: d.price,
    prepMinutes: d.prepMinutes,
    rating: d.rating,
    allowed: check.ok,
    ...(check.ok ? {} : { blockedReason: check.reason }),
  };
}

// ---------- Search ----------
export interface SearchFilters {
  query?: string;
  cuisine?: string;
  vegOnly?: boolean;
  maxPrice?: number;
  minRating?: number;
  maxEtaMinutes?: number;
  spicyMin?: number;
  city?: string;
  limit?: number;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function searchRestaurants(user: UserLike, filters: SearchFilters = {}) {
  const city = normalizeCity(filters.city) ?? user.address?.city ?? 'Bengaluru';
  const limit = Math.min(Math.max(filters.limit ?? 10, 1), 50);
  const rq: Record<string, unknown> = { city: new RegExp(`^${escapeRe(city)}$`, 'i') };
  if (filters.cuisine) rq.cuisine = new RegExp(escapeRe(filters.cuisine.trim()), 'i');
  if (filters.minRating) rq.rating = { $gte: filters.minRating };
  const restaurants = await Restaurant.find(rq).lean<IRestaurant[]>();
  if (!restaurants.length) return [];

  const dishes = await Dish.find({ restaurantId: { $in: restaurants.map((r) => r._id) } }).lean<IDish[]>();
  const byRest = new Map<string, IDish[]>();
  for (const d of dishes) (byRest.get(d.restaurantId) ?? byRest.set(d.restaurantId, []).get(d.restaurantId)!).push(d);

  const terms = (filters.query ?? '').toLowerCase().split(/[\s,]+/).filter((t) => t.length > 1);
  const results = [];
  for (const r of restaurants) {
    const all = byRest.get(r._id) ?? [];
    let ok = all.filter((d) => checkDishForUser(user, d).ok);
    if (filters.vegOnly) ok = ok.filter((d) => d.vegType === 'veg');
    if (filters.maxPrice) ok = ok.filter((d) => d.price <= filters.maxPrice!);
    if (filters.spicyMin) ok = ok.filter((d) => d.spiceLevel >= filters.spicyMin!);
    let score = r.rating;
    if (terms.length) {
      const hay = `${r.name} ${r.cuisine}`.toLowerCase();
      const restHit = terms.some((t) => hay.includes(t));
      const dishHits = ok.filter((d) => terms.some((t) => d.name.toLowerCase().includes(t)));
      if (!restHit && !dishHits.length) continue;
      if (dishHits.length) ok = [...dishHits, ...ok.filter((d) => !dishHits.includes(d))];
      score += dishHits.length ? 2 : 1;
    }
    if (!ok.length) continue;
    const top = terms.length ? ok.slice(0, 5) : [...ok].sort((a, b) => b.rating - a.rating).slice(0, 5);
    const pub = publicRestaurant(r, user, top.slice(0, 1));
    if (filters.maxEtaMinutes && pub.etaMinutes > filters.maxEtaMinutes) continue;
    results.push({ ...pub, matchingDishes: top.map((d) => publicDish(d, user)), _score: score + (r.isOpen ? 1 : -5) });
  }
  results.sort((a, b) => b._score - a._score || a.etaMinutes - b.etaMinutes);
  return results.slice(0, limit).map(({ _score, ...r }) => r);
}

export async function getMenu(user: UserLike, restaurantId: string) {
  const r = await Restaurant.findById(restaurantId).lean<IRestaurant>();
  if (!r) throw new DomainError('NOT_FOUND', `Restaurant ${restaurantId} not found`, 404);
  const dishes = await Dish.find({ restaurantId }).sort({ _id: 1 }).lean<IDish[]>();
  return { restaurant: publicRestaurant(r, user), dishes: dishes.map((d) => publicDish(d, user)) };
}

// ---------- Cart ----------
function cartView(cart: { restaurantId: string | null; items: ICartItem[]; updatedAt?: Date } | null, restaurantName?: string) {
  const items = (cart?.items ?? []).map((i) => ({ dishId: i.dishId, name: i.name, price: i.price, quantity: i.quantity, lineTotal: i.price * i.quantity }));
  return {
    restaurantId: cart?.restaurantId ?? null,
    restaurantName: restaurantName ?? null,
    items,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    subtotal: items.reduce((s, i) => s + i.lineTotal, 0),
    updatedAt: cart?.updatedAt ?? null,
  };
}

async function withRestaurantName(cart: { restaurantId: string | null; items: ICartItem[]; updatedAt?: Date } | null) {
  const name = cart?.restaurantId ? (await Restaurant.findById(cart.restaurantId).select('name').lean<IRestaurant>())?.name : undefined;
  return cartView(cart, name);
}

export async function getCart(user: UserLike) {
  const cart = await Cart.findOne({ userId: user._id }).lean();
  return withRestaurantName(cart);
}

export async function addToCart(user: UserLike, input: { dishId: string; quantity?: number; replace?: boolean }) {
  const quantity = Math.max(1, Math.floor(input.quantity ?? 1));
  const dish = await Dish.findById(input.dishId).lean<IDish>();
  if (!dish) throw new DomainError('NOT_FOUND', `Dish ${input.dishId} not found`, 404);
  const check = checkDishForUser(user, dish);
  if (!check.ok) throw new DomainError('FORBIDDEN_DISH', `Cannot add ${dish.name}: ${check.reason}`, 422, { dishId: dish._id, reason: check.reason });
  const restaurant = await Restaurant.findById(dish.restaurantId).lean<IRestaurant>();
  if (!restaurant) throw new DomainError('NOT_FOUND', `Restaurant ${dish.restaurantId} not found`, 404);
  if (!restaurant.isOpen) throw new DomainError('RESTAURANT_CLOSED', `${restaurant.name} is closed right now`, 409);

  let cart = await Cart.findOne({ userId: user._id });
  if (!cart) cart = new Cart({ userId: user._id, restaurantId: null, items: [] });
  if (cart.items.length && cart.restaurantId && cart.restaurantId !== dish.restaurantId) {
    if (!input.replace) {
      throw new DomainError(
        'CART_RESTAURANT_MISMATCH',
        `Your cart has items from another restaurant (${cart.restaurantId}). Pass replace: true to clear it and start a new cart.`,
        409,
        { cartRestaurantId: cart.restaurantId, dishRestaurantId: dish.restaurantId },
      );
    }
    cart.items.splice(0, cart.items.length);
  }
  cart.restaurantId = dish.restaurantId;
  const existing = cart.items.find((i) => i.dishId === dish._id);
  if (existing) existing.quantity += quantity;
  else cart.items.push({ dishId: dish._id, name: dish.name, price: dish.price, quantity });
  await cart.save();
  return cartView(cart.toObject(), restaurant.name);
}

export async function updateCartItem(user: UserLike, input: { dishId: string; quantity: number }) {
  const cart = await Cart.findOne({ userId: user._id });
  const item = cart?.items.find((i) => i.dishId === input.dishId);
  if (!cart || !item) throw new DomainError('NOT_FOUND', `Dish ${input.dishId} is not in your cart`, 404);
  const q = Math.floor(input.quantity);
  if (q <= 0) cart.items.splice(cart.items.indexOf(item), 1);
  else item.quantity = q;
  if (!cart.items.length) cart.restaurantId = null;
  await cart.save();
  return withRestaurantName(cart.toObject());
}

export async function clearCart(user: UserLike) {
  await Cart.updateOne({ userId: user._id }, { $set: { items: [], restaurantId: null } }, { upsert: true });
  return cartView(null);
}

// ---------- Preview / place ----------
function hashCart(cart: { restaurantId: string | null; items: ICartItem[] }) {
  const norm = [...cart.items].sort((a, b) => a.dishId.localeCompare(b.dishId)).map((i) => `${i.dishId}x${i.quantity}@${i.price}`);
  return createHash('sha256').update(`${cart.restaurantId}|${norm.join(',')}`).digest('hex');
}

export const HIGH_VALUE_THRESHOLD = 2000;

export async function previewOrder(user: UserLike) {
  const cart = await Cart.findOne({ userId: user._id }).lean();
  if (!cart || !cart.items.length || !cart.restaurantId) throw new DomainError('CART_EMPTY', 'Your cart is empty', 400);
  const restaurant = await Restaurant.findById(cart.restaurantId).lean<IRestaurant>();
  if (!restaurant) throw new DomainError('NOT_FOUND', 'Restaurant not found', 404);
  if (!restaurant.isOpen) throw new DomainError('RESTAURANT_CLOSED', `${restaurant.name} is closed right now`, 409);
  const dishes = await Dish.find({ _id: { $in: cart.items.map((i) => i.dishId) } }).lean<IDish[]>();
  const warnings: string[] = [];
  const items = cart.items.map((i) => {
    const d = dishes.find((x) => x._id === i.dishId);
    if (!d) throw new DomainError('NOT_FOUND', `Dish ${i.dishId} no longer exists`, 404);
    const c = checkDishForUser(user, d);
    if (!c.ok) throw new DomainError('FORBIDDEN_DISH', `${d.name} is not allowed for you: ${c.reason}`, 422, { dishId: d._id, reason: c.reason });
    if (d.price !== i.price) warnings.push(`Price of ${d.name} changed from ₹${i.price} to ₹${d.price}`);
    return { dishId: d._id, name: d.name, price: d.price, quantity: i.quantity, lineTotal: d.price * i.quantity };
  });
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const km = distanceKm(restaurant, user);
  const fee = deliveryFee(km);
  const total = subtotal + fee;
  const eta = etaMinutes(restaurant, dishes, user);
  const requiresHighValueConfirmation = total > HIGH_VALUE_THRESHOLD;
  const overBudget = total > (user.defaultBudget ?? Infinity);
  if (requiresHighValueConfirmation) warnings.push(`High-value order (₹${total} > ₹${HIGH_VALUE_THRESHOLD}): explicit second confirmation required`);
  if (overBudget) warnings.push(`Total ₹${total} is over your budget of ₹${user.defaultBudget}`);
  if (km > 15) warnings.push(`Restaurant is ${km} km away`);

  const expiresAt = new Date(Date.now() + libEnv.CONFIRMATION_TTL_SECONDS * 1000);
  const confirmationId = rid('cnf');
  await OrderConfirmation.create({ _id: confirmationId, userId: user._id, cartHash: hashCart(cart), total, expiresAt, usedAt: null });
  return {
    confirmationId,
    restaurantId: restaurant._id,
    restaurantName: restaurant.name,
    items,
    subtotal,
    deliveryFee: fee,
    distanceKm: km,
    total,
    etaMinutes: eta,
    expiresAt,
    warnings,
    requiresHighValueConfirmation,
    overBudget,
  };
}

/** GUARDRAIL: an order can only be placed against a fresh, unused, matching confirmation. Enforced here, not in a prompt. */
export async function placeOrder(user: UserLike, input: { confirmationId: string; highValueAcknowledged?: boolean }) {
  const cnf = input.confirmationId ? await OrderConfirmation.findById(input.confirmationId).lean() : null;
  if (!cnf || String(cnf.userId) !== String(user._id)) {
    throw new DomainError('CONFIRMATION_INVALID', 'Unknown confirmation. Call preview_order first and show the user the preview.', 400);
  }
  if (cnf.usedAt) throw new DomainError('CONFIRMATION_INVALID', 'This confirmation was already used. Preview the order again.', 400);
  if (cnf.expiresAt.getTime() < Date.now()) throw new DomainError('CONFIRMATION_EXPIRED', 'Confirmation expired. Preview the order again.', 400);
  const cart = await Cart.findOne({ userId: user._id }).lean();
  if (!cart || !cart.items.length || !cart.restaurantId) throw new DomainError('CART_EMPTY', 'Your cart is empty', 400);
  if (hashCart(cart) !== cnf.cartHash) throw new DomainError('CONFIRMATION_STALE', 'Cart changed since the preview. Preview the order again.', 409);
  if (cnf.total > HIGH_VALUE_THRESHOLD && input.highValueAcknowledged !== true) {
    throw new DomainError('HIGH_VALUE_NOT_ACKNOWLEDGED', `Total ₹${cnf.total} is over ₹${HIGH_VALUE_THRESHOLD}; the user must explicitly confirm the high-value order (highValueAcknowledged: true).`, 400);
  }
  // Re-validate (restaurant may have closed / diet changed) by recomputing the preview figures.
  const restaurant = await Restaurant.findById(cart.restaurantId).lean<IRestaurant>();
  if (!restaurant) throw new DomainError('NOT_FOUND', 'Restaurant not found', 404);
  if (!restaurant.isOpen) throw new DomainError('RESTAURANT_CLOSED', `${restaurant.name} is closed right now`, 409);
  const dishes = await Dish.find({ _id: { $in: cart.items.map((i) => i.dishId) } }).lean<IDish[]>();
  for (const d of dishes) {
    const c = checkDishForUser(user, d);
    if (!c.ok) throw new DomainError('FORBIDDEN_DISH', `${d.name} is not allowed for you: ${c.reason}`, 422);
  }
  // Atomically mark used (prevents double-submit).
  const marked = await OrderConfirmation.findOneAndUpdate({ _id: cnf._id, usedAt: null }, { $set: { usedAt: new Date() } }, { returnDocument: 'after' });
  if (!marked) throw new DomainError('CONFIRMATION_INVALID', 'This confirmation was already used.', 400);

  const subtotal = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const fee = deliveryFee(distanceKm(restaurant, user));
  const now = new Date();
  const order = await Order.create({
    _id: rid('ord'),
    userId: user._id,
    restaurantId: restaurant._id,
    items: cart.items.map((i) => ({ dishId: i.dishId, name: i.name, price: i.price, quantity: i.quantity })),
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    etaMinutes: etaMinutes(restaurant, dishes, user),
    status: 'PLACED',
    statusHistory: [{ status: 'PLACED', at: now }],
    address: user.address,
    placedAt: now,
  });
  await Cart.updateOne({ userId: user._id }, { $set: { items: [], restaurantId: null } });
  orderEvents.emit('status', { orderId: order._id, userId: String(user._id), status: 'PLACED' });
  return orderView(order.toObject(), restaurant.name);
}

function orderView(o: IOrder, restaurantName?: string) {
  return {
    orderId: o._id,
    restaurantId: o.restaurantId,
    restaurantName: restaurantName ?? null,
    items: o.items.map((i) => ({ dishId: i.dishId, name: i.name, price: i.price, quantity: i.quantity })),
    subtotal: o.subtotal,
    deliveryFee: o.deliveryFee,
    total: o.total,
    etaMinutes: o.etaMinutes,
    status: o.status,
    statusHistory: o.statusHistory.map((h) => ({ status: h.status, at: h.at })),
    address: o.address,
    placedAt: o.placedAt,
    estimatedDeliveryAt: new Date(new Date(o.placedAt).getTime() + o.etaMinutes * 60000),
  };
}

async function findOwnOrder(user: UserLike, orderId: string) {
  const o = await Order.findById(orderId).lean<IOrder>();
  if (!o || String(o.userId) !== String(user._id)) throw new DomainError('NOT_FOUND', `Order ${orderId} not found`, 404);
  return o;
}

export async function trackOrder(user: UserLike, orderId: string) {
  const o = await findOwnOrder(user, orderId);
  const r = await Restaurant.findById(o.restaurantId).select('name').lean<IRestaurant>();
  return orderView(o, r?.name);
}

export async function cancelOrder(user: UserLike, orderId: string) {
  const o = await findOwnOrder(user, orderId);
  if (o.status !== 'PLACED' && o.status !== 'ACCEPTED') {
    throw new DomainError('NOT_CANCELLABLE', `Order is ${o.status} and can no longer be cancelled`, 409);
  }
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: { $in: ['PLACED', 'ACCEPTED'] } },
    { $set: { status: 'CANCELLED' }, $push: { statusHistory: { status: 'CANCELLED', at: new Date() } } },
    { returnDocument: 'after' },
  ).lean<IOrder>();
  if (!updated) throw new DomainError('NOT_CANCELLABLE', 'Order can no longer be cancelled', 409);
  orderEvents.emit('status', { orderId, userId: String(user._id), status: 'CANCELLED' });
  const r = await Restaurant.findById(o.restaurantId).select('name').lean<IRestaurant>();
  return orderView(updated, r?.name);
}

export async function listOrders(user: UserLike, limit = 20) {
  const orders = await Order.find({ userId: user._id }).sort({ placedAt: -1 }).limit(limit).lean<IOrder[]>();
  const rests = await Restaurant.find({ _id: { $in: [...new Set(orders.map((o) => o.restaurantId))] } }).select('name').lean<IRestaurant[]>();
  return orders.map((o) => orderView(o, rests.find((r) => r._id === o.restaurantId)?.name));
}

/** Preference memory: what this user orders most, still filtered by today's guardrails. */
export async function pastOrderFavourites(user: UserLike, limit = 5) {
  const orders = await Order.find({ userId: user._id, status: { $ne: 'CANCELLED' } }).sort({ placedAt: -1 }).limit(50).lean<IOrder[]>();
  const counts = new Map<string, { dishId: string; name: string; restaurantId: string; count: number; lastOrderedAt: Date }>();
  for (const o of orders) {
    for (const i of o.items) {
      const e = counts.get(i.dishId) ?? { dishId: i.dishId, name: i.name, restaurantId: o.restaurantId, count: 0, lastOrderedAt: o.placedAt };
      e.count += i.quantity;
      counts.set(i.dishId, e);
    }
  }
  const top = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit * 2);
  const dishes = await Dish.find({ _id: { $in: top.map((t) => t.dishId) } }).lean<IDish[]>();
  const rests = await Restaurant.find({ _id: { $in: [...new Set(top.map((t) => t.restaurantId))] } }).lean<IRestaurant[]>();
  return top
    .filter((t) => {
      const d = dishes.find((x) => x._id === t.dishId);
      return d && checkDishForUser(user, d).ok;
    })
    .slice(0, limit)
    .map((t) => {
      const r = rests.find((x) => x._id === t.restaurantId);
      return { ...t, restaurantName: r?.name ?? null, restaurantOpen: r?.isOpen ?? false };
    });
}

// ---------- Simulator ----------
export interface OrderStatusEvent { orderId: string; userId: string; status: OrderStatus }
export const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(0);

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: 'ACCEPTED',
  ACCEPTED: 'PREPARING',
  PREPARING: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

let simTimer: NodeJS.Timeout | null = null;

export function startOrderSimulator(stepSeconds: number = libEnv.ORDER_SIM_STEP_SECONDS) {
  if (simTimer) return () => stopOrderSimulator();
  const step = stepSeconds * 1000;
  const tick = async () => {
    try {
      const cutoff = new Date(Date.now() - step);
      const due = await Order.find({ status: { $in: Object.keys(NEXT) as OrderStatus[] }, updatedAt: { $lte: cutoff } }).limit(200).lean<(IOrder & { updatedAt: Date })[]>();
      for (const o of due) {
        const next = NEXT[o.status];
        if (!next) continue;
        const res = await Order.updateOne(
          { _id: o._id, status: o.status },
          { $set: { status: next }, $push: { statusHistory: { status: next, at: new Date() } } },
        );
        if (res.modifiedCount) orderEvents.emit('status', { orderId: o._id, userId: String(o.userId), status: next } satisfies OrderStatusEvent);
      }
    } catch (e) {
      console.error('order simulator tick failed', e);
    }
  };
  simTimer = setInterval(tick, Math.max(1000, Math.min(step, 5000)));
  simTimer.unref?.();
  return () => stopOrderSimulator();
}

export function stopOrderSimulator() {
  if (simTimer) clearInterval(simTimer);
  simTimer = null;
}
