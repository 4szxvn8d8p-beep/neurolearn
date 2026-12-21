import { Suspense } from "react";
import { AreaView } from "@/components/areas/area-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

/** Static export: one shell page; the service worker serves it for every real id. */
export function generateStaticParams() {
  return [{ id: "_" }];
}

export default function AreaPage({ params }: PageProps<"/areas/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AreaView params={params} />
    </Suspense>
  );
}
