import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Studio Desain Rumah Subsidi 30/60 — 3D, Ruby SketchUp, GLB Custom",
  description:
    "Desain rumah subsidi Tipe 30/60 sesuai referensi (LT 60 m², LB 30 m²) dengan preview 3D interaktif, simulasi keluar-masuk, output Ruby SketchUp Console, serta drag & drop aset stock dan GLB custom.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="bg-slate-100 text-slate-900 antialiased overflow-hidden">{children}</body>
    </html>
  );
}
