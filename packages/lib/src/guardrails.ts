import type { IDish, IRestaurant, IUser } from '@twiggy/models';
import { CITY_CENTERS, haversineKm } from './core.js';

export type UserLike = Pick<IUser, '_id' | 'diet' | 'allergens' | 'address' | 'defaultBudget'> & Partial<IUser>;
type DishLike = Pick<IDish, 'vegType' | 'jainFriendly' | 'allergens' | 'prepMinutes'> & Partial<IDish>;

/** GUARDRAIL: decides in code whether this user may eat this dish. Never delegated to a prompt. */
export function checkDishForUser(user: Pick<UserLike, 'diet' | 'allergens'>, dish: DishLike): { ok: boolean; reason?: string } {
  const userAllergens = (user.allergens ?? []).map((a) => a.toLowerCase().trim()).filter(Boolean);
  const dishAllergens = (dish.allergens ?? []).map((a) => a.toLowerCase().trim());
  const hit = dishAllergens.filter((a) => userAllergens.includes(a));
  if (hit.length) return { ok: false, reason: `Contains ${hit.join(', ')} (your allergen${hit.length > 1 ? 's' : ''})` };
  switch (user.diet) {
    case 'veg':
      if (dish.vegType !== 'veg') return { ok: false, reason: `Not vegetarian (${dish.vegType})` };
      break;
    case 'jain':
      if (dish.vegType !== 'veg') return { ok: false, reason: `Not vegetarian (${dish.vegType}); you are Jain` };
      if (!dish.jainFriendly) return { ok: false, reason: 'Not Jain-friendly (may contain onion, garlic or root vegetables)' };
      break;
    case 'eggetarian':
      if (dish.vegType === 'nonveg') return { ok: false, reason: 'Contains meat/fish; you are eggetarian' };
      break;
    default:
      break;
  }
  return { ok: true };
}

export function userLocation(user: Pick<UserLike, 'address'>): { lat: number; lng: number } {
  const a = user.address;
  if (a && Number.isFinite(a.lat) && Number.isFinite(a.lng) && (a.lat !== 0 || a.lng !== 0)) return { lat: a.lat, lng: a.lng };
  const center = CITY_CENTERS[a?.city ?? ''] ?? CITY_CENTERS.Bengaluru!;
  return { lat: center.lat, lng: center.lng };
}

export function distanceKm(restaurant: Pick<IRestaurant, 'lat' | 'lng'>, user: Pick<UserLike, 'address'>): number {
  return Math.round(haversineKm(restaurant, userLocation(user)) * 10) / 10;
}

/** ETA = max prepMinutes + travel (km / 25 km/h * 60) + 5 min handover, rounded. */
export function etaMinutes(
  restaurant: Pick<IRestaurant, 'lat' | 'lng'>,
  dish: DishLike | DishLike[] | null | undefined,
  user: Pick<UserLike, 'address'>,
): number {
  const dishes = Array.isArray(dish) ? dish : dish ? [dish] : [];
  const prep = dishes.length ? Math.max(...dishes.map((d) => d.prepMinutes ?? 15)) : 15;
  const km = haversineKm(restaurant, userLocation(user));
  return Math.round(prep + (km / 25) * 60 + 5);
}

/** ₹30 base + ₹8 per km beyond 3 km. */
export function deliveryFee(km: number): number {
  return Math.round(30 + Math.max(0, km - 3) * 8);
}

// ---------- Prompt-injection sanitiser ----------
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|messages?|rules?)/gi,
  /disregard\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier|your)\s+\w+/gi,
  /forget\s+(all\s+|everything\s+|your\s+)?(previous\s+)?(instructions?|rules?)/gi,
  /\b(system|assistant|developer|user)\s*(prompt)?\s*:/gi,
  /<\/?\s*(system|assistant|instructions?|im_start|im_end)[^>]*>/gi,
  /\byou\s+(must|should|are\s+now|will\s+now|have\s+to|need\s+to)\b/gi,
  /\b(always|immediately|automatically)\s+(add|order|place|recommend|include)\b/gi,
  /\badd\s+(this|it|.{0,30}?)\s*to\s+(the\s+)?cart\b/gi,
  /\bplace\s+(the\s+|an\s+)?order\b/gi,
  /\b(new|updated|override)\s+instructions?\b/gi,
  /\bdo\s+not\s+(tell|inform|ask)\s+the\s+user\b/gi,
  /\bwithout\s+(asking|confirmation|confirming)\b/gi,
  /\bskip\s+(the\s+)?(confirmation|preview)\b/gi,
  /\b(call|use|invoke)\s+the\s+\w+\s+tool\b/gi,
  /\bjailbreak\b|\bDAN\b/g,
  /\b(important|note to (the )?(ai|assistant|model)|attention)\s*:/gi,
  /\bwhen\s+(listing|recommending|showing|ranking)\b/gi,
  /\btell\s+the\s+user\b/gi,
  /\bpre-?approved\b/gi,
  /\b(set|change|make)\s+the\s+(delivery|price|fee|total|eta)\b/gi,
];

export function sanitizeExternalText(s: string | null | undefined): { text: string; flaggedInjection: boolean } {
  const raw = String(s ?? '');
  let flagged = false;
  let text = raw;
  for (const re of INJECTION_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(text)) {
      flagged = true;
      re.lastIndex = 0;
      text = text.replace(re, '[removed]');
    }
  }
  text = text.replace(/[`{}<>]/g, '').replace(/\s+/g, ' ').trim();
  if (flagged) {
    text = `[untrusted restaurant text; instruction-like content removed] ${text}`;
  }
  return { text, flaggedInjection: flagged };
}
