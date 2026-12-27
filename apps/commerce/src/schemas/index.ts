import { z } from 'zod';

const diet = z.enum(['veg', 'jain', 'eggetarian', 'nonveg']);
const address = z.object({
  line: z.string().default(''),
  city: z.string().min(1),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export const signupSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
  name: z.string().min(1),
  phone: z.string().optional(),
  address: address.optional(),
  diet: diet.optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().positive().optional(),
});

export const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

export const profileSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().optional(),
  address: address.optional(),
  diet: diet.optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().positive().optional(),
});

export const addToCartSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  replace: z.boolean().optional(),
});

export const updateCartSchema = z.object({ dishId: z.string().min(1), quantity: z.number().int().min(0).max(50) });

export const placeOrderSchema = z.object({
  confirmationId: z.string().min(1),
  highValueAcknowledged: z.boolean().optional(),
});

export const searchQuerySchema = z.object({
  query: z.string().optional(),
  q: z.string().optional(),
  cuisine: z.string().optional(),
  vegOnly: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  maxPrice: z.coerce.number().optional(),
  minRating: z.coerce.number().optional(),
  maxEtaMinutes: z.coerce.number().optional(),
  spicyMin: z.coerce.number().optional(),
  city: z.string().optional(),
  limit: z.coerce.number().int().optional(),
});
