import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: { url: `${process.env.NEUROLEARN_DATA_DIR ?? "./data/app"}/neurolearn.sqlite` },
});
