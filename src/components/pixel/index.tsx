import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type Variants } from 'framer-motion';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { PixelIcon, PixelSprite } from './PixelSprite';
import { formatRupiah } from '@/domain/finance/money';
import type { BudgetStatus } from '@/domain/finance/calculations';
import { BUDGET_STATUS_LABEL } from '@/domain/finance/calculations';
import { CHEST_CLOSED, CHEST_OPEN, CHEST_PALETTE, COIN, COIN_PALETTE } from '@/assets/sprites/mascot';
import { useMotionReduced } from '@/hooks/usePreferences';
import { playSfx } from '@/lib/sfx';

// ───────────────────────── Button ─────────────────────────

type Variant = 'primary' | 'gold' | 'ghost' | 'danger' | 'surface' | 'ink' | 'glass';
const VARIANTS: Record<Variant, string> = {
  ink: 'bg-plum text-cream shadow-soft hover:shadow-lift sheen',
  glass: 'bg-white/55 on-pastel ring-1 ring-white/70 backdrop-blur hover:bg-white/80',
  primary: 'candy-gradient on-pastel sheen shadow-glow hover:shadow-lift',
  gold: 'candy-gradient-warm on-pastel sheen shadow-soft hover:shadow-lift',
  ghost: 'bg-transparent text-ink ring-1 ring-border/70 hover:bg-surface/70',
  danger: 'bg-danger text-danger-ink shadow-soft hover:shadow-lift',
  surface: 'bg-surface text-ink hover:bg-surface-2',
};

export interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  loading?: boolean;
  block?: boolean;
}

const BTN_SIZES = { sm: 'min-h-9 px-4 text-sm gap-1.5', md: 'min-h-11 px-5 text-[15px] gap-2', lg: 'min-h-12 px-6 text-base gap-2' };

export function pixelButtonClass(variant: Variant = 'primary', size: 'sm' | 'md' | 'lg' = 'md', block?: boolean, className?: string) {
  return cn(
    'group relative inline-flex select-none items-center justify-center rounded-full font-semibold',
    'transition-[transform,box-shadow,background-color] duration-300 ease-spring',
    'hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.96] active:duration-100',
    'disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 disabled:active:scale-100',
    VARIANTS[variant],
    BTN_SIZES[size],
    block && 'w-full',
    className,
  );
}

/** Navigation styled as a button (a real <a>, never a button nested in a link). */
export function PixelLinkButton({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }: LinkProps & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: string; block?: boolean }) {
  return (
    <Link className={pixelButtonClass(variant, size, block, className)} {...rest}>
      {icon ? <PixelIcon name={icon} size={size === 'sm' ? 14 : 16} className="transition-transform duration-300 ease-spring group-hover:-rotate-12 group-hover:scale-110" /> : null}
      {children ? <span className="relative truncate">{children}</span> : null}
    </Link>
  );
}

export const PixelButton = forwardRef<HTMLButtonElement, PixelButtonProps>(function PixelButton(
  { variant = 'primary', size = 'md', icon, loading, block, className, children, disabled, onClick, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={(e) => {
        playSfx('click');
        onClick?.(e);
      }}
      className={pixelButtonClass(variant, size, block, className)}
      {...rest}
    >
      {loading ? (
        <PixelSpinner size={16} />
      ) : icon ? (
        <PixelIcon name={icon} size={size === 'sm' ? 14 : 16} className="transition-transform duration-300 ease-spring group-hover:-rotate-12 group-hover:scale-110" />
      ) : null}
      {children ? <span className="relative truncate">{children}</span> : null}
    </button>
  );
});

export function IconButton({ icon, label, className, onClick, ...rest }: { icon: string; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => { playSfx('click'); onClick?.(e); }}
      className={cn(
        'inline-flex h-11 w-11 items-center justify-center rounded-full text-ink transition-[transform,background-color] duration-200 ease-spring hover:bg-surface-2 active:scale-90',
        className,
      )}
      {...rest}
    >
      <PixelIcon name={icon} size={18} />
    </button>
  );
}

// ───────────────────────── Card ─────────────────────────

