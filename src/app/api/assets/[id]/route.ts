import { NextResponse } from "next/server";
import { db } from "@/db";
import { customAssets } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const rows = await db
      .select()
      .from(customAssets)
      .where(eq(customAssets.id, id))
      .limit(1);
    if (!rows.length) {
      return NextResponse.json(
        { error: "Asset tidak ditemukan." },
        { status: 404 }
      );
    }
    const r = rows[0];
    return NextResponse.json({
      asset: {
        id: r.id,
        name: r.name,
        category: r.category,
        widthM: r.widthM,
        depthM: r.depthM,
        heightM: r.heightM,
        fileSize: r.fileSize,
        thumbnail: r.thumbnail,
        glbBase64: r.glbData,
      },
    });
  } catch (err) {
    console.error("GET /api/assets/[id] error", err);
    return NextResponse.json(
      { error: "Gagal memuat file GLB." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await db.delete(customAssets).where(eq(customAssets.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/assets/[id] error", err);
    return NextResponse.json(
      { error: "Gagal menghapus asset." },
      { status: 500 }
    );
  }
}
