import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest, NextResponse } from 'next/server';
import { prisma } from './prisma';

export const ADMIN_SESSION_COOKIE_NAME = 'mcq_admin_session';
const ADMIN_SESSION_DURATION_MS = 1000 * 60 * 60 * 12;

export interface AdminSessionPayload {
  adminId: number;
  email: string;
  role: string;
  expiresAt: number;
  [key: string]: unknown;
}

function getSecretBytes() {
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.AUTH_SESSION_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'dev-only-auth-secret-change-me' : '');

  if (!secret) {
    throw new Error('AUTH_SESSION_SECRET is required in production.');
  }
  return new TextEncoder().encode(secret);
}

export async function createAdminSessionToken(admin: { id: number; email: string; role: string }) {
  const expiresAt = Date.now() + ADMIN_SESSION_DURATION_MS;
  return new SignJWT({ adminId: admin.id, email: admin.email, role: admin.role, expiresAt })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(new Date(expiresAt))
    .sign(getSecretBytes());
}

export async function verifyAdminSessionToken(token?: string | null): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretBytes(), { algorithms: ['HS256'] });
    if (
      typeof payload.adminId !== 'number' ||
      typeof payload.expiresAt !== 'number' ||
      payload.expiresAt <= Date.now()
    ) {
      return null;
    }
    return payload as unknown as AdminSessionPayload;
  } catch {
    return null;
  }
}

export async function getAdminFromRequest(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  const payload = await verifyAdminSessionToken(token);
  if (!payload) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: payload.adminId },
    select: { id: true, email: true, name: true, role: true },
  });
  return admin;
}

export async function setAdminSessionCookie(
  response: NextResponse,
  admin: { id: number; email: string; role: string }
) {
  const token = await createAdminSessionToken(admin);
  const payload = await verifyAdminSessionToken(token);
  response.cookies.set({
    name: ADMIN_SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: payload ? new Date(payload.expiresAt) : undefined,
  });
}

export function clearAdminSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: ADMIN_SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}