export function PixelCard({ children, className, title, icon, action, tone = 'surface', ...rest }: {
  children: ReactNode; className?: string; title?: ReactNode; icon?: string; action?: ReactNode; tone?: 'surface' | 'forest' | 'gold' | 'leaf' | 'plain';
} & React.HTMLAttributes<HTMLElement>) {
  const tones = {
    surface: 'pixel-box',
    plain: 'soft-section',
    forest: 'candy-gradient on-pastel rounded-[1.75rem] shadow-glow',
    gold: 'bg-lavender/85 on-pastel rounded-[1.5rem] shadow-soft',
    leaf: 'bg-sky/85 on-pastel rounded-[1.5rem] shadow-soft',
  };
  return (
    <section className={cn('p-5', tones[tone], className)} {...rest}>
      {title ? (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-pixel text-lg font-bold leading-tight">
            {icon ? (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-lavender/60 on-pastel" aria-hidden>
                <PixelIcon name={icon} size={16} />
              </span>
            ) : null}
            {title}
          </h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

// ───────────────────────── Entrance animation helpers ─────────────────────────

const staggerParent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 30 } },
};

/** Container whose <StaggerItem> children float in one after another. Static when motion is reduced. */
export function Stagger({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'ul' }) {
  const reduced = useMotionReduced();
  const Comp = as === 'ul' ? motion.ul : motion.div;
  return (
    <Comp className={className} variants={staggerParent} initial={reduced ? false : 'hidden'} animate="show">
      {children}
    </Comp>
  );
}

export function StaggerItem({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'li' }) {
  const Comp = as === 'li' ? motion.li : motion.div;
  return (
    <Comp className={className} variants={staggerChild}>
      {children}
    </Comp>
  );
}

// ───────────────────────── Inputs ─────────────────────────

interface FieldProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
}

export function Field({ label, error, hint, required, htmlFor, children }: FieldProps & { htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block pl-1 text-sm font-semibold">
        {label}
        {required ? <span className="text-danger" aria-hidden> *</span> : null}
      </label>
      {children}
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            key="err"
            role="alert"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: [0, -4, 4, -2, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="flex items-center gap-1 pl-1 text-sm font-medium text-danger"
          >
            <PixelIcon name="warning" size={12} /> {error}
          </motion.p>
        ) : hint ? (
          <p className="pl-1 text-xs text-ink-muted">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const inputBase = cn(
  'w-full rounded-2xl bg-raised px-4 py-3 text-[16px] text-ink ring-1 ring-border/70 placeholder:text-ink-muted/70',
  'transition-[box-shadow,background-color] duration-200 hover:ring-border',
  'focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-[rgb(var(--focus))] focus:shadow-glow',
  'aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger disabled:opacity-60',
);

export const PixelInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(function PixelInput(
  { label, error, hint, required, id, className, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fid}>
      <input ref={ref} id={fid} aria-invalid={!!error} aria-required={required} className={cn(inputBase, className)} {...rest} />
    </Field>
  );
});

export const PixelTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps>(function PixelTextarea(
  { label, error, hint, required, id, className, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fid}>
      <textarea ref={ref} id={fid} rows={3} aria-invalid={!!error} className={cn(inputBase, 'resize-y', className)} {...rest} />
    </Field>
  );
});

export const PixelSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & FieldProps>(function PixelSelect(
  { label, error, hint, required, id, className, children, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fid}>
      <div className="relative">
        <select ref={ref} id={fid} aria-invalid={!!error} className={cn(inputBase, 'appearance-none pr-10', className)} {...rest}>
          {children}
        </select>
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-ink-muted" aria-hidden>
          <PixelIcon name="arrow-right" size={12} />
        </span>
      </div>
    </Field>
  );
});

/**
 * Rupiah amount input: shows "25.000" while typing, emits an integer (or null when empty).
 * Uses inputMode="numeric" for the Android numeric keypad.
 */
export const MoneyInput = forwardRef<HTMLInputElement, FieldProps & {
  value: number | null | undefined; onChange: (v: number | null) => void; id?: string; placeholder?: string; autoFocus?: boolean; name?: string;
}>(function MoneyInput({ label, error, hint, required, value, onChange, id, placeholder = '0', autoFocus, name }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  const display = value == null ? '' : new Intl.NumberFormat('id-ID').format(value);
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={fid}>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-ink-muted">Rp</span>
        <input
          ref={ref}
          id={fid}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-invalid={!!error}
          placeholder={placeholder}
          className={cn(inputBase, 'tabular pl-11 font-semibold')}
          value={display}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 13);
            onChange(digits ? Number(digits) : null);
          }}
        />
      </div>
    </Field>
  );
});

// ───────────────────────── Badge / Chip ─────────────────────────

// Every status carries a text label and an icon; colour is only a secondary cue.
const STATUS_STYLE: Record<BudgetStatus, string> = {
  none: 'bg-surface-2 text-ink',
  healthy: 'bg-sky on-pastel',
  attention: 'bg-lavender on-pastel',
  warning: 'bg-peach on-pastel',
  limit: 'bg-rose on-pastel ring-1 ring-danger/60',
  over: 'bg-danger text-danger-ink',
};
const STATUS_ICON: Record<BudgetStatus, string> = { none: 'info', healthy: 'check', attention: 'info', warning: 'warning', limit: 'warning', over: 'x' };

