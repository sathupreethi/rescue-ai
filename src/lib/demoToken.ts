import crypto from 'crypto';
import type { UserProfile } from '../types/rescue.ts';

const DEMO_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DEMO_TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const DEMO_PREFIX = 'rescue_demo.';

export interface DemoTokenPayload {
  uid: string;
  email: string;
  name: string;
  role: UserProfile['role'];
  exp: number;
}

export function signDemoToken(payload: Omit<DemoTokenPayload, 'exp'>): string {
  const full: DemoTokenPayload = {
    ...payload,
    exp: Date.now() + DEMO_TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', DEMO_SECRET).update(body).digest('base64url');
  return `${DEMO_PREFIX}${body}.${sig}`;
}

export function verifyDemoToken(token: string): DemoTokenPayload | null {
  if (!token.startsWith(DEMO_PREFIX)) return null;
  const rest = token.slice(DEMO_PREFIX.length);
  const parts = rest.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', DEMO_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as DemoTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.uid) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
