import { GUIDES } from './guides';
import type { Level } from '@fina/core';

export interface Lesson {
  id: string;
  emoji: string;
  title: string;
  minutes: number;
  track: 'app' | 'money';
  level: Level;
  body: string[];
  tryIt?: { label: string; to: string };
  /** Pasos con botón para ir a la pantalla (guías de "Cómo usar Fina"). */
  steps?: Array<{ text: string; to?: string }>;
  quiz?: { q: string; options: string[]; answer: number; why: string };
}

/**
 * Lecciones de 2 minutos: cómo usar la app y educación financiera práctica
 * para México. Texto plano; **negritas** se muestran resaltadas.
 */
const BASE_LESSONS: Lesson[] = [
  {
    id: 'captura',
    emoji: '✍️',
    title: 'Anota en 3 segundos',
    minutes: 2,
    track: 'app',
    level: 'basic',
    body: [
      'La regla es simple: **qué + cuánto**. Escribe “galleta 30”, “uber 85” o “súper 1,250.50”. Yo adivino la categoría, la cuenta y la fecha.',
      'Puedes agregar detalles en cualquier orden: la fecha (“ayer tacos 120”, “el lunes gasolina 500”), la cuenta (“con nu”, “en efectivo”), una etiqueta (“#viaje”) o dólares (“hotel 200 dls”).',
      'También entiendo cosas más avanzadas: **“cena 900 entre 3”** (solo cuenta tu parte), **“tv 12000 a 12 msi con nu”** (crea las 12 mensualidades), **“netflix 299 cada mes”** (lo vuelve recurrente) y **“le presté 200 a Juan”** (y luego “Juan me pagó 200”).',
      'Varios de una vez: “tacos 120, refresco 25, uber 60”. Si me equivoco de categoría, corrígela una vez y aprendo para siempre.',
    ],
    tryIt: { label: 'Anotar algo ahora', to: '/?capture=1' },
    quiz: {
      q: '¿Qué escribirías para una pizza de $350 que dividiste entre 2?',
      options: ['pizza 350', 'pizza 350 entre 2', 'pizza 175 x 2'],
      answer: 1,
      why: 'Con “entre 2” guardo el total y cuento como gasto solo tu parte ($175). El resto queda “por cobrar”.',
    },
  },
  {
    id: 'hormiga',
    emoji: '🐜',
    title: 'Gastos hormiga: lo pequeño también suma',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Son compras pequeñas y frecuentes: el café, el refresco, los chicles, el pan, el antojo de la tiendita, la comisión del cajero. Cada una es poca cosa, pero juntas suman bastante.',
      'Ejemplo real: un café de $55 cinco días a la semana son **$1,100 al mes y más de $13,000 al año**. Eso es un viaje.',
      'No se trata de dejarlos todos, sino de **verlos**. En Inicio te muestro tus gastos hormiga del mes y a cuántos cafés equivalen.',
      'Tres trucos: 1) ponles un presupuesto (p. ej. $600 al mes en “Tiendita y antojos”); 2) lleva agua y botana de casa; 3) celebra tus rachas de días sin gastos hormiga.',
    ],
    tryIt: { label: 'Ver mi Inicio', to: '/' },
    quiz: {
      q: '$40 diarios en antojos, ¿cuánto es al año?',
      options: ['≈ $4,800', '≈ $14,600', '≈ $1,200'],
      answer: 1,
      why: '$40 × 365 = $14,600. ¡Los gastos chicos suman mucho!',
    },
  },
  {
    id: '503020',
    emoji: '🥧',
    title: 'La regla 50/30/20',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Es la forma más sencilla de presupuestar: divide tu ingreso en tres partes.',
      '**50 % necesidades**: renta, súper, servicios, transporte, deudas mínimas. **30 % gustos**: salidas, ropa, streaming, antojos. **20 % ahorro**: fondo de emergencia, metas, inversiones o pagar deudas antes.',
      'Si ganas $20,000 al mes: $10,000 para necesidades, $6,000 para gustos y $4,000 para ahorrar.',
      'Si tus necesidades pasan del 50 % (pasa mucho con la renta en ciudades grandes), no te frustres: usa 60/20/20 o arma tu propio reparto. En Presupuesto → Porcentajes te muestro cómo vas.',
    ],
    tryIt: { label: 'Ver mi reparto', to: '/presupuesto' },
    quiz: {
      q: 'Con un ingreso de $16,000, ¿cuánto deberías ahorrar según 50/30/20?',
      options: ['$1,600', '$3,200', '$8,000'],
      answer: 1,
      why: 'El 20 % de $16,000 es $3,200.',
    },
  },
  {
    id: 'formas-de-repartir',
    emoji: 'i:chartPie',
    title: 'Elige tu forma de repartir',
    minutes: 3,
    track: 'money',
    level: 'basic',
    body: [
      '50/30/20 es famosa, pero **no es la única ni la correcta para todos**. Lo importante es que cada peso tenga un destino antes de gastarlo.',
      '**60/20/20 · Ciudad cara**: si la renta y el transporte se comen más de la mitad. Con $15,000: $9,000 necesidades, $3,000 gustos y $3,000 ahorro.',
      '**70/20/10 · Vivir, ahorrar y pagar**: no separas necesidades de gustos. Con $15,000: $10,500 para vivir, $3,000 ahorro y $1,500 para deudas o ayudar a alguien.',
      '**80/20 · Págate primero**: en cuanto te cae, apartas el 20 % ($3,000 de $15,000) y lo demás lo usas libre, sin contar cada peso. Ideal si odias los presupuestos.',
      '**50/20/30 · Salir de deudas**: por unos meses, 30 % a tarjetas y préstamos. Cuando termines, regresas a 50/30/20.',
      '**Base cero (sobres)**: le das un trabajo a cada peso hasta que no quede nada sin asignar. Lo que sobra de un sobre pasa al otro mes.',
      '**La tuya**: pon tus grupos (“Casa”, “Escuela de los niños”, “Negocio”…), sus porcentajes y qué categorías van en cada uno. Si tu ingreso cambia mucho, reparte cada vez que te cae y no por mes.',
    ],
    tryIt: { label: 'Elegir la mía', to: '/niveles#repartir' },
    quiz: {
      q: 'Ganas $12,000 y usas “págate primero” (80/20). ¿Cuánto apartas apenas te pagan?',
      options: ['$1,200', '$2,400', '$9,600'],
      answer: 1,
      why: 'El 20 % de $12,000 es $2,400. Los otros $9,600 los usas libre.',
    },
  },
  {
    id: 'tu-nivel',
    emoji: 'i:layers',
    title: 'Tu nivel y tus funciones',
    minutes: 2,
    track: 'app',
    level: 'basic',
    body: [
      'Fina tiene tres niveles: **Básico** (solo anotar y ver en qué se te va), **Organizado** (cuentas, tarjetas, presupuesto y metas) y **Experto** (base cero, deudas, tandas, inversiones y SAT).',
      'El nivel es **solo el punto de partida**. ¿Eres Básico pero quieres metas? Préndelas. ¿Experto pero no haces tandas? Apágalas. Está en Ajustes → Nivel → Funciones a tu gusto.',
      'Cambiar de nivel o apagar algo **nunca borra tus datos**: solo lo muestra u oculta.',
    ],
    tryIt: { label: 'Ver qué incluye cada nivel', to: '/niveles' },
  },
  {
    id: 'emergencia',
    emoji: '🛟',
    title: 'Fondo de emergencia',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Es dinero apartado **solo** para imprevistos: una enfermedad, quedarte sin trabajo, una reparación del coche. Sin él, cualquier susto termina en la tarjeta de crédito.',
      '¿Cuánto? Empieza con un mes de tus gastos básicos y crece a **3 o 6 meses**. Si eres freelance o tus ingresos varían, apunta a 6.',
      '¿Dónde? En un lugar seguro, con rendimiento y que puedas sacar rápido: una cuenta de ahorro con rendimiento diario o CETES de corto plazo. No en efectivo debajo del colchón ni en inversiones de riesgo.',
      'En Metas crea tu “Fondo de emergencia”: calculo cuánto necesitas con tus gastos reales y cuánto apartar por quincena.',
    ],
    tryIt: { label: 'Crear mi fondo', to: '/metas' },
  },
  {
    id: 'tarjetas',
    emoji: '💳',
    title: 'Tarjeta de crédito sin intereses',
    minutes: 3,
    track: 'money',
    level: 'organized',
    body: [
      '**Fecha de corte**: el día que el banco cierra tu periodo y suma lo que compraste. **Fecha límite de pago**: unos 20 días después; hasta ese día puedes pagar sin intereses.',
      'El número mágico es el **“pago para no generar intereses”**. Si pagas eso completo cada mes, la tarjeta te sale gratis (y hasta te da puntos o meses sin intereses).',
      'El **pago mínimo sale caro**: con tasas de 40 a 80 % anual, pagar solo el mínimo hace que una deuda de $10,000 tarde años en liquidarse y cueste el doble.',
      'Truco: compra justo después de tu fecha de corte y tendrás hasta ~50 días para pagar. Configura tu tarjeta en Fina y te aviso antes de la fecha límite.',
      'Usa menos del 30 % de tu línea de crédito: mejora tu historial en Buró de Crédito.',
    ],
    tryIt: { label: 'Configurar mi tarjeta', to: '/tarjetas' },
    quiz: {
      q: 'Para no pagar intereses debes cubrir…',
      options: [
        'El pago mínimo',
        'El pago para no generar intereses',
        'Lo que quieras antes del corte',
      ],
      answer: 1,
      why: 'El pago mínimo evita la mora, pero genera intereses sobre el resto.',
    },
  },
  {
    id: 'msi',
    emoji: '🗓️',
    title: 'Meses sin intereses: cuándo sí y cuándo no',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Los MSI son buenos para compras **planeadas y necesarias** (un refri, una laptop para trabajar) porque reparten el pago sin costo extra.',
      'Algo a cuidar: se acumulan. Tres compras “pequeñas” a MSI pueden sumar **$3,000 de tu sueldo cada mes durante un año**.',
      'Reglas de oro: 1) nunca compres a MSI algo que no comprarías de contado; 2) que la suma de tus MSI no pase del 10–15 % de tu ingreso; 3) si no pagas el total de tu tarjeta, los MSI pierden su ventaja.',
      'En Tus tarjetas y MSI te muestro cuánto llevas comprometido cada mes de aquí en adelante.',
    ],
    tryIt: { label: 'Ver mis MSI', to: '/tarjetas' },
  },
  {
    id: 'deudas',
    emoji: '⛓️',
    title: 'Bola de nieve vs. avalancha',
    minutes: 3,
    track: 'money',
    level: 'expert',
    body: [
      'Dos estrategias para salir de varias deudas. En ambas pagas el **mínimo de todas** y todo el dinero extra va a una sola.',
      '**Bola de nieve**: primero la deuda más chica. Liquidarla rápido da motivación y libera su pago mínimo para la siguiente.',
      '**Avalancha**: primero la de mayor tasa de interés. Matemáticamente pagas menos intereses en total.',
      '¿Cuál elegir? Si te cuesta mantener la disciplina, bola de nieve. Si eres constante, avalancha. En Deudas comparo ambas con tus números y te digo en qué fecha terminas de pagar.',
    ],
    tryIt: { label: 'Simular mis deudas', to: '/deudas' },
  },
  {
    id: 'cetes',
    emoji: '🇲🇽',
    title: 'CETES para principiantes',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Los CETES son instrumentos de deuda del Gobierno de México: le prestas dinero y te lo regresa con intereses. Es de lo más seguro que hay en pesos.',
      'Se compran en **cetesdirecto.com** desde $100, sin comisiones. Hay plazos de 28, 91, 182 y 364 días; mientras más largo, normalmente mejor tasa.',
      'Activa la reinversión automática y haz aportaciones cada quincena. Son ideales para tu fondo de emergencia y metas de corto plazo.',
      'Registra tus CETES en Fina (“cetes 5000”) para ver tu patrimonio completo.',
    ],
    tryIt: { label: 'Registrar inversión', to: '/inversiones' },
  },
  {
    id: 'afore',
    emoji: '👵',
    title: 'Tu Afore y tu retiro',
    minutes: 2,
    track: 'money',
    level: 'expert',
    body: [
      'Si tienes o tuviste trabajo formal, tienes una Afore donde se acumula tu ahorro para el retiro. Revisa en cuál estás y cuánto tienes en **AforeMóvil**.',
      'Las **aportaciones voluntarias** se pueden hacer desde $50 en tiendas o en la app, y algunas son **deducibles de impuestos**.',
      'Compara rendimientos netos entre Afores (la CONSAR los publica) y cámbiate si la tuya está entre las últimas.',
      'Pon el saldo de tu Afore en Inversiones para ver tu patrimonio real.',
      'Con la calculadora **Mi retiro** ves cuánto podrías recibir de pensión y cuánto subiría si ahorras un poco más cada mes.',
    ],
    tryIt: { label: 'Calcular mi pensión', to: '/herramientas/afore' },
  },
  {
    id: 'tandas',
    emoji: '🫙',
    title: 'Tandas: pros y riesgos',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'En una tanda, cada participante aporta lo mismo cada periodo y en cada ronda uno se lleva todo. Es ahorro forzoso y sin intereses.',
      'Si te toca de los **primeros números**, en la práctica es un préstamo sin intereses; si te toca **al final**, es un ahorro que no genera rendimiento.',
      'El riesgo: depende de la confianza. Si alguien deja de pagar después de cobrar, se pierde dinero. Participa solo con gente conocida y con reglas claras.',
      'En Tandas te digo cuándo pagas y cuándo cobras.',
    ],
    tryIt: { label: 'Registrar una tanda', to: '/tandas' },
  },
  {
    id: 'basecero',
    emoji: '🎯',
    title: 'Presupuesto base cero (sobres)',
    minutes: 2,
    track: 'money',
    level: 'expert',
    body: [
      'La idea: **dale un trabajo a cada peso** antes de gastarlo. Ingreso − todo lo asignado = $0.',
      'Es como el método de sobres de las abuelas: un sobre para renta, otro para súper, otro para salidas… Si un sobre se acaba, mueves dinero de otro, de forma consciente.',
      'Con “pasar sobrante”, lo que no gastes se acumula para el siguiente mes (ideal para gastos anuales como el seguro o los regalos de diciembre).',
    ],
    tryIt: { label: 'Probar base cero', to: '/presupuesto' },
  },
  {
    id: 'sat',
    emoji: '🧾',
    title: 'Deducciones personales (SAT)',
    minutes: 3,
    track: 'money',
    level: 'expert',
    body: [
      'Si presentas declaración anual (abril), algunos gastos te pueden regresar dinero: **médicos, dentistas, psicólogos, hospitales, lentes, seguros de gastos médicos, colegiaturas, intereses hipotecarios, donativos y aportaciones voluntarias al retiro**.',
      'Requisitos clave: factura (CFDI) a tu nombre con el **uso de CFDI correcto** (D01 para médicos, D10 para colegiaturas…) y pagada con **tarjeta o transferencia**, no en efectivo.',
      'Hay un tope general: el menor entre 15 % de tus ingresos anuales o 5 UMA anuales (colegiaturas y aportaciones al retiro tienen sus propios topes).',
      'Sube tus XML en SAT y deducibles: los clasifico solo y te muestro el total del año. Esto es una guía; confirma con tu contador.',
    ],
    tryIt: { label: 'Subir mis facturas', to: '/sat' },
  },
  {
    id: 'pareja',
    emoji: '💑',
    title: 'Dinero en pareja',
    minutes: 2,
    track: 'app',
    level: 'basic',
    body: [
      'Para llevar el dinero en pareja lo que más ayuda es la **transparencia y tener reglas claras**.',
      'Un modelo que funciona: cada quien conserva su cuenta personal y juntos tienen un fondo común para lo compartido (renta, súper, servicios, metas).',
      '¿50/50 o proporcional? Si ganan distinto, repartir según el ingreso (p. ej. 60/40) suele ser más justo.',
      'En Fina creen un **hogar** (con cuenta cada quien en su teléfono, o sin cuenta los dos en el mismo). Al anotar eligen si un gasto es **de los dos**, **solo tuyo** o **de tu pareja**, y quién pagó. “Cuentas claras” les dice cuánto transferir para quedar a mano. Lo personal sigue siendo privado.',
      'No tiene que ser igual todos los días: en Inicio elijan **“Hoy compartimos todo”** o **“Hoy cada quien lo suyo”**, y si un día fue distinto, en Movimientos toquen el botón de ese día. Tu reparto de la quincena cuenta **solo tu parte** de lo de los dos.',
      'También pueden compartir **viajes**: cada gasto del viaje dice de quién es y al final ven cómo quedar a mano.',
    ],
    tryIt: { label: 'Crear nuestro hogar', to: '/hogar' },
  },
  {
    id: 'pareja-modos',
    emoji: 'i:people',
    title: '6 formas de organizar el dinero en pareja',
    minutes: 3,
    track: 'money',
    level: 'basic',
    body: [
      'No hay una forma correcta: la mejor es la que **los dos entienden y les parece justa**. Estas son las más comunes, y Fina las tiene todas (en **Pareja / familia**):',
      '**Mitad y mitad:** cada quien lo suyo y lo compartido a medias. Sencillo, pero si uno gana mucho más puede sentirse pesado para el otro.',
      '**Según lo que gana cada quien:** si uno gana el 60 % del total, pone el 60 % de lo compartido. Suele sentirse más justo cuando los ingresos son distintos.',
      '**Sus porcentajes:** ustedes deciden (70/30, por ejemplo), por acuerdo y no por fórmula.',
      '**Una persona pone el dinero:** común cuando uno trabaja fuera y el otro en casa o estudia. Conviene acordar un **apoyo mensual** para que la otra persona tenga dinero propio.',
      '**Todo es de los dos:** todo el dinero es común y de uso libre. Funciona con mucha confianza y metas claras; aun así, acuerden cuánto puede gastar cada quien sin consultar.',
      '**Fondo común:** cada quien aporta una cantidad fija al mes a una cuenta o “cajita” compartida, y de ahí salen la renta, el súper y los servicios. Lo demás es de cada quien.',
      'Sea cual sea: revisen juntos una vez al mes cómo van y ajusten sin culpas.',
    ],
    tryIt: { label: 'Elegir cómo nos organizamos', to: '/hogar' },
    quiz: {
      q: 'Ana gana $30,000 y Beto $20,000. Con “según lo que gana cada quien”, ¿qué parte de la renta paga Ana?',
      options: ['50 %', '60 %', '70 %'],
      answer: 1,
      why: 'Ana gana 30 de los 50 mil que suman: 60 %. Beto pone el 40 %.',
    },
  },
  {
    id: 'fraudes',
    emoji: 'i:shield',
    title: 'Que no te roben: fraudes comunes',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Tu banco **nunca** te va a pedir por llamada, SMS o WhatsApp tu NIP, tu contraseña, el código que te llega por mensaje ni los datos completos de tu tarjeta.',
      'Si te llaman “del banco” por un cargo raro: **cuelga y marca tú** al número que viene atrás de tu tarjeta.',
      'Desconfía de mensajes con prisa (“tu cuenta será bloqueada hoy”) y de enlaces que no son del sitio oficial. Para comprar en línea, usa la **tarjeta digital** de tu app.',
      'Activa las notificaciones de cada compra en la app de tu banco: así detectas un cargo que no hiciste el mismo día. Si pasa, repórtalo de inmediato al banco.',
    ],
    quiz: {
      q: 'Te llega un SMS: “Compra por $8,900 en Liverpool. Si no la reconoces, llama a este número”. ¿Qué haces?',
      options: [
        'Llamo al número del SMS',
        'Le respondo al mensaje',
        'Reviso mi app o llamo al número de mi tarjeta',
      ],
      answer: 2,
      why: 'Los estafadores ponen su propio número. Siempre verifica en tu app o con el número oficial de tu tarjeta.',
    },
  },
  {
    id: 'estado-cuenta',
    emoji: 'i:receipt',
    title: 'Cómo leer tu estado de cuenta',
    minutes: 3,
    track: 'money',
    level: 'organized',
    body: [
      '**Fecha de corte:** el día que el banco suma lo que compraste en el periodo. **Fecha límite de pago:** hasta cuándo puedes pagar sin intereses.',
      '**Pago para no generar intereses:** lo que debes pagar para que la tarjeta no te cobre nada. Es el número que importa.',
      '**Pago mínimo:** solo evita que te reporten atrasado, pero el resto genera intereses. **Saldo al corte:** todo lo que debías ese día, incluidas mensualidades de MSI que aún no vencen.',
      '**CAT:** el costo anual total del crédito, para comparar tarjetas. Revisa también las comisiones (anualidad, pago tardío) y los cargos que no reconozcas.',
    ],
    tryIt: { label: 'Configurar mi tarjeta', to: '/tarjetas' },
  },
  {
    id: 'debito-credito',
    emoji: 'i:card',
    title: 'Débito o crédito: cuándo usar cada una',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      '**Débito:** gastas tu propio dinero. Ideal para el día a día si te cuesta controlarte.',
      '**Crédito:** gastas dinero del banco y lo pagas después. Bien usada te da protección contra fraudes, meses sin intereses y construye tu historial; mal usada sale carísima.',
      'La regla: usa la de crédito solo para lo que **ya tienes** en tu cuenta y paga el total cada mes.',
    ],
  },
  {
    id: 'apartados',
    emoji: 'i:piggy',
    title: 'Apartados y “cajitas”: ahorrar sin pensar',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Muchas apps te dejan separar dinero en **apartados** o “cajitas” que además pagan rendimiento. Úsalos para cada meta: emergencias, viaje, predial.',
      'Hazlo automático: el día que te pagan, que una cantidad se pase sola a tu apartado (págate a ti primero).',
      'Revisa quién guarda tu dinero: en un **banco** tus depósitos están protegidos por el **IPAB** hasta un límite por persona; en otras instituciones la protección es distinta. Lee las condiciones antes de meter mucho dinero.',
    ],
    tryIt: { label: 'Crear una meta', to: '/metas' },
  },
  {
    id: 'comisiones',
    emoji: 'i:debt_costs',
    title: 'Comisiones que puedes evitar',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      '**Anualidad:** pide que te la quiten o cambia a una tarjeta sin anualidad.',
      '**Saldo mínimo y manejo de cuenta:** los bancos deben ofrecer una **cuenta básica sin comisiones**; pregunta por ella.',
      '**Cajeros de otro banco:** saca dinero en los de tu banco o pide efectivo en tiendas que lo permitan.',
      '**Pago tardío:** pon el recordatorio de tu tarjeta en Pagos pendientes y no lo vuelves a pagar.',
    ],
    tryIt: { label: 'Ver mis pagos', to: '/pagos' },
  },
  {
    id: 'cuesta-enero',
    emoji: 'i:calendar',
    title: 'Sobrevive a la cuesta de enero',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'En enero llegan juntos el **predial**, la **tenencia o refrendo**, inscripciones y seguros, justo después de los gastos de diciembre.',
      'Antes de gastar el aguinaldo, **aparta** lo de enero. Muchos municipios dan **descuento** si pagas el predial anual en enero o febrero.',
      'Agrega desde ya esos pagos como recordatorios de una sola vez en **Pagos pendientes**, con el monto del año pasado.',
    ],
    tryIt: { label: 'Agregar recordatorios', to: '/pagos' },
  },
  {
    id: 'ptu',
    emoji: 'i:coins',
    title: 'Reparto de utilidades (PTU)',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Si trabajas en una empresa que tuvo ganancias, por ley te toca una parte: el **10 % de las utilidades** se reparte entre los trabajadores.',
      'Se paga en **mayo** (empresas) o **junio** (patrones personas físicas). Necesitas haber trabajado al menos 60 días en el año.',
      'Trátalo como el aguinaldo: decide antes de que llegue cuánto va a deudas, cuánto a ahorro y cuánto a darte un gusto.',
    ],
  },
  {
    id: 'importar',
    emoji: '📥',
    title: 'Trae tus movimientos del banco',
    minutes: 2,
    track: 'app',
    level: 'organized',
    body: [
      'Fina **nunca te pide la contraseña de tu banco**. Hay tres formas seguras de traer tus movimientos:',
      '1) **Importar** el estado de cuenta en CSV, Excel u OFX (no se duplican los que ya anotaste). 2) **Reenviar** a Fina los correos de “compra aprobada” de tu banco con un filtro de Gmail. 3) En Android, permitir que Fina lea **solo** las notificaciones de las apps de tu banco.',
      'Combínalas con la captura manual o por WhatsApp para el efectivo.',
    ],
    tryIt: { label: 'Importar un archivo', to: '/importar' },
  },
  {
    id: 'buro',
    emoji: '📊',
    title: 'Cómo funciona el Buró de Crédito',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'El Buró de Crédito es tu historial de créditos. Lo que importa es **cómo** pagas.',
      'Para un buen score: paga a tiempo (aunque sea el mínimo, pero mejor el total), usa menos del 30 % de tu línea, no abras muchos créditos a la vez y conserva tus tarjetas más antiguas.',
      'Puedes pedir tu reporte gratis una vez al año en burodecredito.com.mx.',
    ],
  },
  {
    id: 'viajes',
    emoji: 'i:luggage',
    title: 'Viajar sin endeudarte',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Un viaje cuesta más que el vuelo y el hotel: suma **comida, transporte allá, actividades, recuerdos e imprevistos**. En Viajes armas el presupuesto por rubro (o le das a “Estimar”).',
      'Decide **cómo lo vas a pagar** antes de reservar: ahorrando por quincena, con tarjeta a meses sin intereses o parte y parte. Fina te dice cuánto apartar o en qué mes terminas de pagarlo.',
      'Regla de oro: lo que no tenga **meses sin intereses**, págalo de contado o completo en tu fecha límite. Pagar un viaje a crédito con intereses puede salir 30–50 % más caro.',
      'Durante el viaje, lo que anotes se guarda solo en ese viaje y ves cuánto puedes gastar por día sin pasarte.',
    ],
    tryIt: { label: 'Planear un viaje', to: '/viajes' },
    quiz: {
      q: 'Un viaje de $12,000 a 6 MSI, ¿cuánto pagas al mes?',
      options: ['$1,200', '$2,000', '$2,400'],
      answer: 1,
      why: '$12,000 ÷ 6 = $2,000 al mes, sin intereses (si pagas completo tu tarjeta cada mes).',
    },
  },
  {
    id: 'aguinaldo',
    emoji: '🎄',
    title: 'Cómo repartir tu aguinaldo',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'El aguinaldo (mínimo 15 días de salario, antes del 20 de diciembre) es la mejor oportunidad del año para avanzar.',
      'Una fórmula sencilla: **40 % deudas** (empieza por las de interés más alto), **30 % ahorro** (fondo de emergencia o CETES), **30 % disfrutar** (regalos, posada, algún gusto).',
      'Antes de enero, separa lo de los gastos de inicio de año (cuesta de enero): predial, tenencia, inscripciones.',
    ],
  },
];

