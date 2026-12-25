import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { customAssets } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db
      .select({
        id: customAssets.id,
        name: customAssets.name,
        category: customAssets.category,
        widthM: customAssets.widthM,
        depthM: customAssets.depthM,
        heightM: customAssets.heightM,
        fileSize: customAssets.fileSize,
        thumbnail: customAssets.thumbnail,
        createdAt: customAssets.createdAt,
      })
      .from(customAssets)
      .orderBy(desc(customAssets.createdAt));
    return NextResponse.json({ assets: rows });
  } catch (err) {
    console.error("GET /api/assets error", err);
    return NextResponse.json(
      { error: "Gagal mengambil koleksi asset dari database." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name || "Objek Custom").slice(0, 120);
    const category = String(body.category || "Custom").slice(0, 60);
    const widthM = Math.max(0.05, Math.min(30, Number(body.widthM) || 1));
    const depthM = Math.max(0.05, Math.min(30, Number(body.depthM) || 1));
    const heightM = Math.max(0.05, Math.min(30, Number(body.heightM) || 1));
    const glbData = String(body.glbBase64 || "");
    if (!glbData || glbData.length > 32_000_000) {
      return NextResponse.json(
        { error: "File GLB kosong atau terlalu besar (maksimal ±24 MB)." },
        { status: 400 }
      );
    }
    const id =
      typeof body.id === "string" && body.id.length > 5
        ? body.id
        : crypto.randomUUID();
    const thumbnail =
      typeof body.thumbnail === "string" && body.thumbnail.startsWith("data:image")
        ? body.thumbnail
        : null;
    const fileSize = Math.round(Number(body.fileSize) || Math.round(glbData.length * 0.75));

    await db.insert(customAssets).values({
      id,
      name,
      category,
      widthM,
      depthM,
      heightM,
      fileSize,
      thumbnail,
      glbData,
    });

    return NextResponse.json({
      asset: {
        id,
        name,
        category,
        widthM,
        depthM,
        heightM,
        fileSize,
        thumbnail,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("POST /api/assets error", err);
    return NextResponse.json(
      { error: "Gagal menyimpan GLB ke database." },
      { status: 500 }
    );
  }
}
