import clsx from "clsx";

export function ActionButton({ children, icon: Icon, variant = "primary", className, ...props }) {
  const variants = {
    primary: "border-hospital-teal bg-hospital-teal text-white hover:bg-teal-800",
    secondary: "border-line bg-white text-ink hover:border-slate-400",
    danger: "border-red-200 bg-red-50 text-hospital-red hover:border-hospital-red",
    warning: "border-amber-200 bg-amber-50 text-hospital-amber hover:border-hospital-amber"
  };

  return (
    <button
      className={clsx(
        "inline-flex h-10 items-center justify-center gap-2 rounded border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        className
      )}
      {...props}
    >
      {Icon ? <Icon size={17} /> : null}
      {children}
    </button>
  );
}
