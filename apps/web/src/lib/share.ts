/** Abre el menú de compartir del teléfono; si no hay, WhatsApp. Tú eliges a quién y lo envías. */
export function shareText(text: string): void {
  if (navigator.share) void navigator.share({ text }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
