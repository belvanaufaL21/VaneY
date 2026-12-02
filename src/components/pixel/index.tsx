import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion';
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

type Variant = 'primary' | 'gold' | 'ghost' | 'danger' | 'surface';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-action text-action-ink',
  gold: 'bg-coin text-forest',
  ghost: 'bg-transparent text-ink',
  danger: 'bg-danger text-danger-ink',
  surface: 'bg-surface text-ink',
};

export interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  loading?: boolean;
  block?: boolean;
}

const BTN_SIZES = { sm: 'min-h-9 px-3 text-sm gap-1.5', md: 'min-h-11 px-4 text-[15px] gap-2', lg: 'min-h-12 px-5 text-base gap-2' };

export function pixelButtonClass(variant: Variant = 'primary', size: 'sm' | 'md' | 'lg' = 'md', block?: boolean, className?: string) {
  return cn(
    'group relative inline-flex select-none items-center justify-center font-semibold transition-transform duration-75',
    variant === 'ghost' ? 'pixel-box-thin hover:bg-surface-2' : 'pixel-box shadow-pixel-inset',
    'active:translate-x-[3px] active:translate-y-[3px] active:[--ps:transparent]',
    'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-x-0 disabled:active:translate-y-0',
    VARIANTS[variant],
    BTN_SIZES[size],
    block && 'w-full',
    className,
  );
}

/** Navigation styled as a pixel button (a real <a>, never a button nested in a link). */
export function PixelLinkButton({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }: LinkProps & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: string; block?: boolean }) {
  return (
    <Link className={pixelButtonClass(variant, size, block, className)} {...rest}>
      {icon ? <PixelIcon name={icon} size={size === 'sm' ? 14 : 16} /> : null}
      {children ? <span className="truncate">{children}</span> : null}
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
      {loading ? <PixelSpinner size={16} /> : icon ? <PixelIcon name={icon} size={size === 'sm' ? 14 : 16} /> : null}
      {children ? <span className="truncate">{children}</span> : null}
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
      className={cn('inline-flex h-11 w-11 items-center justify-center text-ink hover:bg-surface-2 active:translate-y-px', className)}
      {...rest}
    >
      <PixelIcon name={icon} size={18} />
    </button>
  );
}

// ───────────────────────── Card ─────────────────────────