/** Lecciones según tu tipo de persona (estudiante, por tu cuenta, negocio, hogar, pensión). */
const PERSONA_LESSONS: Lesson[] = [
  {
    id: 'domingo-rinde',
    emoji: 'i:coins',
    title: 'Que tu domingo te rinda',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Cuando te den tu dinero (domingo, mesada o beca), **anótalo**: “me dieron 500 de domingo”. Así ves cuánto tienes y cuánto te dura.',
      '**Primero separa lo de la escuela**: pasajes, copias y lonche. Lo que sobra es para tus gustos.',
      'Regla fácil: de cada $100, **$60 para la escuela, $30 para gustos y $10 para ahorrar**. Si no te alcanza para la escuela, platícalo en casa con tus números en la mano.',
      'En Inicio ves **cuánto puedes gastar al día hasta que te vuelvan a dar**. Si un día te pasas, al siguiente gasta un poco menos y listo.',
      'Los **gastos hormiga** (papitas, refrescos, dulces) son los que más se comen tu domingo: $25 al día son unos $750 al mes.',
    ],
    tryIt: { label: 'Anotar lo que me dieron', to: '/?capture=1' },
    quiz: {
      q: 'Te dan $500 a la semana. Con la regla 60/30/10, ¿cuánto apartas para ahorrar?',
      options: ['$5', '$50', '$150'],
      answer: 1,
      why: 'El 10 % de $500 son $50. En un semestre (unas 20 semanas) juntas $1,000.',
    },
  },
  {
    id: 'meta-estudiante',
    emoji: 'i:target',
    title: 'Ahorra para algo que quieres',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Ponle nombre y precio: **“tenis $1,800”**, **“viaje de generación $6,000”** o **“laptop $9,000”**. En **Más → Metas** la creas en un minuto.',
      'Divide el precio entre las semanas que faltan: $1,800 en 12 semanas = **$150 por semana**. Fina te lo calcula.',
      'Aparta el ahorro **apenas te den tu dinero**, no lo que sobre al final (casi nunca sobra).',
      'Si trabajas en vacaciones o te regalan dinero en tu cumpleaños, mete una parte a tu meta: llegas mucho antes.',
    ],
    tryIt: { label: 'Crear mi meta', to: '/metas' },
  },
  {
    id: 'primera-cuenta',
    emoji: 'i:card',
    title: 'Tu primera cuenta y tarjeta',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Una **tarjeta de débito** usa tu propio dinero: no generas deudas. Hay cuentas digitales sin comisión; si eres menor de edad, normalmente se abren con tu mamá, papá o tutor.',
      'Una **tarjeta de crédito** es dinero prestado: si no pagas el total a tiempo, cobra intereses altos. Mejor espera a tener ingresos propios.',
      '**Nunca compartas** tu NIP, tu contraseña ni los códigos que te llegan por SMS. Ningún banco te los pide por teléfono ni por WhatsApp.',
      'Agrega tu cuenta en Fina con su saldo y anota lo que pagas con tarjeta igual que el efectivo.',
    ],
    tryIt: { label: 'Agregar mi cuenta', to: '/cuentas' },
    quiz: {
      q: '¿Qué tarjeta usa tu propio dinero?',
      options: ['Débito', 'Crédito', 'Las dos'],
      answer: 0,
      why: 'La de débito descuenta de tu cuenta; la de crédito es un préstamo que después tienes que pagar.',
    },
  },
  {
    id: 'ingreso-variable',
    emoji: 'i:chartLine',
    title: 'Si ganas distinto cada mes: págate un sueldo',
    minutes: 3,
    track: 'money',
    level: 'organized',
    body: [
      'Cuando tus ingresos suben y bajan, el truco es **no gastar según el mes bueno**.',
      'Busca tu **mes flojo**: el que menos ganaste en el último año. Ese es tu “sueldo” para los gastos fijos.',
      'Todo lo que cobres va a una cuenta “caja”. De ahí **te pagas tu sueldo** cada quincena; lo que sobra se queda como colchón para los meses flojos.',
      'Aparta para impuestos **en cuanto cobras**. Cuánto depende de tu régimen: pregúntale a tu contador o revísalo en el SAT.',
      'Meta: un fondo de **3 a 6 meses** de gastos. Con eso, un mes sin clientes deja de ser una crisis.',
    ],
    tryIt: { label: 'Ver mis cuentas', to: '/cuentas' },
  },
  {
    id: 'negocio-separado',
    emoji: 'i:store',
    title: 'Separa el dinero del negocio y el tuyo',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Si todo sale de la misma bolsa, nunca sabes si el negocio **gana o pierde**.',
      'Ten una cuenta (o una caja) **solo del negocio**: ahí entran las ventas y salen mercancía, renta y servicios del local.',
      '**Págate un sueldo** fijo del negocio a tu cuenta personal. Lo que se queda es la ganancia real.',
      'En Fina anota lo del negocio con **#negocio** (“mercancía 3500 #negocio”) y en Reportes verás cuánto se va en él.',
      'Guarda tickets y facturas: te sirven para el SAT y para conocer tus costos.',
    ],
    tryIt: { label: 'Anotar algo del negocio', to: '/?capture=1' },
  },
  {
    id: 'gasto-casa',
    emoji: 'i:basket',
    title: 'Que el gasto de la casa alcance',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Cuando te den para el gasto, anótalo: **“me dieron 2000 para el gasto”**. Así ves cuánto te queda cada día.',
      'Aparta primero lo que no puede faltar: **mercado, tortillas, gas, luz y pasajes**. Lo demás, después.',
      'Haz una **lista antes de ir al súper o al mercado** y compara precios: las marcas propias suelen costar menos.',
      'Si se acaba antes de tiempo, tus registros te ayudan a platicarlo en casa con números claros.',
      'Una **tanda** puede ayudarte a juntar para algo grande (útiles, uniformes), siempre con gente de confianza.',
    ],
    tryIt: { label: 'Anotar lo del gasto', to: '/?capture=1' },
  },
  {
    id: 'pension-alcance',
    emoji: 'i:calendarClock',
    title: 'Que tu pensión alcance todo el mes',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Al cobrar, separa primero lo fijo: **luz, agua, gas, medicinas y despensa**.',
      'Lo que queda, repártelo entre los días hasta tu próxima pensión: en Inicio Fina te dice **cuánto puedes gastar al día**.',
      'Ten un **guardadito para salud**: aunque sea poco cada mes, te salva de un imprevisto.',
      '**Cuidado con llamadas y mensajes** que piden datos de tu tarjeta o te ofrecen préstamos “fáciles”. El IMSS, el ISSSTE y tu banco nunca te piden tu NIP.',
      'Si alguien de tu familia te ayuda con la app, que sea de confianza. En Ajustes puedes poner un **PIN**.',
    ],
    tryIt: { label: 'Ver Inicio', to: '/' },
  },
];

