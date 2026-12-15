/** En las pruebas no hay red: el mailer recibe un socket falso. */
export function connect(): never {
  throw new Error('cloudflare:sockets no está disponible en pruebas');
}
