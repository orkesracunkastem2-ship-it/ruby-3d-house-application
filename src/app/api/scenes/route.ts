import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { savedScenes } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(savedScenes)
      .orderBy(desc(savedScenes.updatedAt))
      .limit(50);
    return NextResponse.json({ scenes: rows });
  } catch (err) {
    console.error("GET /api/scenes error", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar desain tersimpan." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name || "Desain Rumah 30/60").slice(0, 120);
    const placements = Array.isArray(body.placements) ? body.placements : [];
    const id = crypto.randomUUID();
    await db.insert(savedScenes).values({
      id,
      name,
      placements,
    });
    return NextResponse.json({
      scene: {
        id,
        name,
        placements,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("POST /api/scenes error", err);
    return NextResponse.json(
      { error: "Gagal menyimpan desain ke database." },
      { status: 500 }
    );
  }
}
