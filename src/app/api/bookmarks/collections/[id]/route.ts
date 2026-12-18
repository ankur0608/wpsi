import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';

const ALLOWED_COLORS = new Set(['blue', 'emerald', 'amber', 'purple', 'rose', 'slate']);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.bookmarkCollection.findFirst({
      where: { id, userId: session.userId }
    });

    if (!existing) {
      return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : existing.name;
    const color = typeof body.color === 'string' && ALLOWED_COLORS.has(body.color)
      ? body.color
      : existing.color;

    if (!name || name.length > 80) {
      return NextResponse.json(
        { error: 'Collection name must be between 1 and 80 characters' },
        { status: 400 }
      );
    }

    if (name !== existing.name) {
      const duplicate = await prisma.bookmarkCollection.findUnique({
        where: { userId_name: { userId: session.userId, name } }
      });
      if (duplicate) {
        return NextResponse.json(
          { error: 'A collection with this name already exists' },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.bookmarkCollection.update({
      where: { id },
      data: { name, color }
    });

    return NextResponse.json({ data: updated }, { status: 200 });
  } catch (error) {
    console.error('[PATCH /api/bookmarks/collections/[id]] Error:', error);
    return NextResponse.json({ error: 'Failed to update collection' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await context.params;

    const existing = await prisma.bookmarkCollection.findFirst({
      where: { id, userId: session.userId }
    });

    if (!existing) {
      return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
    }

    await prisma.bookmarkCollection.delete({ where: { id } });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    console.error('[DELETE /api/bookmarks/collections/[id]] Error:', error);
    return NextResponse.json({ error: 'Failed to delete collection' }, { status: 500 });
  }
}
