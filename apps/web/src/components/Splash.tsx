import { LogoMark } from './Logo';

export function Splash({ message }: { message?: string }) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-4"
      role="status"
      aria-label={message ?? 'Cargando'}
    >
      <LogoMark className="h-16 w-16 animate-pulse" />
      {message && <p className="text-sm text-muted">{message}</p>}
    </div>
  );
}
