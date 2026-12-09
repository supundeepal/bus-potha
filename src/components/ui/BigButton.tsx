import Link from "next/link";

type Variant = "primary" | "secondary" | "danger";

const styles: Record<Variant, string> = {
  primary: "bg-accent text-white active:bg-accent-dark shadow-md shadow-orange-900/20",
  secondary: "bg-white text-brand-dark border-2 border-brand active:bg-brand-light",
  danger: "bg-red-600 text-white active:bg-red-700",
};

const base =
  "flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-semibold " +
  "shadow-sm transition-colors disabled:opacity-50 select-none";

/** Large touch target (≥56px) for cheap phones and thumbs on a moving bus. */
export function BigButton({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={`${base} ${styles[variant]} ${className}`} {...props} />;
}

export function BigLink({
  variant = "primary",
  className = "",
  ...props
}: React.ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${base} ${styles[variant]} ${className}`} {...props} />;
}