export function PixelCard({ children, className, title, icon, action, tone = 'surface', ...rest }: {
  children: ReactNode; className?: string; title?: ReactNode; icon?: string; action?: ReactNode; tone?: 'surface' | 'forest' | 'gold' | 'leaf';
} & React.HTMLAttributes<HTMLElement>) {
  const tones = { surface: 'bg-surface text-ink', forest: 'bg-forest text-cream [--border:168_203_131]', gold: 'bg-coin text-forest', leaf: 'bg-leaf text-forest' };
  return (
    <section className={cn('pixel-box p-4', tones[tone], className)} {...rest}>
      {title ? (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-pixel text-lg font-bold leading-tight">
            {icon ? <PixelIcon name={icon} size={18} /> : null}
            {title}
          </h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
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
      <label htmlFor={htmlFor} className="block text-sm font-semibold">
        {label}
        {required ? <span className="text-danger" aria-hidden> *</span> : null}
      </label>
      {children}
      {error ? (
        <p role="alert" className="flex items-center gap-1 text-sm font-medium text-danger">
          <PixelIcon name="warning" size={12} /> {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  'pixel-box-thin w-full bg-surface px-3 py-2.5 text-[16px] text-ink placeholder:text-ink-muted/70 focus:outline-none focus-visible:[--pb:rgb(var(--focus))] aria-[invalid=true]:[--pb:rgb(var(--danger))] disabled:opacity-60';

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
      <select ref={ref} id={fid} aria-invalid={!!error} className={cn(inputBase, 'appearance-none bg-[length:12px] pr-8', className)} {...rest}>
        {children}
      </select>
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
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-ink-muted">Rp</span>
        <input
          ref={ref}
          id={fid}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-invalid={!!error}
          placeholder={placeholder}
          className={cn(inputBase, 'tabular pl-10 font-semibold')}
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

const STATUS_STYLE: Record<BudgetStatus, string> = {
  none: 'bg-surface-2 text-ink',
  healthy: 'bg-leaf text-forest',
  attention: 'bg-coin text-forest',
  warning: 'bg-[#F0A960] text-forest',
  limit: 'bg-[#E88B6A] text-forest',
  over: 'bg-alert text-forest',
};
const STATUS_ICON: Record<BudgetStatus, string> = { none: 'info', healthy: 'check', attention: 'info', warning: 'warning', limit: 'warning', over: 'x' };

export function PixelBadge({ children, tone = 'none', icon, className }: { children: ReactNode; tone?: BudgetStatus | 'gold' | 'muted'; icon?: string; className?: string }) {
  const style = tone === 'gold' ? 'bg-coin text-forest' : tone === 'muted' ? 'bg-surface-2 text-ink-muted' : STATUS_STYLE[tone];
  return (
    <span className={cn('pixel-box-thin inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold [--pb:rgb(24_40_32)]', style, className)}>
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
      <span className="flex h-6 w-6 shrink-0 items-center justify-center text-forest" style={{ background: color }} aria-hidden>
        <PixelIcon name={icon} size={14} />
      </span>
      <span className={cn('truncate', size === 'sm' ? 'text-xs' : 'text-sm', 'font-semibold')}>{name}</span>
      {archived ? <span className="text-[10px] text-ink-muted">(arsip)</span> : null}
      {selected ? <PixelIcon name="check" size={12} className="shrink-0" /> : null}
    </>
  );
  if (!onClick) {
    return <span className={cn('inline-flex max-w-full items-center gap-1.5 bg-surface-2 py-0.5 pl-0.5 pr-2', size === 'sm' && 'py-0')}>{content}</span>;
  }
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={!!selected}
      onClick={() => { playSfx('click'); onClick(); }}
      whileTap={reduced ? undefined : { scale: 0.94 }}
      animate={selected && !reduced ? { y: [0, -3, 0] } : { y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={cn(
        'pixel-box-thin inline-flex min-h-11 max-w-full items-center gap-1.5 py-1 pl-1 pr-2.5 text-left',
        selected ? 'bg-coin text-forest [--pb:rgb(24_40_32)]' : 'bg-surface text-ink hover:bg-surface-2',
      )}
    >
      {content}
    </motion.button>
  );
}

// ───────────────────────── Progress ─────────────────────────

export function PixelProgressBar({ value, max = 100, status, label, segments = 20, showValue }: {
  value: number | null; max?: number; status?: BudgetStatus; label: string; segments?: number; showValue?: boolean;
}) {
  const reduced = useMotionReduced();
  const pct = value == null || max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  const filled = Math.round((pct / 100) * segments);
  const color =
    status === 'over' ? 'bg-alert' : status === 'limit' || status === 'warning' ? 'bg-[#F0A960]' : status === 'attention' ? 'bg-coin' : 'bg-leaf';
  return (
    <div className="w-full">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className={cn('pixel-box-thin flex h-4 gap-[2px] bg-surface-2 p-[2px]', status === 'over' && 'animate-pulse-warn')}
      >
        {Array.from({ length: segments }, (_, i) => (
          <motion.span
            key={i}
            className={cn('h-full flex-1', i < filled ? color : 'bg-transparent')}
            initial={false}
            animate={{ opacity: i < filled ? 1 : 0.15 }}
            transition={{ duration: reduced ? 0 : 0.08, delay: reduced ? 0 : i * 0.015 }}
          />
        ))}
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
          className="block bg-current"
          style={{ width: size / 4, height: size / 4 }}
          animate={{ y: [0, -size / 4, 0] }}
          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12, ease: 'linear' }}
        />
      ))}
    </span>
  );
}

export function PixelSkeleton({ className }: { className?: string }) {
  return <div className={cn('checker animate-pulse bg-surface-2', className)} aria-hidden />;
}

export function PixelEmptyState({ icon = 'chest', title, body, action }: { icon?: string; title: string; body?: ReactNode; action?: ReactNode }) {
  const reduced = useMotionReduced();
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <motion.div
        className="text-ink-muted"
        animate={reduced ? undefined : { y: [0, -4, 0] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <PixelIcon name={icon} size={44} />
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
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap bg-forest px-2 py-1 text-xs font-medium text-cream opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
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
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-forest/60" onClick={onClose} aria-hidden />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduced ? { opacity: 0 } : { y: 60, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 60, opacity: 0 }}
            transition={{ type: 'tween', ease: [0.2, 0.9, 0.3, 1], duration: 0.22 }}
            className={cn(
              'pixel-box relative flex max-h-[92dvh] w-full flex-col bg-surface lg:max-h-[86vh]',
              wide ? 'lg:max-w-3xl' : 'lg:max-w-lg',
            )}
          >
            <div className="mx-auto mt-2 h-1.5 w-12 bg-ink/30 lg:hidden" aria-hidden />
            <header className="flex items-center justify-between gap-2 border-b-[3px] border-border/15 px-4 py-2">
              <h2 id={titleId} className="font-pixel text-xl font-bold">{title}</h2>
              <IconButton icon="x" label="Tutup" onClick={onClose} data-close />
            </header>
            <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
            {footer ? <footer className="safe-bottom flex flex-wrap justify-end gap-3 border-t-[3px] border-border/15 px-4 py-3">{footer}</footer> : null}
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
    <span className="pixel-box-thin inline-flex items-center justify-center bg-coin font-pixel font-bold text-forest [--pb:rgb(24_40_32)]" style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>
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
    const controls = animate(mv, value, { duration: 0.7, ease: 'easeOut' });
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