/** Crédito inteligente: comprar a plazos y usar la tarjeta mientras tu dinero gana. */
const CREDIT_LESSONS: Lesson[] = [
  {
    id: 'plazos',
    emoji: 'i:car',
    title: 'Comprar a plazos sin arrepentirte',
    minutes: 3,
    track: 'money',
    level: 'organized',
    body: [
      'Antes de firmar, fíjate en **tres números**: el **pago** (cada mes o semana), el **total** que vas a pagar y cuánto pagas **de más** sobre el precio. En **Más → Compras a plazos** los calculas en segundos.',
      'Entre **más enganche**, menos intereses. En un auto, con 20 % ya bajas bastante el costo; en una casa el banco suele pedir de 5 % a 20 %.',
      'Entre **más plazo**, el pago baja pero pagas mucho más de intereses: un auto a 60 meses puede costarte un tercio más que de contado.',
      'Compara con el **CAT** (Costo Anual Total): incluye tasa, comisiones y seguros. En autos, motos y tiendas los intereses además pagan **IVA**.',
      'Regla sana: lo que pagas de todas tus deudas al mes no debería pasar del **30 % de tu ingreso**.',
      'Si te sobra dinero, **abona a capital** pidiendo que sea “a reducir plazo”: es lo que más intereses te ahorra.',
    ],
    tryIt: { label: 'Simular una compra', to: '/plazos' },
    quiz: {
      q: 'Te ofrecen el mismo auto a 36 o a 60 meses. ¿Cuál cuesta más en total?',
      options: ['36 meses', '60 meses', 'Cuestan igual'],
      answer: 1,
      why: 'Con más plazo pagas intereses por más tiempo: el pago de cada mes es menor, pero el total es mayor.',
    },
  },
  {
    id: 'tarjeta-rendimiento',
    emoji: 'i:chartLine',
    title: 'Paga con tarjeta y deja tu dinero ganando (sin caer en la trampa)',
    minutes: 3,
    track: 'money',
    level: 'organized',
    body: [
      'Si compras a **meses sin intereses** (o con tarjeta) y pagas el total en tu fecha, tu dinero puede seguir **ganando rendimiento** mientras tanto: cajitas, CETES o cuentas que pagan intereses.',
      'Ejemplo: una compu de $18,000 a 12 MSI y los $18,000 en una cuenta al 10 %: ganas **unos $900 en el año** (antes de impuestos) y pagas lo mismo por la compu.',
      'Funciona **solo si**: 1) siempre pagas el **total para no generar intereses**, 2) el dinero está **disponible** cuando toca pagar, y 3) no lo usas para otra cosa.',
      'Si un mes no pagas el total, la tarjeta cobra **de 50 % a 90 % al año**: en un mes borras lo que ganaste en todo el año.',
      'En **Tus tarjetas y MSI** verás “Tu dinero trabajando”: cuánto gana, cuánto debes y si te alcanza. Pon el % de rendimiento de tus cuentas en **Cuentas**.',
    ],
    tryIt: { label: 'Ver mis tarjetas', to: '/tarjetas' },
    quiz: {
      q: '¿Cuándo conviene pagar con tarjeta y dejar tu dinero invertido?',
      options: [
        'Siempre',
        'Solo si pagas el total cada mes y tienes el dinero disponible',
        'Cuando la tarjeta da puntos',
      ],
      answer: 1,
      why: 'Si no pagas el total, los intereses de la tarjeta son mucho más altos que lo que gana tu dinero.',
    },
  },
];

