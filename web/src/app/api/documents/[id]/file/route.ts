import { route } from "@/server/http";
import { AppError } from "@/server/errors";
import { getDocument } from "@/server/services/documents";
import { readStored, storedExists } from "@/server/files/storage";

type P = { id: string };

/** Serves the original PDF from local storage (never from public/). */
export const GET = route<P>(async (_req, { id }) => {
  const d = getDocument(id);
  if (d.state !== "ready" || !storedExists(d.storageKey)) throw new AppError("file_missing", 404);
  const bytes = readStored(d.storageKey);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${encodeURIComponent(d.originalName)}"`,
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
      "content-security-policy": "sandbox",
    },
  });
});
