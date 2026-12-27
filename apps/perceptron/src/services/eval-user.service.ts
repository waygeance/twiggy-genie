import { randomBytes } from 'node:crypto';
import { CITY_CENTERS, hashPassword, signToken } from '@twiggy/lib';
import { User } from '@twiggy/models';
import { z } from 'zod';

export const evalTokenSchema = z.object({
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).default('veg'),
  allergens: z.array(z.string()).default([]),
  city: z.string().default('Bengaluru'),
  budget: z.number().positive().default(500),
});

// Creates a fresh eval user at the city's centre and returns it with a bearer token.
export async function createEvalUser(input: z.input<typeof evalTokenSchema>) {
  const { diet, allergens, city, budget } = evalTokenSchema.parse(input);
  const centers = CITY_CENTERS as Record<string, { lat: number; lng: number }>;
  const cityKey = Object.keys(centers).find((c) => c.toLowerCase() === city.trim().toLowerCase()) ?? 'Bengaluru';
  const center = centers[cityKey] ?? Object.values(centers)[0]!;
  const id = randomBytes(6).toString('hex');
  const user = await User.create({
    email: `eval_${id}@eval.twiggy.local`,
    passwordHash: await hashPassword(randomBytes(16).toString('hex')),
    name: `Eval ${id}`,
    address: { line: `${cityKey} centre`, city: cityKey, lat: center.lat, lng: center.lng },
    diet,
    allergens: allergens.map((a) => a.trim().toLowerCase()).filter(Boolean),
    defaultBudget: budget,
    isEval: true,
  });
  return { user, token: signToken(String(user._id)) };
}