export function PixelBadge({ children, tone = 'none', icon, className }: { children: ReactNode; tone?: BudgetStatus | 'gold' | 'muted'; icon?: string; className?: string }) {
  const style = tone === 'gold' ? 'bg-lavender on-pastel' : tone === 'muted' ? 'bg-surface-2 text-ink-muted' : STATUS_STYLE[tone];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold', style, className)}>
      {icon || (tone !== 'gold' && tone !== 'muted') ? <PixelIcon name={icon ?? STATUS_ICON[tone as BudgetStatus]} size={10} /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: BudgetStatus }) {
  return <PixelBadge tone={status}>{BUDGET_STATUS_LABEL[status]}</PixelBadge>;
}

export function CategoryChip({ name, icon, color, selected, onClick, size = 'md', archived }: {
  name: string; icon: string; color: string; selected?: boolean; onClick?: () => void; size?: 'sm' | 'md'; archived?: boolean;
}) {
  const reduced = useMotionReduced();
  const content = (
    <>
      <span className="on-pastel flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: color }} aria-hidden>
        <PixelIcon name={icon} size={14} />
      </span>
      <span className={cn('truncate', size === 'sm' ? 'text-xs' : 'text-sm', 'font-semibold')}>{name}</span>
      {archived ? <span className="text-[10px] text-ink-muted">(arsip)</span> : null}
      {selected ? <PixelIcon name="check" size={12} className="shrink-0" /> : null}
    </>
  );
  if (!onClick) {
    return <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface/80 py-0.5 pl-0.5 pr-2.5', size === 'sm' && 'py-0')}>{content}</span>;
  }
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={!!selected}
      onClick={() => { playSfx('click'); onClick(); }}
      whileHover={reduced ? undefined : { y: -2 }}
      whileTap={reduced ? undefined : { scale: 0.92 }}
      animate={selected && !reduced ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      className={cn(
        'inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-left transition-colors',
        selected ? 'bg-lavender on-pastel shadow-glow ring-2 ring-moss' : 'bg-raised/80 text-ink ring-1 ring-border/50 hover:bg-surface',
      )}
    >
      {content}
    </motion.button>
  );
}

// ───────────────────────── Progress ─────────────────────────

export function PixelProgressBar({ value, max = 100, status, label, showValue }: {
  value: number | null; max?: number; status?: BudgetStatus; label: string; /** @deprecated kept for old call sites */ segments?: number; showValue?: boolean;
}) {
  const reduced = useMotionReduced();
  const pct = value == null || max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  const fill =
    status === 'over' || status === 'limit'
      ? 'bg-gradient-to-r from-rose to-berry'
      : status === 'warning'
        ? 'bg-gradient-to-r from-peach to-rose'
        : status === 'attention'
          ? 'bg-gradient-to-r from-lavender to-moss/70'
          : 'bg-gradient-to-r from-sky to-lavender';
  return (
    <div className="w-full">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className={cn('relative h-3 overflow-hidden rounded-full bg-surface-2/80', status === 'over' && 'animate-pulse-warn')}
      >
        <motion.span
          className={cn('absolute inset-y-0 left-0 block rounded-full', fill)}
          initial={reduced ? false : { width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20 }}
        >
          <span className="absolute inset-x-1 top-0.5 block h-1 rounded-full bg-white/45" aria-hidden />
        </motion.span>
      </div>
      {showValue && value != null ? <p className="mt-1 text-right text-xs tabular text-ink-muted">{Math.round((value / max) * 1000) / 10}%</p> : null}
    </div>
  );
}

// ───────────────────────── Feedback ─────────────────────────

export function PixelSpinner({ size = 20 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-[3px]" role="status" aria-label="Memuat">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="block rounded-full bg-current"
          style={{ width: size / 4, height: size / 4 }}
          animate={{ y: [0, -size / 4, 0], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
        />
      ))}
    </span>
  );
}

export function PixelSkeleton({ className }: { className?: string }) {
  return <div className={cn('checker rounded-2xl', className)} aria-hidden />;
}