/** Varios ingresos y pagar a tiempo. */
const INCOME_LESSONS: Lesson[] = [
  {
    id: 'varios-ingresos',
    emoji: 'i:coins',
    title: 'Varios ingresos sin enredos',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Si te cae dinero de varios lados (dos trabajos, sueldo y negocio, beca y trabajo, comisiones…), regístralos en **Más → Tus ingresos**: te digo cuál cae primero y cuánto te entra en un mes normal y en uno flojo.',
      'Al anotar, di de dónde vino: **“+4500 quincena oxxo”**, **“+3200 comisiones”**, **“vendí 900”**. Así cada peso queda en su lugar.',
      'Si algo varía (comisiones, ventas, propinas), **planea con el mes flojo** y lo que caiga de más apártalo: es tu colchón para los meses malos.',
      'Con negocio, separa sus gastos con una etiqueta (**#tortas**): verás ventas, gastos y la **ganancia real** de cada uno.',
      'Tip: dale un trabajo a cada ingreso. Por ejemplo, el sueldo para lo fijo (renta, servicios) y lo variable para ahorro y metas.',
    ],
    tryIt: { label: 'Ver mis ingresos', to: '/ingresos' },
  },
  {
    id: 'pagar-a-tiempo',
    emoji: 'i:calendarClock',
    title: 'Pagar justo a tiempo (sin pasarte)',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Si ya tienes el dinero, **no hace falta pagar antes**: pagar el total el último día sin intereses te deja usarlo (y que gane) unos días más. Pero **ni un día después**: un atraso cuesta intereses, comisión y afecta tu historial.',
      'En Inicio verás cuánto de tu dinero **ya tiene dueño** (lo que debes pagar antes de tu próximo ingreso) y cuánto queda **libre** de verdad.',
      'En **Pagos** te digo el mejor día para pagar cada tarjeta y cuánto te costaría pagar solo el mínimo.',
      '“Estirar” el pago pagando el mínimo no es aprovechar la tarjeta: es pedir prestado al 60 % o más al año.',
      'Si se te olvida, activa los avisos en Ajustes → Notificaciones o domicilia el pago para no generar intereses.',
    ],
    tryIt: { label: 'Ver mis pagos', to: '/pagos' },
  },
  {
    id: 'formas-de-pago',
    emoji: 'i:repeat',
    title: 'Domiciliado, transferencia o en efectivo: que no se te pase ninguno',
    minutes: 2,
    track: 'app',
    level: 'basic',
    body: [
      'Cada pago fijo en **Pagos** tiene su forma: **se cobra solo** (domiciliado o cargo a tu tarjeta), **lo pago yo** (transferencia, app, ventanilla) o **informal** (en efectivo o a una persona, como la renta al casero).',
      'Lo que **se cobra solo** lo anoto en su fecha y te aviso si tu cuenta **no alcanza** unos días antes, para que no te rebote ni te cobren comisión.',
      'Lo que **pagas tú** o es **informal** te lo recuerdo antes y lo marcas con “Ya lo pagué”. En lo informal puedes poner **a quién** le pagas.',
      'Hay **ejemplos** listos: Netflix, Spotify, gimnasio, luz, agua, renta, colegiatura, pago del auto, seguros… Y si algo se repite en tus movimientos, **creo el recordatorio solo**.',
      'Todo lo que compraste **a meses** o a plazos lo ves junto en **Más → Lo que debes**: cuánto falta, cuánto al mes y cuándo terminas.',
    ],
    tryIt: { label: 'Ver mis pagos', to: '/pagos' },
  },
];

