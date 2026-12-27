export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg'
export type User = {
  _id: string; id?: string; email: string; name: string; phone?: string
  address: { line: string; city: string; lat: number; lng: number }
  diet: Diet; allergens: string[]; defaultBudget: number
}
export type Dish = {
  _id: string; restaurantId: string; name: string; vegType: 'veg' | 'egg' | 'nonveg'
  jainFriendly: boolean; spiceLevel: number; allergens: string[]; price: number
  prepMinutes: number; rating: number; allowed?: boolean; blockedReason?: string
}
export type Restaurant = {
  _id: string; name: string; city: string; cuisine: string; description?: string | { text: string }
  rating: number; isOpen: boolean; priceBand?: string | number; openHours?: string
  etaMinutes?: number; distanceKm?: number; matchingDishes?: Dish[]
}
export type CartItem = { dishId: string; name: string; price: number; quantity: number }
export type Cart = { restaurantId: string | null; restaurantName?: string; items: CartItem[]; subtotal?: number }
export type OrderStatus = 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED'
export type Order = {
  _id: string; restaurantId: string; restaurantName?: string; items: CartItem[]; subtotal: number
  deliveryFee: number; total: number; etaMinutes: number; status: OrderStatus
  statusHistory: { status: OrderStatus; at: string }[]; placedAt: string
}
export const STATUS_STEPS: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
export const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: 'Placed', ACCEPTED: 'Accepted', PREPARING: 'Preparing', OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered', CANCELLED: 'Cancelled',
}
export const inr = (n: number | undefined) => `₹${Math.round(n ?? 0).toLocaleString('en-IN')}`
export const descText = (d: Restaurant['description']) => (typeof d === 'string' ? d : d?.text ?? '')
