import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';
import { ChevronLeft, ChevronRight, CircleHelp, Pencil, Plus, X } from 'lucide-react';
import { lessonForPath } from '@/features/academy/help';
import { screenName } from '@/lib/destinations';
import { formatMoney, isSum, sumExpression } from '@fina/core';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { EmojiIcon } from './icons';

export function cx(...c: Array<string | false | null | undefined>): string {
  return c.filter(Boolean).join(' ');
}

// ——————————————————— Botones ———————————————————

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
const btnBase =
  'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500';
const btnVariants: Record<BtnVariant, string> = {
  primary: 'bg-accent-600 text-white hover:bg-accent-700 shadow-sm shadow-accent-600/20',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  soft: 'bg-accent-50 text-accent-700 hover:bg-accent-100 dark:bg-accent-950/60 dark:text-accent-200 dark:hover:bg-accent-900/60',
};
const btnSizes = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-4 text-[0.95rem]',
  lg: 'h-13 px-5 text-base',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: keyof typeof btnSizes;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', block, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(btnBase, btnVariants[variant], btnSizes[size], block && 'w-full', className)}
      {...rest}
    />
  );
});

export function LinkButton({
  to,
  variant = 'secondary',
  size = 'md',
  className,
  children,
  onClick,
}: {
  to: string;
  variant?: BtnVariant;
  size?: keyof typeof btnSizes;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cx(btnBase, btnVariants[variant], btnSizes[size], className)}
    >
      {children}
    </Link>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-500',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

// ——————————————————— Superficies ———————————————————

export function Card({
  className,
  children,
  as: As = 'section',
  ...rest
}: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' } & Record<
  string,
  unknown
>) {
  return (
    <As
      className={cx(
        'rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(16,16,30,0.04)]',
        className,
      )}
      {...rest}
    >
      {children}
    </As>
  );
}

export function CardTitle({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('mb-3 flex items-center justify-between gap-2', className)}>
      <h2 className="text-[0.95rem] font-semibold text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  back?: boolean | string;
  actions?: ReactNode;
}) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const help = lessonForPath(pathname);
  // Si le pusiste otro nombre a esta pantalla, ese es el título.
  const mine = useData((s) => s.settings.labels[pathname]);
  return (
    <header className="mb-4 pt-2">
      <div className="flex flex-wrap items-start gap-2">
        {back && (
          <IconButton
            label="Regresar"
            onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}
            className="-ml-2 mt-0.5"
          >
            <ChevronLeft className="h-6 w-6" />
          </IconButton>
        )}
        {/* Si el nombre no cabe junto a los botones, los botones bajan de renglón. */}
        <div className="flex min-w-0 grow basis-[min-content] items-start">
          <h1 className="min-w-0 pt-1 text-2xl font-bold tracking-tight text-ink">
            {mine || title}
          </h1>
          {screenName(pathname) && (
            <IconButton
              label="Personalizar esta pantalla"
              onClick={() => useUI.setState({ screenSheet: true })}
              className="mt-0.5 shrink-0 print:hidden"
            >
              <Pencil className="h-4 w-4" />
            </IconButton>
          )}
        </div>
        {(actions || help) && (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {actions}
            {help && (
              <IconButton
                label={`¿Cómo funciona? ${help.title}`}
                onClick={() => nav(`/aprende/${help.id}`)}
                className="text-muted"
              >
                <CircleHelp className="h-5 w-5" />
              </IconButton>
            )}
          </div>
        )}
      </div>
      {/* La descripción usa todo el ancho para no quedar apretada junto a los botones. */}
      {subtitle && <p className={cx('mt-0.5 text-sm text-muted', back && 'pl-10')}>{subtitle}</p>}
    </header>
  );
}

// ——————————————————— Dinero ———————————————————

/** Muestra un monto. En modo discreto se ocultan los números. */
export function Money({
  cents,
  currency,
  signed,
  className,
  kind,
  compact,
}: {
  cents: number;
  currency?: string;
  signed?: boolean;
  className?: string;
  kind?: 'income' | 'expense' | 'neutral';
  compact?: boolean;
}) {
  const privacy = useData((s) => s.settings.privacyMode);
  const peek = useUI((s) => s.privacyPeek);
  const hidden = privacy && !peek;
  const text = hidden
    ? '$ ••••'
    : formatMoney(kind === 'expense' ? -Math.abs(cents) : cents, {
        currency,
        signed: signed || kind === 'income',
        compact,
      });
  return (
    <span
      className={cx('tabular-nums', kind === 'income' && 'text-income', className)}
      aria-label={hidden ? 'Monto oculto' : undefined}
    >
      {text}
    </span>
  );
}

// ——————————————————— Progreso ———————————————————

