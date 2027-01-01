/** Opciones de Ajustes que la gente busca por su nombre. */
export const SETTINGS_SHORTCUTS: Array<{ label: string; to: string; keywords: string }> = [
  {
    label: 'Modo sencillo',
    to: '/inicio-a-tu-gusto',
    keywords: 'letras grandes facil botones simple',
  },
  { label: 'Tamaño de letra', to: '/ajustes#apariencia', keywords: 'letra grande chica leer ver' },
  {
    label: 'Tema claro u oscuro',
    to: '/ajustes#apariencia',
    keywords: 'oscuro noche color colores',
  },
  {
    label: 'Bloqueo con PIN',
    to: '/ajustes#seguridad',
    keywords: 'pin contraseña candado bloquear seguridad',
  },
  {
    label: 'Ocultar montos (modo discreto)',
    to: '/ajustes#seguridad',
    keywords: 'privacidad esconder ocultar discreto',
  },
  {
    label: 'Notificaciones y avisos',
    to: '/ajustes#notificaciones',
    keywords: 'avisos recordatorios alertas silencio',
  },
  {
    label: 'Respaldo y Excel',
    to: '/ajustes#datos',
    keywords: 'copia respaldo backup exportar excel restaurar',
  },
  {
    label: 'Reiniciar o borrar mis datos',
    to: '/ajustes#reiniciar',
    keywords: 'borrar reiniciar cero eliminar cuenta',
  },
  { label: 'Cambiar de nivel', to: '/ajustes#nivel', keywords: 'nivel basico organizado experto' },
  {
    label: 'Prender o apagar funciones',
    to: '/ajustes#funciones',
    keywords: 'funciones apagar prender activar',
  },
  {
    label: 'Tu nombre y qué te describe',
    to: '/ajustes#perfil',
    keywords: 'nombre perfil estudiante trabajo negocio',
  },
  {
    label: 'Tu cuenta y contraseña',
    to: '/ajustes#cuenta',
    keywords: 'correo contraseña sesion salir cuenta',
  },
  {
    label: 'Ponte al corriente (saldos)',
    to: '/ajustes#saldos',
    keywords: 'saldo cuanto tengo actualizar',
  },
];
