import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[var(--radius-lg)] bg-surface border-2 border-line shadow-[var(--shadow-card)]", className)} {...props} />;
}

export function CardSection({ title, action, children, className, id, description }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string; description?: ReactNode }) {
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <section aria-labelledby={id}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id={id} className="text-[1.1875rem] font-extrabold">
              {title}
            </h2>
            {description ? <p className="mt-0.5 text-[0.9375rem] text-muted">{description}</p> : null}
          </div>
          {action}
        </div>
        {children}
      </section>
    </Card>
  );
}