/** Ahorrar sin fuerza de voluntad: esperar antes de comprar y apartar en automático. */
const SAVING_LESSONS: Lesson[] = [
  {
    id: 'tres-dias',
    emoji: 'i:gift',
    title: 'Espera 3 días antes de comprar',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Muchas compras son de **impulso**: lo ves, te emociona y lo compras. A los días ya no te importa tanto.',
      'El truco: en vez de comprarlo, anótalo en tu **lista de deseos** y **espera unos días**. Si después todavía lo quieres, cómpralo **sin culpa**.',
      'Piensa en **horas de trabajo**: unos tenis de $1,800 pueden ser **dos días de tu trabajo**. ¿Los vale?',
      'Lo que decides no comprar se suma en **Lo que no gasté**. Mándalo a tu ahorro con un toque para que no se pierda en otros gastos.',
      '¿Lo quieres ya? Usa **¿Me lo compro?**: te digo si te alcanza sin descuidar tus pagos.',
    ],
    tryIt: { label: 'Abrir mi lista de deseos', to: '/deseos' },
    quiz: {
      q: 'Viste unos audífonos y ya los quieres. ¿Qué te conviene?',
      options: ['Comprarlos ya, antes de que se acaben', 'Anotarlos y esperar unos días', 'Comprarlos a 12 meses'],
      answer: 1,
      why: 'Esperar unos días separa el antojo de lo que de verdad quieres. Si todavía los quieres, los compras sin culpa.',
    },
  },
  {
    id: 'ahorro-automatico',
    emoji: 'i:piggy',
    title: 'Ahorra sin pensarlo',
    minutes: 2,
    track: 'money',
    level: 'organized',
    body: [
      'Si ahorras “lo que sobre”, casi nunca sobra. Por eso funciona **pagarte primero**: apartar tu ahorro **en cuanto te cae el dinero**, antes de gastar.',
      'En **Ahorro automático** eliges cuánto (por ejemplo **10 %**) y a dónde va. Cada vez que registras un ingreso, Fina lo aparta sola y te avisa.',
      'La **alcancía de redondeo** junta los centavitos: un café de $43 se redondea a $50 y los **$7** van a tu alcancía. Sin sentirlo, se juntan cientos de pesos al mes.',
      'Y si al terminar el mes **te sobró dinero**, en Inicio te propongo mandarlo a tu ahorro antes de que se vaya en otras cosas.',
    ],
    tryIt: { label: 'Prender el ahorro automático', to: '/ahorro' },
  },
  {
    id: 'recibo-nomina',
    emoji: 'i:payslip',
    title: 'Cómo leer tu recibo de nómina',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Tu recibo tiene dos partes: **lo que ganaste** (sueldo, horas extra, premios) y **lo que te descontaron**. La resta es lo que te depositan.',
      'El **ISR** es el impuesto sobre tu sueldo: tu empresa se lo paga al SAT por ti. El **IMSS** es tu parte del seguro social: doctor, incapacidades, guardería y una parte va a tu Afore.',
      'Si tienes crédito **Infonavit** o **Fonacot**, el abono también sale de aquí. Si un día te llega menos, casi siempre es por un descuento nuevo o porque no vinieron horas extra.',
      'Sube el **XML** del recibo (te lo manda tu empresa o lo bajas del SAT) y Fina te explica cada renglón, te dice **qué cambió** y suma lo de todo el año.',
    ],
    tryIt: { label: 'Subir mi recibo', to: '/nomina' },
  },
  {
    id: 'reparto-conceptos',
    emoji: 'i:chartPie',
    title: 'Reparte tu quincena en conceptos',
    minutes: 2,
    track: 'money',
    level: 'basic',
    body: [
      'Mucha gente, al recibir su pago, lo divide en **conceptos**: lo que ahorra, lo de su mamá, los gastos de la quincena, la inversión, los viajes y **otros** que cambian cada vez (un abono a la tarjeta, la gasolina, el servicio del carro).',
      'Arma tu reparto una vez: cada concepto puede ser un **monto fijo**, un **porcentaje** o **lo que sobre**. Pon "lo que sobre" en tus gastos de la quincena: así nunca se te va lo del ahorro.',
      'Cuando te caiga el pago, tócale **Repartir**: Fina aparta en tu ahorro o metas, abona a tu tarjeta y anota lo que das. Si esta vez cambia algo, ajusta el monto o agrega un "otro".',
      'Lo que es **para gastar** se vuelve un sobre: te digo cuánto te queda de tus gastos y de la gasolina hasta el siguiente pago. Lo que pagas con lo apartado (el servicio del carro, un viaje) no se cuenta en tus gastos de la quincena.',
    ],
    tryIt: { label: 'Armar mi reparto', to: '/reparto' },
  },
];

export const LESSONS: Lesson[] = [
  ...GUIDES,
  ...BASE_LESSONS,
  ...PERSONA_LESSONS,
  ...CREDIT_LESSONS,
  ...INCOME_LESSONS,
  ...SAVING_LESSONS,
];

export function completedLessons(): Set<string> {
  try {
    return new Set((localStorage.getItem('fina:lessons') ?? '').split(',').filter(Boolean));
  } catch {
    return new Set();
  }
}

export function completeLesson(id: string) {
  try {
    const s = completedLessons();
    s.add(id);
    localStorage.setItem('fina:lessons', [...s].join(','));
  } catch {
    /* sin almacenamiento */
  }
}
