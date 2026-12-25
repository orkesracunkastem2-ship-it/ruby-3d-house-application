import {
  pgTable,
  text,
  real,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// Koleksi objek 3D GLB milik pengguna (disimpan sebagai base64 GLB di PostgreSQL)
export const customAssets = pgTable("custom_assets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull().default("Custom"),
  widthM: real("width_m").notNull().default(1),
  depthM: real("depth_m").notNull().default(1),
  heightM: real("height_m").notNull().default(1),
  fileSize: integer("file_size").notNull().default(0),
  thumbnail: text("thumbnail"),
  glbData: text("glb_data").notNull(), // base64 dari isi file .glb
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Desain penataan ruang yang disimpan pengguna
export const savedScenes = pgTable("saved_scenes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  placements: jsonb("placements").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
