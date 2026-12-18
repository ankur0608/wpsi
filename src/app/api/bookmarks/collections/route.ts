import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';

const ALLOWED_COLORS = new Set(['blue', 'emerald', 'amber', 'purple', 'rose', 'slate']);

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const collections = await prisma.bookmarkCollection.findMany({
      where: { userId: session.userId },
      include: {
        _count: {
          select: { bookmarks: true }
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    const data = collections.map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      count: c._count.bookmarks,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    console.error('[GET /api/bookmarks/collections] Error:', error);
    return NextResponse.json({ error: 'Failed to load collections' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const color = typeof body.color === 'string' && ALLOWED_COLORS.has(body.color) ? body.color : 'blue';

    if (!name || name.length > 80) {
      return NextResponse.json(
        { error: 'Collection name must be between 1 and 80 characters' },
        { status: 400 }
      );
    }

    const existing = await prisma.bookmarkCollection.findUnique({
      where: {
        userId_name: {
          userId: session.userId,
          name,
        }
      }
    });

    if (existing) {
      return NextResponse.json(
        { error: 'A collection with this name already exists' },
        { status: 409 }
      );
    }

    const created = await prisma.bookmarkCollection.create({
      data: {
        userId: session.userId,
        name,
        color,
      }
    });

    return NextResponse.json({ data: { ...created, count: 0 } }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/bookmarks/collections] Error:', error);
    return NextResponse.json({ error: 'Failed to create collection' }, { status: 500 });
  }
}
