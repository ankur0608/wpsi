import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest, publicUserSelect, clearSessionCookie } from '@/lib/auth';
import { lockUserAndEnsureWallet } from '@/lib/rewards-engine';

import { computeUserPlans } from '@/lib/user-plans';
import { getOwnedFullSubjectIds } from '@/lib/subject-access';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      const response = NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
      clearSessionCookie(response);
      return response;
    }

    let user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: publicUserSelect,
    });

    if (!user) {
      const response = NextResponse.json(
        { error: 'User not found' },
        { status: 401 }
      );
      clearSessionCookie(response);
      return response;
    }

    if (
      user.xp > 0 &&
      user.totalEarnedXp === 0 &&
      user.totalAssessedPenaltyXp === 0 &&
      user.totalSpentXp === 0 &&
      user.availableXp === 0
    ) {
      await prisma.$transaction(async (tx) => {
        await lockUserAndEnsureWallet(tx, user!.id);
      });
      user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: publicUserSelect,
      });
      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }
    }

    const [finalUser, purchasedSubjectIds] = await Promise.all([
      computeUserPlans(user),
      getOwnedFullSubjectIds(user.id),
    ]);

    return NextResponse.json({ data: { ...finalUser, purchasedSubjectIds } }, { status: 200 });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user profile' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      const response = NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
      clearSessionCookie(response);
      return response;
    }

    const body = await request.json();
    // Never accept client-supplied xp, coins, streak, or level
    const { name, username, email, mobile, birthdate, gender, examId } = body;
    const normalizedName = typeof name === 'string' ? name.trim() : undefined;
    const normalizedUsername = typeof username === 'string' ? username.trim().toLowerCase() : undefined;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : undefined;
    const normalizedMobile = typeof mobile === 'string' ? mobile.trim() : undefined;

    if (normalizedUsername) {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(normalizedUsername)) {
        return NextResponse.json(
          { error: 'Username must be 3-20 characters long and contain only letters, numbers, and underscores.' },
          { status: 400 }
        );
      }

      const existingUserWithUsername = await prisma.user.findUnique({
        where: { username: normalizedUsername },
        select: { id: true },
      });

      if (existingUserWithUsername && existingUserWithUsername.id !== session.userId) {
        return NextResponse.json(
          { error: 'Username is already taken' },
          { status: 409 }
        );
      }
    }

    if (email !== undefined && !normalizedEmail) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    if (normalizedEmail) {
      const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });

      if (existingUser && existingUser.id !== session.userId) {
        return NextResponse.json(
          { error: 'Email is already in use' },
          { status: 409 }
        );
      }
    }

    if (normalizedMobile) {
      const existingUserWithMobile = await prisma.user.findUnique({
        where: { mobile: normalizedMobile },
        select: { id: true },
      });

      if (existingUserWithMobile && existingUserWithMobile.id !== session.userId) {
        return NextResponse.json(
          { error: 'Mobile number is already in use' },
          { status: 409 }
        );
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.userId },
      data: {
        ...(name !== undefined ? { name: normalizedName || null } : {}),
        ...(username !== undefined ? { username: normalizedUsername || null } : {}),
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        ...(normalizedMobile ? { mobile: normalizedMobile } : {}),
        ...(birthdate !== undefined ? { birthdate: birthdate ? new Date(birthdate) : null } : {}),
        ...(gender !== undefined ? { gender: gender || null } : {}),
        ...(examId !== undefined && { 
          examId,
          exams: {
            connect: { id: examId }
          }
        }),
      },
      select: publicUserSelect,
    });

    const [finalUser, purchasedSubjectIds] = await Promise.all([
      computeUserPlans(updatedUser),
      getOwnedFullSubjectIds(updatedUser.id),
    ]);

    return NextResponse.json({ data: { ...finalUser, purchasedSubjectIds } }, { status: 200 });
  } catch (error) {
    console.error('Error updating user profile:', error);
    return NextResponse.json(
      { error: 'Failed to update user profile' },
      { status: 500 }
    );
  }
}
