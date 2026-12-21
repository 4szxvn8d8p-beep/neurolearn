import { Suspense } from "react";
import { DocumentView } from "@/components/documents/document-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

/** Static export: one shell page; the service worker serves it for every real id. */
export function generateStaticParams() {
  return [{ id: "_", docId: "_" }];
}

export default function DocumentPage({ params }: PageProps<"/areas/[id]/documents/[docId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DocumentView params={params} />
    </Suspense>
  );
}
