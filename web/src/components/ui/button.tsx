import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "link" | "soft" | "white";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[14px] text-center leading-tight select-none transition-[background-color,box-shadow,color,transform] duration-100 disabled:opacity-50 disabled:pointer-events-none active:translate-y-[2px] active:shadow-none font-bold [&_svg]:size-[1.1em] [&_svg]:shrink-0";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-[0_3px_0_var(--color-brand-ink)] hover:bg-brand-hover",
  secondary: "bg-surface text-ink border-2 border-line-strong shadow-[0_3px_0_var(--color-line-strong)] hover:bg-surface-2",
  soft: "bg-brand-soft text-brand-ink hover:bg-[#dbe5f8]",
  ghost: "text-ink-soft hover:bg-ink/5",
  white: "bg-white text-ink shadow-[0_3px_0_rgb(0_0_0/0.28)] hover:bg-brand-soft",
  danger: "bg-danger text-white shadow-[0_3px_0_#7a160f] hover:bg-[#9a1d14]",
  link: "text-brand underline-offset-4 hover:underline px-0! py-0! min-h-0! rounded-sm",
};
const sizes: Record<Size, string> = {
  sm: "min-h-9 py-1.5 px-3 text-[0.9375rem]",
  md: "min-h-11 py-2 px-4 text-base",
  lg: "min-h-13 py-2.5 px-6 text-[1.0625rem]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  function Button({ variant = "primary", size = "md", className, type = "button", ...props }, ref) {
    return <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...props} />;
  },
);

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
