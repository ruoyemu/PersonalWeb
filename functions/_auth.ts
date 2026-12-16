import { ADMIN_USER_ID, type AuthUser } from '../src/shared/auth';
import type { D1Database, Env } from './_types';

export { ADMIN_USER_ID };
export type { AuthUser };

export function getAdminUsername(env: Env): string {
  return (env.ADMIN_USERNAME || 'Elaina').trim();
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const SESSION_COOKIE = 'elaina_session';
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;
const PBKDF2_ITERATIONS = 100000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(new ArrayBuffer(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function randomToken(byteLen = 32): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function derivePasswordHex(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return toHex(new Uint8Array(derived));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(new ArrayBuffer(16));
  crypto.getRandomValues(salt);
  const hashHex = await derivePasswordHex(password, salt);
  return `${toHex(salt)}:${hashHex}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, hashHex] = parts;
  const candidate = await derivePasswordHex(password, fromHex(saltHex));
  return constantTimeEqual(candidate, hashHex);
}

export function readSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get('Cookie') || '';
  const pairs = cookieHeader.split(';');
  for (const part of pairs) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === SESSION_COOKIE) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookie(token: string, request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const secure = isHttps ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}${secure}`;
}

export function buildClearSessionCookie(request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const secure = isHttps ? '; Secure' : '';
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = randomToken(32);
  const now = Date.now();
  const expiresAt = now + SESSION_MAX_AGE_SEC * 1000;
  // Opportunistically prune expired sessions to keep the table lean
  try {
    await db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run();
  } catch (_) {}
  await db
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(token, userId, expiresAt)
    .run();
  return token;
}

export async function getSessionUser(request: Request, env: Env): Promise<AuthUser | null> {
  const db = env.DB;
  if (!db) return null;
  const token = readSessionToken(request);
  if (!token) return null;

  const session = await db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?')
    .bind(token)
    .first<{ user_id: string; expires_at: number }>();

  if (!session) return null;
  if (session.expires_at < Date.now()) {
    await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }

  if (session.user_id === ADMIN_USER_ID) {
    const adminName = getAdminUsername(env);
    return { id: ADMIN_USER_ID, username: adminName, nickname: adminName, role: 'admin' };
  }

  const row = await db
    .prepare('SELECT id, username, nickname FROM users WHERE id = ?')
    .bind(session.user_id)
    .first<{ id: string; username: string; nickname: string }>();

  if (!row) return null;
  return { id: row.id, username: row.username, nickname: row.nickname, role: 'user' };
}
