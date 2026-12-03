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

/**
 * primary   "pixel key": lavender fill, charcoal text, a pixel glint, the icon in a little chip,
 *           and a stepped drop shadow that lifts on hover and collapses on press
 * secondary white keycap with a neutral border and a 2px drop (aliases: ghost, glass)
 * soft      lavender-soft fill with brand text (alias: gold)
 * surface   secondary-surface fill
 * danger    soft coral with dark red text
 */
type Variant = 'primary' | 'secondary' | 'soft' | 'surface' | 'danger' | 'ghost' | 'gold' | 'glass' | 'ink';
const SECONDARY = 'bg-raised text-ink border border-border shadow-key-soft hover:-translate-y-px hover:border-primary hover:bg-primary-soft/40 active:translate-y-[2px] active:shadow-none';
const SOFT = 'bg-primary-soft text-primary-strong hover:bg-primary/40 active:translate-y-px';
const PRIMARY = 'border border-primary-strong/25 bg-primary text-action-ink shadow-key hover:-translate-y-px hover:bg-primary-hover hover:shadow-key-hover active:translate-y-[3px] active:bg-primary-hover active:shadow-none';
const VARIANTS: Record<Variant, string> = {
  primary: PRIMARY,
  ink: PRIMARY,
  secondary: SECONDARY,
  ghost: SECONDARY,
  glass: SECONDARY,
  soft: SOFT,
  gold: SOFT,
  surface: 'bg-surface-2 text-ink hover:bg-primary-soft active:translate-y-px',
  danger: 'bg-danger-bg text-danger border border-danger/25 shadow-[0_2px_0_0_rgb(var(--danger)/0.25)] hover:-translate-y-px hover:border-danger/60 active:translate-y-[2px] active:shadow-none',
};

/** Background of the little pixel chip that holds a labelled button's icon. */
const ICON_CHIP: Record<Variant, string> = {
  primary: 'bg-white/55',
  ink: 'bg-white/55',
  secondary: 'bg-primary-soft text-primary-strong',
  ghost: 'bg-primary-soft text-primary-strong',
  glass: 'bg-primary-soft text-primary-strong',
  soft: 'bg-raised/80',
  gold: 'bg-raised/80',
  surface: 'bg-raised',
  danger: 'bg-white/50',
};
const CHIP_SIZE = { sm: 'h-6 w-6', md: 'h-7 w-7', lg: 'h-8 w-8' };
const CHIP_PAD = { sm: 'pl-1.5', md: 'pl-2', lg: 'pl-2.5' };

export interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  loading?: boolean;
  block?: boolean;
}

const BTN_SIZES = { sm: 'min-h-9 px-3.5 text-sm gap-1.5', md: 'min-h-11 px-4 text-[15px] gap-2', lg: 'min-h-12 px-5 text-base gap-2' };

export function pixelButtonClass(variant: Variant = 'primary', size: 'sm' | 'md' | 'lg' = 'md', block?: boolean, className?: string) {
  return cn(
    'group relative inline-flex select-none items-center justify-center rounded-xl font-semibold',
    'transition-[transform,box-shadow,background-color,border-color] duration-150 ease-out active:duration-75',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0',
    VARIANTS[variant],
    BTN_SIZES[size],
    block && 'w-full',
    className,
  );
}

const iconMotion = 'transition-transform duration-200 ease-spring group-hover:-translate-y-px group-hover:scale-110';

/** Icon (in a chip when the button has a label), label, and the primary key's pixel glint. */
function ButtonInner({ variant, size, icon, loading, children }: { variant: Variant; size: 'sm' | 'md' | 'lg'; icon?: string; loading?: boolean; children?: ReactNode }) {
  const iconSize = size === 'sm' ? 13 : size === 'lg' ? 17 : 15;
  const glyph = loading ? <PixelSpinner size={iconSize} /> : icon ? <PixelIcon name={icon} size={iconSize} className={iconMotion} /> : null;
  return (
    <>
      {variant === 'primary' || variant === 'ink' ? (
        <span aria-hidden className="pointer-events-none absolute left-2 top-[5px] flex gap-[2px]">
          <span className="h-[3px] w-2.5 bg-white/70" />
          <span className="h-[3px] w-[3px] bg-white/70" />
        </span>
      ) : null}
      {glyph && children ? (
        <span aria-hidden className={cn('pixel-corners-sm flex shrink-0 items-center justify-center', CHIP_SIZE[size], ICON_CHIP[variant])}>{glyph}</span>
      ) : glyph}
      {children ? <span className="truncate">{children}</span> : null}
    </>
  );
}