export function ProgressBar({
  value,
  status,
  className,
  label,
}: {
  value: number;
  status?: 'ok' | 'warn' | 'over' | 'empty' | 'accent';
  className?: string;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const color =
    status === 'over'
      ? 'bg-rose-500'
      : status === 'warn'
        ? 'bg-amber-500'
        : status === 'ok'
          ? 'bg-emerald-500'
          : 'bg-accent-500';
  return (
    <div
      className={cx('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cx('h-full rounded-full transition-[width] duration-500', color)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// ——————————————————— Formularios ———————————————————

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}

const inputCls =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-muted/70 outline-none transition focus:border-accent-500 focus:ring-4 focus:ring-accent-500/15';

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: ReactNode }
>(function Input({ label, hint, className, id, ...rest }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const el = <input ref={ref} id={inputId} className={cx(inputCls, className)} {...rest} />;
  return label ? (
    <Field label={label} hint={hint} htmlFor={inputId}>
      {el}
    </Field>
  ) : (
    el
  );
});

export function Select({
  label,
  hint,
  options,
  className,
  id,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  hint?: ReactNode;
  options: Array<{ value: string; label: string }>;
}) {
  const autoId = useId();
  const selId = id ?? autoId;
  const el = (
    <select
      id={selId}
      className={cx(
        inputCls,
        'appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9',
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' stroke='%2394a3b8' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
      }}
      {...rest}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  return label ? (
    <Field label={label} hint={hint} htmlFor={selId}>
      {el}
    </Field>
  ) : (
    el
  );
}

/** Campo de dinero: el usuario escribe pesos ("1,250.50"), guardamos centavos. */
export function MoneyInput({
  label,
  value,
  onChange,
  hint,
  autoFocus,
  id,
}: {
  label: string;
  value: number;
  onChange: (cents: number) => void;
  hint?: ReactNode;
  autoFocus?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [text, setText] = useState(value ? String(value / 100) : '');
  const last = useRef(value);
  const input = useRef<HTMLInputElement>(null);
  // Un monto sugerido (no escrito por ti) se reemplaza al escribir; nunca se le pega lo nuevo.
  const suggested = useRef(value !== 0);
  useLayoutEffect(() => {
    if (value !== last.current) {
      setText(value ? String(value / 100) : '');
      last.current = value;
      suggested.current = value !== 0;
    }
  }, [value]);
  useLayoutEffect(() => {
    if (suggested.current && document.activeElement === input.current) input.current?.select();
  }, [text]);
  const type = (raw: string) => {
    // Se puede escribir como en Excel: 80+40.
    const t = raw
      .replace(/[−–]/g, '-')
      .replace(/[^\d.,+-]/g, '')
      .replace(/^[+-]+/, '');
    suggested.current = false;
    setText(t);
    const cents = Math.max(0, sumExpression(t) ?? 0);
    last.current = cents;
    onChange(cents);
  };
  const sum = isSum(text);
  return (
    <Field
      label={label}
      htmlFor={inputId}
      hint={
        sum ? (
          <span aria-live="polite">
            Suma <b className="text-ink">{formatMoney(Math.max(0, sumExpression(text) ?? 0))}</b>
          </span>
        ) : (
          hint
        )
      }
    >
      <div className="relative">
        <input
          ref={input}
          id={inputId}
          className={cx(inputCls, 'pr-11')}
          inputMode="decimal"
          autoFocus={autoFocus}
          placeholder="$0"
          autoComplete="off"
          value={text}
          onChange={(e) => type(e.target.value)}
          onClick={(e) => suggested.current && e.currentTarget.select()}
          onFocus={(e) => suggested.current && e.currentTarget.select()}
        />
        {/* El teclado de números del teléfono no trae el "+". */}
        {/\d$/.test(text) && (
          <button
            type="button"
            aria-label="Sumar otro monto"
            title="Sumar otro monto"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              type(`${text}+`);
              input.current?.focus();
            }}
            className="absolute top-1/2 right-1 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    </Field>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-[0.95rem] font-medium text-ink">
          {label}
        </label>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative h-7 w-12 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500',
          checked ? 'bg-accent-600' : 'bg-line',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all',
            checked ? 'left-[1.375rem]' : 'left-0.5',
          )}
        />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: ReactNode }>;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('flex rounded-xl bg-surface-2 p-1', className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition',
        active
          ? 'border-accent-500 bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-200'
          : 'border-line bg-surface text-ink hover:bg-surface-2',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'accent';
}) {
  const tones = {
    neutral: 'bg-surface-2 text-muted',
    good: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    warn: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    bad: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
    accent: 'bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-300',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

// ——————————————————— Listas ———————————————————

export function ListItem({
  icon,
  title,
  subtitle,
  right,
  onClick,
  to,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  to?: string;
  className?: string;
}) {
  const content = (
    <>
      {icon &&
        (typeof icon === 'string' ? (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-xl">
            {icon}
          </div>
        ) : (
          icon
        ))}
      <div className="min-w-0 flex-1 text-left">
        <div className="truncate font-medium text-ink">{title}</div>
        {subtitle && <div className="truncate text-sm text-muted">{subtitle}</div>}
      </div>
      {right && <div className="shrink-0 text-right">{right}</div>}
      {(to || onClick) && !right && <ChevronRight className="h-4 w-4 shrink-0 text-muted" />}
    </>
  );
  const cls = cx(
    'flex w-full items-center gap-3 rounded-xl px-2 py-2.5 transition',
    (to || onClick) && 'hover:bg-surface-2',
    className,
  );
  if (to)
    return (
      <Link to={to} className={cls}>
        {content}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {content}
      </button>
    );
  return <div className={cls}>{content}</div>;
}

export function EmptyState({
  emoji,
  title,
  text,
  action,
}: {
  emoji: string;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div
        className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-50 text-accent-600 dark:bg-accent-950/60 dark:text-accent-300"
        aria-hidden
      >
        <EmojiIcon emoji={emoji} className="h-8 w-8" strokeWidth={1.5} />
      </div>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('rounded-2xl bg-surface-2 p-3', className)}>
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-0.5 text-lg font-bold text-ink">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

// ——————————————————— Hoja inferior / diálogo ———————————————————

/**
 * Alto del teclado en pantalla (visualViewport). Con él la hoja se sube para
 * que el campo y la vista previa no queden escondidos debajo del teclado.
 */
function useKeyboardInset(active: boolean): { inset: number; visibleHeight: number } {
  const [state, setState] = useState({ inset: 0, visibleHeight: 0 });
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setState({ inset: inset > 60 ? inset : 0, visibleHeight: vv.height });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [active]);
  return state;
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
  focusFirstField = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** false: no enfoca el primer campo al abrir (no aparece el teclado solo). */
  focusFirstField?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const kb = useKeyboardInset(open);
  // Guardamos onClose en una ref: si cambia en cada render, no debe volver a
  // ejecutar el efecto (eso regresaba el cursor al primer campo mientras escribías).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(() => {
      // Si ya estás escribiendo en un campo de esta ventana, no te quita el cursor.
      if (ref.current?.contains(document.activeElement)) return;
      const el = focusFirstField
        ? ref.current?.querySelector<HTMLElement>(
            '[autofocus], input, select, textarea, button:not([data-close])',
          )
        : ref.current;
      el?.focus({ preventScroll: !focusFirstField });
    }, 50);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, focusFirstField]);
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-x-0 top-0 z-50 flex items-end justify-center sm:items-center"
      style={{ bottom: kb.inset }}
      role="presentation"
    >
      <div
        className="animate-fade absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'animate-sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl outline-none sm:rounded-3xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
        style={kb.inset > 0 ? { maxHeight: `${Math.round(kb.visibleHeight - 8)}px` } : undefined}
        onFocus={(e) => {
          // Lo que estás escribiendo siempre a la vista, aunque abra el teclado.
          const t = e.target as HTMLElement;
          if (t.matches('input, textarea, select'))
            setTimeout(() => t.scrollIntoView({ block: 'nearest' }), 250);
        }}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <h2 id={titleId} className="text-lg font-bold text-ink">
            {title}
          </h2>
          <IconButton label="Cerrar" onClick={onClose} data-close>
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && (
          <div className="border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Confirmación simple con promesa: await confirmDialog('¿Borrar?') */
let confirmResolver: ((v: boolean) => void) | null = null;
export function ConfirmHost() {
  const [state, setState] = useState<{
    title: string;
    text?: string;
    danger?: boolean;
    ok?: string;
  } | null>(null);
  useEffect(() => {
    (window as unknown as { __finaConfirm: typeof setState }).__finaConfirm = setState;
  }, []);
  const close = (v: boolean) => {
    confirmResolver?.(v);
    confirmResolver = null;
    setState(null);
  };
  return (
    <Sheet
      open={!!state}
      onClose={() => close(false)}
      title={state?.title ?? ''}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" block onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant={state?.danger ? 'danger' : 'primary'} block onClick={() => close(true)}>
            {state?.ok ?? 'Aceptar'}
          </Button>
        </div>
      }
    >
      {state?.text && <p className="text-muted">{state.text}</p>}
    </Sheet>
  );
}

export function confirmDialog(
  title: string,
  opts: { text?: string; danger?: boolean; ok?: string } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    confirmResolver = resolve;
    (window as unknown as { __finaConfirm?: (s: unknown) => void }).__finaConfirm?.({
      title,
      ...opts,
    });
  });
}

// ——————————————————— Avisos ———————————————————

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'animate-toast pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl',
            t.tone === 'error' ? 'bg-rose-600 text-white' : 'bg-ink text-bg',
          )}
          role="status"
        >
          <span className="flex-1">{t.text}</span>
          {t.actions?.map((a) => (
            <button
              key={a.label}
              type="button"
              className="rounded-lg px-2 py-1 font-bold text-accent-300 hover:bg-white/10"
              onClick={() => {
                a.onClick();
                dismiss(t.id);
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Tip({
  children,
  emoji = '💡',
  className,
}: {
  children: ReactNode;
  emoji?: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex gap-3 rounded-2xl bg-accent-50 p-3 text-sm text-accent-900 dark:bg-accent-950/50 dark:text-accent-100',
        className,
      )}
    >
      <EmojiIcon emoji={emoji} className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