export function PixelEmptyState({ icon = 'chest', title, body, action }: { icon?: string; title: string; body?: ReactNode; action?: ReactNode }) {
  const reduced = useMotionReduced();
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <motion.div
        className="candy-gradient on-pastel flex h-20 w-20 items-center justify-center rounded-full shadow-glow"
        animate={reduced ? undefined : { y: [0, -6, 0], rotate: [0, -3, 3, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      >
        <PixelIcon name={icon} size={36} />
      </motion.div>
      <h3 className="font-pixel text-lg font-bold">{title}</h3>
      {body ? <p className="max-w-sm text-sm text-ink-muted">{body}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ title = 'Ups, ada masalah', body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <PixelEmptyState
      icon="warning"
      title={title}
      body={body}
      action={onRetry ? <PixelButton icon="sync" onClick={onRetry}>Coba lagi</PixelButton> : undefined}
    />
  );
}

export function PixelTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-xl bg-plum px-2.5 py-1 text-xs font-medium text-cream opacity-0 shadow-soft transition-[opacity,transform] duration-200 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

// ───────────────────────── Modal / Dialog / Sheet ─────────────────────────

/**
 * Accessible modal: on mobile it docks to the bottom as a sheet; on desktop it is centered.
 * Traps initial focus, closes on Escape and backdrop click, restores focus on close.
 */
export function PixelModal({ open, onClose, title, children, footer, wide }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const reduced = useMotionReduced();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => {
      const el = ref.current?.querySelector<HTMLElement>('[autofocus], input, select, textarea, button:not([data-close])');
      (el ?? ref.current)?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-plum/35 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduced ? { opacity: 0 } : { y: 80, opacity: 0, scale: 0.97 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 80, opacity: 0, scale: 0.97 }}
            transition={reduced ? { duration: 0.12 } : { type: 'spring', stiffness: 420, damping: 34 }}
            className={cn(
              'relative flex max-h-[92dvh] w-full flex-col rounded-t-[2rem] bg-raised shadow-lift ring-1 ring-border/40 lg:max-h-[86vh] lg:rounded-[2rem]',
              wide ? 'lg:max-w-3xl' : 'lg:max-w-lg',
            )}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-ink/20 lg:hidden" aria-hidden />
            <header className="flex items-center justify-between gap-2 px-5 pb-1 pt-3">
              <h2 id={titleId} className="font-pixel text-xl font-bold">{title}</h2>
              <IconButton icon="x" label="Tutup" onClick={onClose} data-close />
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer ? <footer className="safe-bottom flex flex-wrap justify-end gap-3 border-t border-border/30 px-5 py-3">{footer}</footer> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Confirmation dialog (replaces window.confirm). */
export function PixelDialog({ open, title, body, confirmLabel = 'Ya', cancelLabel = 'Batal', danger, onConfirm, onCancel, loading }: {
  open: boolean; title: string; body: ReactNode; confirmLabel?: string; cancelLabel?: string; danger?: boolean; onConfirm: () => void; onCancel: () => void; loading?: boolean;
}) {
  return (
    <PixelModal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <PixelButton variant="ghost" onClick={onCancel}>{cancelLabel}</PixelButton>
          <PixelButton variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</PixelButton>
        </>
      }
    >
      <div className="text-[15px] leading-relaxed">{body}</div>
    </PixelModal>
  );
}

// ───────────────────────── Avatar ─────────────────────────

export function PixelAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <span
      className="candy-gradient on-pastel inline-flex items-center justify-center rounded-full font-pixel font-bold shadow-soft ring-2 ring-white/70"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      aria-hidden
    >
      {initial}
    </span>
  );
}

// ───────────────────────── Coins / Chest ─────────────────────────

export function CoinSprite({ size = 16, className }: { size?: number; className?: string }) {
  return <PixelSprite grid={COIN} palette={COIN_PALETTE} size={size} className={className} />;
}

/** Animated money counter: tweens between values with whole-Rupiah steps. */
export function CoinCounter({ value, className, hidden, signed }: { value: number; className?: string; hidden?: boolean; signed?: boolean }) {
  const reduced = useMotionReduced();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => formatRupiah(Math.round(v), { hidden, signed }));
  const [initial] = useState(value);
  useEffect(() => {
    if (reduced) { mv.set(value); return; }
    const controls = animate(mv, value, { duration: 0.8, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [value, reduced, mv]);
  void initial;
  return (
    <motion.span className={cn('tabular', className)} aria-label={formatRupiah(value, { hidden, signed })}>
      {text}
    </motion.span>
  );
}

export function SavingsChest({ pct, size = 64, celebrate }: { pct: number | null; size?: number; celebrate?: boolean }) {
  const reduced = useMotionReduced();
  const open = (pct ?? 0) >= 100 || celebrate;
  return (
    <motion.div
      className="relative inline-flex"
      animate={celebrate && !reduced ? { rotate: [0, -6, 6, -4, 4, 0], y: [0, -6, 0] } : undefined}
      whileHover={reduced ? undefined : { rotate: [0, -5, 5, 0], transition: { duration: 0.5 } }}
      transition={{ duration: 0.7 }}
    >
      <PixelSprite grid={open ? CHEST_OPEN : CHEST_CLOSED} palette={CHEST_PALETTE} size={size} title={open ? 'Peti harta terbuka' : 'Peti harta'} />
      {open && !reduced ? (
        <motion.span className="absolute -top-2 left-1/2 -translate-x-1/2" animate={{ y: [0, -8, 0], opacity: [1, 1, 0.6] }} transition={{ duration: 1.2, repeat: Infinity }}>
          <CoinSprite size={size / 4} />
        </motion.span>
      ) : null}
    </motion.div>
  );
}

export { PixelIcon, PixelSprite };