/** Navigation styled as a button (a real <a>, never a button nested in a link). */
export function PixelLinkButton({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }: LinkProps & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: string; block?: boolean }) {
  return (
    <Link className={pixelButtonClass(variant, size, block, cn(icon && children ? CHIP_PAD[size] : undefined, className))} {...rest}>
      <ButtonInner variant={variant} size={size} icon={icon}>{children}</ButtonInner>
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
      className={pixelButtonClass(variant, size, block, cn((icon || loading) && children ? CHIP_PAD[size] : undefined, className))}
      {...rest}
    >
      <ButtonInner variant={variant} size={size} icon={icon} loading={loading}>{children}</ButtonInner>
    </button>
  );
});

// ───────────────────────── Quick-action tile ─────────────────────────

const TILE_TONE = { lavender: 'bg-lavender', mint: 'bg-mint', butter: 'bg-butter', peach: 'bg-peach', pink: 'bg-pink', baby: 'bg-baby', coral: 'bg-coral' } as const;
export type TileTone = keyof typeof TILE_TONE;

// ───────────────────────── Icon-only action key ─────────────────────────

type KeyTone = 'primary' | 'neutral' | TileTone;
const KEY_SIZE = { sm: 'h-9 w-9 rounded-xl', md: 'h-12 w-12 rounded-2xl', lg: 'h-14 w-14 rounded-2xl' };
const KEY_ICON = { sm: 14, md: 18, lg: 22 };
const KEY_PRIMARY = 'border border-primary-strong/25 bg-primary text-action-ink shadow-key hover:-translate-y-px hover:bg-primary-hover hover:shadow-key-hover active:translate-y-[3px] active:shadow-none';
const KEY_NEUTRAL = 'border border-border bg-raised text-ink shadow-key-soft hover:-translate-y-px hover:border-primary hover:text-primary-strong active:translate-y-[2px] active:shadow-none';
const KEY_PASTEL = 'on-pastel border border-charcoal/10 shadow-tile hover:-translate-y-0.5 hover:shadow-tile-hover active:translate-y-[2px] active:shadow-none';
/** Tooltip placement. Use *-start / *-end for keys at the left / right edge of a clipping card or the page. */
const TOOLTIP_SIDE = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2 translate-y-1 group-hover:translate-y-0 group-focus-visible:translate-y-0',
  'top-start': 'bottom-full left-0 mb-2 translate-y-1 group-hover:translate-y-0 group-focus-visible:translate-y-0',
  'top-end': 'bottom-full right-0 mb-2 translate-y-1 group-hover:translate-y-0 group-focus-visible:translate-y-0',
  'bottom-end': 'top-full right-0 mt-2 -translate-y-1 group-hover:translate-y-0 group-focus-visible:translate-y-0',
  left: 'right-full top-1/2 mr-3 -translate-y-1/2 translate-x-1 group-hover:translate-x-0 group-focus-visible:translate-x-0',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2 -translate-y-1 group-hover:translate-y-0 group-focus-visible:translate-y-0',
  right: 'left-full top-1/2 ml-3 -translate-y-1/2 -translate-x-1 group-hover:translate-x-0 group-focus-visible:translate-x-0',
};

/**
 * Icon-only pixel key for quick actions and toolbars. The label is the accessible name and
 * appears as a tooltip on hover/keyboard focus (with an optional shortcut). Form submits and
 * confirmations keep text labels (PixelButton) — an icon alone is too ambiguous there.
 */
