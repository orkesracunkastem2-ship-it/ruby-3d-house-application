import { NextResponse } from "next/server";
import { db } from "@/db";
import { savedScenes } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await db.delete(savedScenes).where(eq(savedScenes.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/scenes/[id] error", err);
    return NextResponse.json(
      { error: "Gagal menghapus desain tersimpan." },
      { status: 500 }
    );
  }
}
