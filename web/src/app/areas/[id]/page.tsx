import { Suspense } from "react";
import { AreaView } from "@/components/areas/area-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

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