export function ActionKey({
  icon, label, tone = 'primary', size = 'md', to, onClick, className, shortcut, tooltip = 'top', mirror, loading, disabled,
}: {
  icon: string; label: string; tone?: KeyTone; size?: 'sm' | 'md' | 'lg'; to?: string; onClick?: () => void; className?: string;
  shortcut?: string; tooltip?: keyof typeof TOOLTIP_SIDE | false; mirror?: boolean; loading?: boolean; disabled?: boolean;
}) {
  const cls = cn(
    'group relative inline-flex shrink-0 select-none items-center justify-center',
    'transition-[transform,box-shadow,background-color,border-color,color] duration-150 ease-out active:duration-75',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0',
    KEY_SIZE[size],
    tone === 'primary' ? KEY_PRIMARY : tone === 'neutral' ? KEY_NEUTRAL : cn(KEY_PASTEL, TILE_TONE[tone]),
    className,
  );
  const inner = (
    <>
      {tone === 'primary' && size !== 'sm' ? (
        <span aria-hidden className="pointer-events-none absolute left-1.5 top-[5px] flex gap-[2px]">
          <span className="h-[3px] w-2 bg-white/70" />
          <span className="h-[3px] w-[3px] bg-white/70" />
        </span>
      ) : null}
      {loading ? (
        <PixelSpinner size={KEY_ICON[size]} />
      ) : (
        <span aria-hidden className={cn('inline-flex transition-transform duration-200 ease-spring group-hover:scale-110', tone === 'primary' ? 'group-hover:rotate-90' : 'group-hover:-rotate-6')}>
          <span className={cn('inline-flex', mirror && '-scale-x-100')}><PixelIcon name={icon} size={KEY_ICON[size]} /></span>
        </span>
      )}
      {tooltip ? (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute z-50 flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-charcoal px-2.5 py-1 text-xs font-medium text-white opacity-0 ring-1 ring-white/10 shadow-card',
            'transition-[opacity,transform] duration-150 group-hover:opacity-100 group-focus-visible:opacity-100',
            TOOLTIP_SIDE[tooltip],
          )}
        >
          {label}
          {shortcut ? <span className="rounded bg-white/20 px-1 text-[10px] font-bold">{shortcut}</span> : null}
        </span>
      ) : null}
    </>
  );
  if (to) {
    return <Link to={to} className={cls} aria-label={label}>{inner}</Link>;
  }
  return (
    <button
      type="button"
      className={cls}
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      onClick={() => { playSfx('click'); onClick?.(); }}
    >
      {inner}
    </button>
  );
}

