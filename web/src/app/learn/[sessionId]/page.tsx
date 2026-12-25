import { Suspense } from "react";
import { LearnView } from "@/components/learning/learn-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export function generateStaticParams() {
  return [{ sessionId: "_" }];
}

export default function LearnPage({ params }: PageProps<"/learn/[sessionId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LearnView params={params} />
    </Suspense>
  );
}
