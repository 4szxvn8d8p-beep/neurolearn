import { route } from "@/server/http";
import { AppError } from "@/server/errors";
import { importPdf, listDocuments } from "@/server/services/documents";
import { getArea } from "@/server/services/areas";
import { config } from "@/server/config";

type P = { id: string };

export const GET = route<P>(async (_req, { id }) => {
  getArea(id);
  return Response.json({ documents: listDocuments(id) });
});

/** multipart/form-data with field "file". 202 with the import result and state. */
export const POST = route<P>(async (req, { id }) => {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > config().maxUploadBytes + 64 * 1024) {
    throw new AppError("too_large", 413, false, undefined, { limitMb: Math.round(config().maxUploadBytes / 1024 / 1024) });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new AppError("multipart_required", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("file_required", 400, false, { file: "error.file_required" });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const result = await importPdf(id, { name: file.name, bytes });
  return Response.json(result, { status: result.duplicate ? 200 : 202 });
});
