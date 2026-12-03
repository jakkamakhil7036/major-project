const VARIANTS = {
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  error: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
  active: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
};

export default function StatusBadge({ variant = 'neutral', children }) {
  const classes = VARIANTS[variant] || VARIANTS.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      {children}
    </span>
  );
}