export function IconButton({ icon, label, className, onClick, ...rest }: { icon: string; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => { playSfx('click'); onClick?.(e); }}
      className={cn(
        'inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted transition-[transform,background-color,color] duration-150 hover:bg-surface-2 hover:text-ink active:scale-90',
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
    forest: 'rounded-2xl border border-primary/50 bg-primary-soft',
    gold: 'rounded-2xl bg-primary-soft',
    leaf: 'rounded-2xl bg-success-bg',
  };
  return (
    <section className={cn('p-5', tones[tone], className)} {...rest}>
      {title ? (
        <header className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2.5 text-base font-semibold leading-tight">
            {icon ? (
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-strong" aria-hidden>
                <PixelIcon name={icon} size={15} />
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

const staggerParent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.02 } } };
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } },
};

/** Container whose <StaggerItem> children fade up one after another. Static when motion is reduced. */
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
  const reduced = useMotionReduced();
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
        {required ? <span className="text-danger" aria-hidden> *</span> : null}
      </label>
      {children}
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            key="err"
            role="alert"
            initial={{ opacity: 0, y: -2 }}
            animate={reduced ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, x: [0, -3, 3, -2, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex items-center gap-1.5 text-sm font-medium text-danger"
          >
            <PixelIcon name="warning" size={12} /> {error}
          </motion.p>
        ) : hint ? (
          <p className="text-xs text-ink-muted">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const inputBase = cn(
  'w-full rounded-xl border border-border bg-raised px-3.5 py-2.5 text-[16px] text-ink placeholder:text-ink-subtle',
  'transition-[border-color,box-shadow] duration-150 hover:border-primary',
  'focus:outline-none focus-visible:outline-none focus:border-primary-strong focus:ring-4 focus:ring-primary/30',
  'aria-[invalid=true]:border-danger aria-[invalid=true]:ring-4 aria-[invalid=true]:ring-danger-bg/70 disabled:opacity-60',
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
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 rotate-90 text-ink-muted" aria-hidden>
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
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-ink-muted">Rp</span>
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
  none: 'bg-surface-2 text-ink-muted',
  healthy: 'bg-success-bg text-success',
  attention: 'bg-info-bg text-info',
  warning: 'bg-warning-bg text-warning',
  limit: 'bg-danger-bg text-danger',
  over: 'bg-danger-bg text-danger ring-1 ring-danger/40',
};
const STATUS_ICON: Record<BudgetStatus, string> = { none: 'info', healthy: 'check', attention: 'info', warning: 'warning', limit: 'warning', over: 'x' };

export function PixelBadge({ children, tone = 'none', icon, className }: { children: ReactNode; tone?: BudgetStatus | 'gold' | 'muted'; icon?: string; className?: string }) {
  const style = tone === 'gold' ? 'bg-primary-soft text-primary-strong' : tone === 'muted' ? 'bg-surface-2 text-ink-muted' : STATUS_STYLE[tone];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', style, className)}>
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
      <span className="on-pastel pixel-corners-sm flex h-7 w-7 shrink-0 items-center justify-center" style={{ background: color }} aria-hidden>
        <PixelIcon name={icon} size={14} />
      </span>
      <span className={cn('truncate', size === 'sm' ? 'text-xs' : 'text-sm', 'font-medium')}>{name}</span>
      {archived ? <span className="text-[10px] text-ink-muted">(arsip)</span> : null}
      {selected ? <PixelIcon name="check" size={12} className="shrink-0 text-primary-strong" /> : null}
    </>
  );
  if (!onClick) {
    return <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-lg bg-surface-2 py-0.5 pl-0.5 pr-2.5', size === 'sm' && 'py-0')}>{content}</span>;
  }
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={!!selected}
      onClick={() => { playSfx('click'); onClick(); }}
      whileTap={reduced ? undefined : { scale: 0.95 }}
      animate={selected && !reduced ? { scale: [1, 1.05, 1] } : { scale: 1 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className={cn(
        'inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border py-1 pl-1.5 pr-3 text-left transition-colors duration-150',
        selected ? 'border-primary-strong bg-primary-soft text-ink' : 'border-border bg-raised text-ink hover:border-primary',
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
    status === 'over' || status === 'limit' ? 'bg-bar-over' : status === 'warning' ? 'bg-bar-warning' : status === 'attention' ? 'bg-bar-attention' : 'bg-bar-healthy';
  return (
    <div className="w-full">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className={cn('pixel-corners-sm relative h-3 overflow-hidden bg-surface-2 ring-1 ring-inset ring-border', status === 'over' && 'animate-pulse-warn')}
      >
        <motion.span
          className={cn('pixel-corners-sm absolute inset-y-0 left-0 block', fill)}
          initial={reduced ? false : { width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 22 }}
        >
          <span className="absolute inset-x-1 top-[2px] block h-[2px] bg-white/45" aria-hidden />
        </motion.span>
      </div>
      {showValue && value != null ? <p className="mt-1 text-right text-xs tabular text-ink-muted">{Math.round((value / max) * 1000) / 10}%</p> : null}
    </div>
  );
}

// ───────────────────────── Feedback ─────────────────────────

/** Pixel loading dots (three hopping squares). */
export function PixelSpinner({ size = 20 }: { size?: number }) {
  const reduced = useMotionReduced();
  return (
    <span className="inline-flex items-center gap-[3px]" role="status" aria-label="Memuat">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="block bg-current"
          style={{ width: size / 4, height: size / 4 }}
          animate={reduced ? undefined : { y: [0, -size / 4, 0], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
        />
      ))}
    </span>
  );
}

export function PixelSkeleton({ className }: { className?: string }) {
  return <div className={cn('checker rounded-xl', className)} aria-hidden />;
}

export function PixelEmptyState({ icon = 'chest', title, body, action }: { icon?: string; title: string; body?: ReactNode; action?: ReactNode }) {
  const reduced = useMotionReduced();
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <div className="relative">
        <motion.div
          className="pixel-corners flex h-16 w-16 items-center justify-center bg-primary-soft text-primary-strong"
          animate={reduced ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <PixelIcon name={icon} size={30} />
        </motion.div>
        <span className="absolute -right-2 -top-1 text-butter animate-twinkle" aria-hidden><PixelIcon name="sparkle" size={12} /></span>
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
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
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-charcoal px-2.5 py-1 text-xs font-medium text-white opacity-0 ring-1 ring-white/10 shadow-card transition-[opacity,transform] duration-150 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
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
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="absolute inset-0 bg-charcoal/30 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduced ? { opacity: 0 } : { y: 48, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 48, opacity: 0 }}
            transition={reduced ? { duration: 0.12 } : { type: 'spring', stiffness: 520, damping: 40 }}
            className={cn(
              'relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-border bg-raised shadow-lift lg:max-h-[86vh] lg:rounded-2xl',
              wide ? 'lg:max-w-3xl' : 'lg:max-w-lg',
            )}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-border lg:hidden" aria-hidden />
            <header className="flex items-center justify-between gap-2 px-5 pb-1 pt-3">
              <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
              <IconButton icon="x" label="Tutup" onClick={onClose} data-close />
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer ? <footer className="safe-bottom flex flex-wrap justify-end gap-3 border-t border-border px-5 py-3">{footer}</footer> : null}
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
          <PixelButton variant="secondary" onClick={onCancel}>{cancelLabel}</PixelButton>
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
      className="pixel-corners-sm inline-flex items-center justify-center bg-primary-soft font-pixel font-bold text-primary-strong"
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
    const controls = animate(mv, value, { duration: 0.6, ease: [0.22, 1, 0.36, 1] });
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
