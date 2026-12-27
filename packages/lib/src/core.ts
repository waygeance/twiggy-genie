import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'), quiet: true });

export const libEnv = {
  get DB_URL() { return process.env.DB_URL as string; },
  get DB_NAME() { return process.env.DB_NAME || 'twiggy'; },
  get JWT_SECRET() { return process.env.JWT_SECRET as string; },
  get JWT_EXPIRES_IN() { return process.env.JWT_EXPIRES_IN || '7d'; },
  get BCRYPT_SALT() { return Number(process.env.BCRYPT_SALT) || 10; },
  get CONFIRMATION_TTL_SECONDS() { return Number(process.env.CONFIRMATION_TTL_SECONDS) || 300; },
  get ORDER_SIM_STEP_SECONDS() { return Number(process.env.ORDER_SIM_STEP_SECONDS) || 20; },
};

// ---------- Errors ----------
export type DomainErrorCode =
  | 'NOT_FOUND' | 'FORBIDDEN_DISH' | 'RESTAURANT_CLOSED' | 'CART_RESTAURANT_MISMATCH' | 'CART_EMPTY'
  | 'CONFIRMATION_INVALID' | 'CONFIRMATION_EXPIRED' | 'CONFIRMATION_STALE' | 'HIGH_VALUE_NOT_ACKNOWLEDGED'
  | 'NOT_CANCELLABLE' | 'UNAUTHORIZED' | 'VALIDATION' | 'CONFLICT';

export class DomainError extends Error {
  code: DomainErrorCode;
  status: number;
  details?: unknown;
  constructor(code: DomainErrorCode, message: string, status = 400, details?: unknown) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function isDomainError(e: unknown): e is DomainError {
  return e instanceof DomainError || (typeof e === 'object' && e !== null && (e as any).name === 'DomainError');
}

// ---------- DB ----------
export async function connectDB(url: string = libEnv.DB_URL, dbName: string = libEnv.DB_NAME) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!url) throw new Error('DB_URL is not set');
  await mongoose.connect(url, { dbName });
  console.log(`MongoDB connected (db: ${dbName})`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

// ---------- Auth ----------
export function signToken(userId: string | { toString(): string }): string {
  return jwt.sign({ userId: String(userId) }, libEnv.JWT_SECRET, { expiresIn: libEnv.JWT_EXPIRES_IN as any });
}

export function verifyToken(token: string): { userId: string } {
  try {
    const payload = jwt.verify(token, libEnv.JWT_SECRET) as { userId?: string };
    if (!payload?.userId) throw new Error('bad payload');
    return { userId: payload.userId };
  } catch {
    throw new DomainError('UNAUTHORIZED', 'Invalid or expired token', 401);
  }
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, libEnv.BCRYPT_SALT);
}

export function checkPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ---------- Geo ----------
export const CITY_CENTERS: Record<string, { line: string; city: string; lat: number; lng: number }> = {
  Bengaluru: { line: 'MG Road', city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  Mumbai: { line: 'Bandra West', city: 'Mumbai', lat: 19.076, lng: 72.8777 },
  Delhi: { line: 'Connaught Place', city: 'Delhi', lat: 28.6139, lng: 77.209 },
  Hyderabad: { line: 'Banjara Hills', city: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  Chennai: { line: 'T Nagar', city: 'Chennai', lat: 13.0827, lng: 80.2707 },
  Pune: { line: 'Koregaon Park', city: 'Pune', lat: 18.5204, lng: 73.8567 },
};

export function normalizeCity(city?: string | null): string | undefined {
  if (!city) return undefined;
  const c = city.trim().toLowerCase();
  const aliases: Record<string, string> = { bangalore: 'Bengaluru', bombay: 'Mumbai', 'new delhi': 'Delhi', madras: 'Chennai' };
  if (aliases[c]) return aliases[c];
  return Object.keys(CITY_CENTERS).find((k) => k.toLowerCase() === c) ?? city.trim();
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
