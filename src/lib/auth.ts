import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const SESSION_COOKIE_NAME = 'mcq_session';
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7;

interface SessionPayload {
  userId: string;
  deviceId?: string;
  expiresAt: number;
  [key: string]: unknown;
}

function getAuthSecret() {
  const secret = process.env.AUTH_SESSION_SECRET;

  if (secret) {
    return secret;
  }

  if (process.env.NODE_ENV !== 'production') {
    return 'dev-only-auth-secret-change-me';
  }

  throw new Error('AUTH_SESSION_SECRET is required in production.');
}

// Convert secret string to Uint8Array for jose
const getEncodedSecret = () => new TextEncoder().encode(getAuthSecret());

export async function createSessionToken(userId: string, deviceId?: string) {
  const expiresAt = Date.now() + SESSION_DURATION_MS;

  const jwt = await new SignJWT({ userId, deviceId, expiresAt })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(new Date(expiresAt))
    .sign(getEncodedSecret());

  return jwt;
}

export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getEncodedSecret(), {
      algorithms: ['HS256'],
    });

    if (!payload.userId || typeof payload.expiresAt !== 'number' || payload.expiresAt <= Date.now()) {
      return null;
    }

    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSessionFromToken(token?: string | null) {
  const payload = await verifySessionToken(token);

  if (!payload) return null;

  if (payload.deviceId) {
    try {
      const activeDevice = await prisma.device.findUnique({
        where: { deviceId: payload.deviceId },
        select: { userId: true },
      });

      if (!activeDevice || activeDevice.userId !== payload.userId) {
        return null;
      }
    } catch (error) {
      console.error('Session validation error:', error);
      return null;
    }
  }

  return payload;
}

export function getSessionFromRequest(request: NextRequest) {
  return getSessionFromToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
}

export async function getSignedInUserId(token?: string | null) {
  const session = await getSessionFromToken(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true },
  });
  return user?.id ?? null;
}

export async function setSessionCookie(response: NextResponse, userId: string, deviceId?: string) {
  const token = await createSessionToken(userId, deviceId);
  const payload = await verifySessionToken(token);

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: payload ? new Date(payload.expiresAt) : undefined,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export const publicUserSelect = {
  id: true,
  email: true,
  username: true,
  name: true,
  mobile: true,
  birthdate: true,
  gender: true,
  image: true,
  planType: true,
  level: true,
  xp: true,
  availableXp: true,
  totalEarnedXp: true,
  totalAssessedPenaltyXp: true,
  totalSpentXp: true,
  netXp: true,
  coins: true,
  streak: true,
  bestStreak: true,
  totalStudyDays: true,
  weeklyMocksCompleted: true,
  weeklyMocks80Plus: true,
  pendingCheatingViolations: true,
  createdAt: true,
  referredBy: true,
  examId: true,
  exams: true,
} as const;

// --- Reset Token Logic ---
export async function createResetToken(email: string) {
  const expiresAt = Date.now() + 1000 * 60 * 15; // 15 mins expiration
  const jwt = await new SignJWT({ email, expiresAt })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(new Date(expiresAt))
    .sign(getEncodedSecret());
    
  return jwt;
}

export async function verifyResetToken(token: string): Promise<string | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getEncodedSecret(), {
      algorithms: ['HS256'],
    });

    if (!payload.email || typeof payload.expiresAt !== 'number' || payload.expiresAt <= Date.now()) {
      return null;
    }

    return payload.email as string;
  } catch {
    return null;
  }
}
