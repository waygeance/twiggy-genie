import { User, type IUser } from '@twiggy/models';
import { CITY_CENTERS, DomainError, checkPassword, hashPassword, normalizeCity, signToken } from '@twiggy/lib';

export function publicUser(u: IUser) {
  return {
    id: String(u._id),
    email: u.email,
    name: u.name,
    phone: u.phone ?? null,
    address: u.address,
    diet: u.diet,
    allergens: u.allergens,
    defaultBudget: u.defaultBudget,
  };
}

export function resolveAddress(a?: { line?: string; city: string; lat?: number; lng?: number }) {
  const city = normalizeCity(a?.city) ?? 'Bengaluru';
  const center = CITY_CENTERS[city] ?? CITY_CENTERS.Bengaluru!;
  return {
    line: a?.line || center.line,
    city,
    lat: a?.lat ?? center.lat,
    lng: a?.lng ?? center.lng,
  };
}

export async function signup(input: {
  email: string; password: string; name: string; phone?: string;
  address?: { line?: string; city: string; lat?: number; lng?: number };
  diet?: IUser['diet']; allergens?: string[]; defaultBudget?: number;
}) {
  const email = input.email.toLowerCase().trim();
  if (await User.exists({ email })) throw new DomainError('CONFLICT', 'An account with this email already exists', 409);
  const user = await User.create({
    email,
    passwordHash: await hashPassword(input.password),
    name: input.name,
    phone: input.phone,
    address: resolveAddress(input.address),
    diet: input.diet ?? 'nonveg',
    allergens: input.allergens ?? [],
    defaultBudget: input.defaultBudget ?? 1000,
  });
  const u = user.toObject() as IUser;
  return { token: signToken(u._id), user: publicUser(u) };
}

export async function login(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email.toLowerCase().trim() }).lean<IUser>();
  if (!user || !(await checkPassword(input.password, user.passwordHash))) {
    throw new DomainError('UNAUTHORIZED', 'Invalid email or password', 401);
  }
  return { token: signToken(user._id), user: publicUser(user) };
}

export async function updateProfile(userId: unknown, patch: Record<string, any>) {
  const $set: Record<string, unknown> = { ...patch };
  if (patch.address) $set.address = resolveAddress(patch.address);
  const user = await User.findByIdAndUpdate(userId, { $set }, { returnDocument: 'after', runValidators: true }).lean<IUser>();
  if (!user) throw new DomainError('NOT_FOUND', 'User not found', 404);
  return publicUser(user);
}
