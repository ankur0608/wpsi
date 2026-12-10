import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { getISTDateKey, shiftISTDateKey } from '@/lib/ist';

const LEADERBOARD_LIMIT = 30;

type LeaderboardUser = {
  id: string;
  name: string | null;
  username: string | null;
  xp: number;
  level: number;
  streak: number;
  image: string | null;
  planType: string;
};

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const timeframe = request.nextUrl.searchParams.get('timeframe') || 'allTime';
    const examId = request.nextUrl.searchParams.get('examId');

    const userWhereClause = examId ? { examId } : {};
    const totalUsers = await prisma.user.count({ where: userWhereClause });

    let topUsers: LeaderboardUser[];
    let userRank: number | null = null;
    let userStats: (LeaderboardUser & { netXp: number }) | null = null;

    if (timeframe === 'allTime') {
      // Match the rewards wallet's legacy balance check without modifying user data.
      const rankedUsers = await prisma.$queryRaw<(LeaderboardUser & { rank: number })[]>`
        WITH scores AS (
          SELECT u.id, u.name, u.username, u.level, u.streak, u.image, u."planType",
            CASE WHEN u.xp > 0
              AND u."netXp" = 0
              AND u."totalEarnedXp" = 0
              AND u."totalAssessedPenaltyXp" = 0
              AND u."totalSpentXp" = 0
              AND u."availableXp" = 0
              AND NOT EXISTS (SELECT 1 FROM "XpLedger" l WHERE l."userId" = u.id)
              THEN u.xp
              ELSE u."netXp"
            END AS xp
          FROM "User" u
          ${examId ? Prisma.sql`WHERE u."examId" = ${examId}` : Prisma.empty}
        ), standings AS (
          SELECT scores.*, ROW_NUMBER() OVER (ORDER BY xp DESC, id)::integer AS rank
          FROM scores
        )
        SELECT * FROM standings
        WHERE rank <= ${LEADERBOARD_LIMIT} OR id = ${session?.userId ?? null}
        ORDER BY rank
      `;

      topUsers = rankedUsers.slice(0, LEADERBOARD_LIMIT);
      const currentUser = rankedUsers.find((user) => user.id === session?.userId);
      if (currentUser) {
        const { rank, ...stats } = currentUser;
        userRank = rank;
        userStats = { ...stats, netXp: stats.xp };
      }
    } else {
      const todayIST = getISTDateKey();
      const cutoffIST = shiftISTDateKey(todayIST, timeframe === 'weekly' ? -6 : -29);
      const cutoffDate = new Date(Date.now() - (timeframe === 'weekly' ? 7 : 30) * 86400000);

      // Compute merit XP gain/loss from immutable ledger (excluding store purchases)
      const ledgerRows = await prisma.xpLedger.findMany({
        where: {
          type: { in: ['reward', 'penalty'] },
          OR: [
            { istDate: { gte: cutoffIST } },
            { istDate: null, occurredAt: { gte: cutoffDate } },
          ],
          ...(examId ? { user: { examId } } : {}),
        },
        select: { userId: true, type: true, earnedXp: true, assessedPenaltyXp: true },
      });

      const userXPMap: Record<string, number> = {};
      for (const row of ledgerRows) {
        const delta = row.type === 'reward' ? row.earnedXp : -row.assessedPenaltyXp;
        userXPMap[row.userId] = (userXPMap[row.userId] || 0) + delta;
      }

      const sortedUsers = Object.entries(userXPMap)
        .sort(([, xpA], [, xpB]) => xpB - xpA)
        .slice(0, LEADERBOARD_LIMIT);

      const userIds = sortedUsers.map(([id]) => id);
      const usersData = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: {
          id: true,
          name: true,
          username: true,
          level: true,
          streak: true,
          image: true,
          planType: true,
        },
      });
      const usersMap = new Map(usersData.map((u) => [u.id, u]));

      topUsers = sortedUsers.map(([userId, xp]) => {
        const u = usersMap.get(userId);
        return {
          id: userId,
          name: u?.name || 'Aspirant',
          username: u?.username || null,
          xp: Math.round(xp),
          level: u?.level || 1,
          streak: u?.streak || 0,
          image: u?.image || null,
          planType: u?.planType || 'free',
        };
      });

      if (session) {
        const currentUser = await prisma.user.findUnique({
          where: { id: session.userId },
          select: {
            id: true,
            name: true,
            username: true,
            netXp: true,
            xp: true,
            level: true,
            streak: true,
            image: true,
            planType: true,
          },
        });

        if (currentUser) {
          const myRows = await prisma.xpLedger.findMany({
            where: {
              userId: session.userId,
              type: { in: ['reward', 'penalty'] },
              OR: [
                { istDate: { gte: cutoffIST } },
                { istDate: null, occurredAt: { gte: cutoffDate } },
              ],
            },
            select: { type: true, earnedXp: true, assessedPenaltyXp: true },
          });

          const myXP = myRows.reduce(
            (sum, row) => sum + (row.type === 'reward' ? row.earnedXp : -row.assessedPenaltyXp),
            0
          );

          const idx = topUsers.findIndex((u) => u.id === session.userId);
          userRank = idx !== -1 ? idx + 1 : null;
          const effectiveNetXp = currentUser.netXp !== 0 ? currentUser.netXp : currentUser.xp;
          userStats = { ...currentUser, xp: Math.round(myXP), netXp: effectiveNetXp };
        }
      }
    }

    const leaderboardData = topUsers.map((u, index) => {
      const name = u.name && u.name.trim().length > 0 ? u.name.trim() : 'Aspirant';
      const avatar = name.substring(0, 2).toUpperCase();
      const xpString = u.xp >= 1000 ? `${(u.xp / 1000).toFixed(1)}k XP` : `${u.xp} XP`;

      return {
        rank: index + 1,
        id: u.id,
        name,
        username: u.username || null,
        avatar,
        xp: xpString,
        rawXp: u.xp,
        change: 'same',
        rankChangeAmount: 0,
        score: Math.min(100, Math.max(0, Math.floor(u.xp / 10))),
        streak: u.streak,
        isUser: session?.userId === u.id,
        image: u.image || null,
        planType: u.planType,
      };
    });

    return NextResponse.json(
      {
        leaderboardData,
        userRank,
        userStats,
        totalUsers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    return NextResponse.json(
      { error: 'Failed to fetch leaderboard' },
      { status: 500 }
    );
  }
}
