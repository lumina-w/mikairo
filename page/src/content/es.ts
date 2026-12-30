import { APP_NAME as A, COMPANY_NAME, COMPANY_SHORT_NAME, SUPPORT_EMAIL } from '@utils/constants';
import type { LandingContent, LegalContent, NotFoundContent, SiteContent } from '@/content/types';

export const site: SiteContent = {
  locale: 'es',
  cta: 'Únete a la lista de espera',
  ctaAria: 'Únete a la lista de espera',
  login: 'Iniciar sesión',
  loginAria: `Iniciar sesión en ${A}`,
  skipToContent: 'Saltar al contenido',
  shareCardAlt: `${A}: tu calendario dice lo que planeas, ${A} te muestra lo que cumples. Un hábito en su mínimo y horas planeadas contra realizadas.`,
  home: `${A}, inicio`,
  langLabel: 'Idioma',
  toDark: 'Activar modo oscuro',
  toLight: 'Activar modo claro',
  header: {
    navLabel: 'Principal',
    openMenu: 'Abrir menú',
    closeMenu: 'Cerrar menú',
    darkMode: 'Modo oscuro',
  },
  footer: {
    description: 'Hábitos, calendario y enfoque en un solo lugar. Mide lo que cumples, empezando por lo mínimo.',
    small: 'Funciona sin internet · Español e inglés · Acceso anticipado',
    columns: { product: 'Producto', company: 'Compañía', contact: 'Contacto' },
    productLinks: {
      howItWorks: 'Cómo funciona',
      benefits: 'Beneficios',
      whatsNext: 'Lo que viene',
      faq: 'Preguntas frecuentes',
      docs: 'Documentación',
    },
    companyLinks: { about: `Sobre ${COMPANY_SHORT_NAME}`, why: `Por qué ${A}`, contact: 'Contacto' },
    whatsappMessage: `Hola, vengo de la página de ${A} y quiero saber más sobre ${A} y la lista de espera.`,
    copyright: `© 2026 ${COMPANY_NAME} · ${A}. Todos los derechos reservados.`,
    legalLabel: 'Legal',
    legal: { privacy: 'Privacidad', terms: 'Términos', dataProtection: 'Habeas Data', cookies: 'Cookies' },
  },
  cookies: {
    bannerLabel: 'Aviso de cookies',
    bannerText: `Usamos cookies necesarias y, si nos dejas, Google Analytics para mejorar ${A}.`,
    policy: 'Política de privacidad',
    accept: 'Aceptar',
    reject: 'Rechazar',
    configure: 'Configurar',
    title: 'Preferencias de cookies',
    bannerBody: 'Las necesarias hacen que el sitio funcione. La analítica solo se activa si la aceptas.',
    footerBody: 'Usamos cookies necesarias para que el sitio funcione. La analítica solo se activa si la aceptas.',
    necessary: 'Necesarias',
    necessaryDesc: 'Siempre activas.',
    analytics: 'Analítica',
    analyticsDesc: 'Google Analytics, para entender cómo se usa el sitio.',
    save: 'Guardar preferencias',
    rejectAll: 'Rechazar todo',
    backToNotice: 'Volver al aviso',
    close: 'Cerrar preferencias',
  },
};

export const landing: LandingContent = {
  meta: {
    title: `${A} · Hábitos, calendario y enfoque en un solo lugar`,
    description:
      'Conecta tus hábitos con tu calendario, define un mínimo para cada uno y mide tu progreso real con sesiones de enfoque, rachas y reportes semanales.',
  },
  ids: {
    howItWorks: 'como-funciona',
    benefits: 'beneficios',
    pricing: 'planes',
    whatsNext: 'lo-que-viene',
    faq: 'preguntas',
    founder: 'por-que-kairo',
  },
  nav: {
    howItWorks: 'Cómo funciona',
    benefits: 'Beneficios',
    pricing: 'Planes',
    whatsNext: 'Lo que viene',
    faq: 'Preguntas',
  },
  hero: {
    titleLead: 'Tu calendario dice lo que planeas.',
    titleHighlight: `${A} te muestra lo que cumples.`,
    subtitle:
      'Conecta tus hábitos con tu calendario, define un mínimo para cada uno y mide tu progreso real con sesiones de enfoque, rachas y reportes semanales.',
    support: 'Acceso anticipado y precio especial de lanzamiento.',
  },
  mockup: {
    today: 'Hoy',
    date: 'Lunes, 9 de nov',
    summary: '3 de 5 con el mínimo',
    water: 'Agua',
    health: 'Salud',
    read: 'Leer 20 min',
    learning: 'Aprendizaje',
    proposal: 'Propuesta cliente',
    startSession: 'Empezar enfoque',
    inProgress: 'En progreso',
    minMet: 'Mínimo cumplido',
    goalMet: 'Objetivo cumplido',
    valueBefore: '1,2 L',
    valueAfter: '1,5 L',
    target: 'mínimo 1,5 L · objetivo 2 L',
    sidebar: ['Hoy', 'Semana', 'Calendario', 'Sesiones', 'Dashboard'],
    dashboard: 'Dashboard',
    week: 'Semana 46 · 9–15 nov',
    kpis: [
      { label: 'Cumplimiento', value: '78 %' },
      { label: 'Horas registradas', value: '14,5 h' },
      { label: 'Mejor racha', value: '14 días' },
    ],
    heatTitle: 'Constancia',
    planTitle: 'Planeado vs. registrado',
    plan: [
      { label: 'Propuesta cliente', value: '4,5 / 6 h' },
      { label: 'Estudio', value: '3,5 / 4 h' },
      { label: 'Ejercicio', value: '3 / 3 h' },
    ],
  },
  problems: {
    title: '¿Te suena?',
    items: [
      'Planeas tu semana, pero el domingo no sabes si cumpliste.',
      'Fallas un día, pierdes la racha y abandonas.',
      'Tus hábitos, tu calendario y tu tiempo de enfoque viven en apps separadas.',
    ],
  },
  howItWorks: {
    title: 'Cómo funciona',
    optional: 'Opcional',
    steps: [
      { title: 'Crea tus hábitos con un mínimo y un objetivo', description: 'Agua: mínimo 1,5 L, objetivo 2 L.' },
      {
        title: 'Conéctalos a tu calendario',
        description: 'Vincula cada hábito a los bloques que ya tienes planeados.',
        optional: true,
      },
      {
        title: 'Registra y mide',
        description: 'Marca tu avance o usa una sesión de enfoque, y mira cómo progresas cada semana.',
      },
    ],
  },
  benefits: {
    eyebrow: 'Beneficios',
    title: 'Hecho para medir lo que de verdad haces.',
    minimum: {
      title: 'El mínimo cuenta',
      description: 'Cumplir el mínimo es éxito. Así se construye un hábito, sin castigarte.',
      minLabel: 'Mínimo',
      goalLabel: 'Objetivo',
    },
    planned: {
      title: 'Planeado contra realizado',
      description: 'Compara las horas que agendaste con las que de verdad trabajaste.',
      legendPlanned: 'Planeado',
      legendSession: 'Sesión',
      legendManual: 'Manual',
    },
    focus: {
      title: 'Sesiones de enfoque integradas',
      description: 'Pomodoro conectado a tus hábitos: tu tiempo queda registrado como evidencia.',
      label: 'Enfoque',
      cycle: 'Ciclo 2 de 4',
    },
    quit: {
      title: 'Implementa y deja hábitos',
      description: 'Para lo que quieres empezar y para lo que quieres dejar, con contador de días limpios.',
      habit: 'Dejar de fumar',
      category: 'Bienestar',
      cleanDays: 'días limpios',
      cleanDay: 'Día limpio',
      relapse: 'Registrar recaída',
    },
    offline: {
      title: 'Funciona sin internet',
      description: 'Registra donde estés. Se sincroniza cuando vuelves a conectarte.',
      offline: 'Sin conexión · 3 registros guardados',
      unsynced: 'Sin sincronizar',
      synced: 'Sincronizado. Todo al día.',
    },
    streaks: {
      title: 'Rachas, hitos y monedas',
      description: 'Celebra cada avance y protege tu racha cuando la vida pasa.',
      days: 'días',
      shieldTitle: 'Protector de racha',
      shieldDesc: 'Cubre un día sin cumplir y tu racha sigue.',
    },
    report: {
      title: 'Reporte semanal',
      description: 'Cada semana ves qué cumpliste y dónde mejorar.',
      yourWeek: 'Tu semana',
      days: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
      rows: [
        { label: 'Lo mejor', value: 'Agua · 7 de 7 días' },
        { label: 'Por mejorar', value: 'Leer · 3 de 7 días' },
        { label: 'Enfoque', value: '14,5 de 18 h planeadas' },
      ],
    },
  },
  differentiator: {
    title: 'No es otra lista de checks.',
    description: `${A} mide tu plan contra lo que realmente hiciste.`,
    points: [
      'Basado en mínimos, no en perfección.',
      'Conectado a tu calendario.',
      'Hábitos, enfoque y progreso en un solo lugar.',
    ],
    heatTitle: 'Constancia',
    heatRange: 'Últimas 30 semanas',
    heatTip: 'Cada día se colorea según cuántos hábitos llegaron al mínimo.',
    heatAria: 'Mapa de calor de 30 semanas con días según hábitos cumplidos',
    less: 'Menos',
    more: 'Más',
  },
  forWho: {
    title: 'Para quién es',
    items: [
      'Independientes que organizan su día por bloques.',
      'Estudiantes que combinan clases, estudio y trabajo.',
      'Personas que quieren empezar un hábito o dejar otro.',
    ],
  },
  founder: {
    photoPlaceholder: 'foto · retrato de la fundadora',
    photoAlt: 'Retrato de Valentina Ramírez',
    role: `Fundadora de ${COMPANY_SHORT_NAME}`,
    eyebrow: 'La creadora también es la usuaria número uno',
    titleBefore: 'Construí ',
    titleMiddle: ' porque mi semana ',
    titleHighlight: 'no cabía en una sola app',
    body: 'Soy desarrolladora, emprendedora y estudiante, y manejo varios proyectos al tiempo. Tenía el plan, los hábitos y el enfoque en apps distintas.',
    bodyStrong: `Así que construí ${A}.`,
    quote: `Mi semana tiene días temáticos. ${A} me dice si los cumplí, no solo si los planeé.`,
    signature: `Valentina · Fundadora de ${COMPANY_SHORT_NAME}`,
    whoamiRole: `Desarrolladora full-stack, marketing y fundadora de ${COMPANY_SHORT_NAME}`,
    portfolio: 'Ver portafolio',
    portfolioAria: 'Ver portafolio (abre wavival.dev en una pestaña nueva)',
  },
  whatsNext: {
    badge: 'Próximamente',
    title: 'Lo que viene',
    description:
      'Proyectos y tareas conectados a tus bloques del calendario: sabrás qué hacer en cada sesión, no solo cuánto tiempo trabajaste.',
    cta: 'Quiero acceso anticipado',
    ctaAria: 'Quiero acceso anticipado',
    flow: [
      { label: 'Bloque del calendario', value: 'Martes · 9:00–11:00' },
      { label: 'Tarea', value: 'Redactar propuesta' },
      { label: 'Sesión de enfoque', value: '2 × 50 min' },
    ],
  },
  pricing: {
    eyebrow: 'Planes y precios',
    title: 'Empieza gratis. Crece cuando conectes tu semana.',
    subtitle: 'Sin trucos ni letras pequeñas. Tus datos siempre son tuyos y puedes exportarlos en cualquier plan.',
    monthly: 'Mensual',
    yearly: 'Anual',
    yearlyBadge: 'Ahorra',
    freeLabel: 'Gratis',
    perMonth: '/ mes',
    perYear: '/ año',
    regularPrefix: 'Regular',
    billingAria: 'Periodo de facturación',
    currencyAria: 'Moneda',
    includedLabel: 'Incluido',
    excludedLabel: 'No incluido',
    plans: [
      {
        code: 'free',
        name: 'Gratis',
        description: 'Empieza a construir constancia con metas mínimas desde el primer día.',
        badge: null,
        isFeatured: false,
        pricingMode: 'free',
        prices: [
          { currency: 'COP', interval: 'month', amount: '0.00', launchAmount: null },
          { currency: 'COP', interval: 'year', amount: '0.00', launchAmount: null },
          { currency: 'USD', interval: 'month', amount: '0.00', launchAmount: null },
          { currency: 'USD', interval: 'year', amount: '0.00', launchAmount: null },
        ],
        limits: [
          { key: 'max_active_habits', included: true, label: 'Hasta 5 hábitos activos' },
          { key: 'history_days', included: true, label: 'Historial de los últimos 30 días' },
          { key: 'offline_sync', included: true, label: 'Modo offline y PWA instalable' },
          { key: 'google_calendar_sync', included: false, label: 'Integración con Google Calendar' },
          { key: 'csv_import', included: false, label: 'Importación de historial CSV' },
        ],
        ctaLabel: 'Empezar gratis',
      },
      {
        code: 'pro',
        name: 'Pro',
        description: 'Conecta tu calendario, mide tus sesiones de enfoque y compara lo planeado contra lo realizado.',
        badge: 'Precio de lanzamiento',
        isFeatured: true,
        pricingMode: 'paid',
        prices: [
          { currency: 'COP', interval: 'month', amount: '19900.00', launchAmount: '12900.00' },
          { currency: 'COP', interval: 'year', amount: '169900.00', launchAmount: '99900.00' },
          { currency: 'USD', interval: 'month', amount: '5.99', launchAmount: '3.99' },
          { currency: 'USD', interval: 'year', amount: '49.99', launchAmount: '29.99' },
        ],
        limits: [
          { key: 'max_active_habits', included: true, label: 'Hábitos activos ilimitados' },
          { key: 'history_days', included: true, label: 'Historial completo y reporte semanal' },
          { key: 'offline_sync', included: true, label: 'Modo offline y PWA instalable' },
          {
            key: 'google_calendar_sync',
            included: true,
            label: 'Integración con Google Calendar (planeado vs. realizado)',
          },
          { key: 'csv_import', included: true, label: 'Importación de historial CSV' },
        ],
        ctaLabel: 'Elegir Pro',
      },
    ],
  },
  waitlist: {
    points: ['Acceso anticipado a las nuevas funcionalidades.', 'Precio especial de lanzamiento.'],
    support: 'Toma menos de 2 minutos.',
  },
  faq: {
    title: 'Preguntas frecuentes',
    items: [
      {
        id: 'pricing',
        question: '¿Cuánto cuesta?',
        answer:
          'Estamos definiendo los planes. Quienes estén en la lista de espera tendrán precio especial de lanzamiento.',
      },
      {
        id: 'calendar',
        question: '¿Necesito conectar mi calendario?',
        answer: 'No. Es opcional y solo se necesita para las sesiones de enfoque.',
      },
      {
        id: 'devices',
        question: '¿Funciona en iPhone y Android?',
        answer: 'Sí. Es una app web que se instala en tu celular y en tu computador.',
      },
      { id: 'offline', question: '¿Funciona sin internet?', answer: 'Sí, para registrar hábitos y sesiones.' },
      {
        id: 'data',
        question: '¿Qué pasa con mis datos?',
        answer: 'Solo leemos tu calendario, nunca lo modificamos. Puedes exportar o borrar tus datos cuando quieras.',
      },
      { id: 'languages', question: '¿En qué idiomas está?', answer: 'En español y en inglés.' },
    ],
  },
  closing: { lead: 'Empieza con el mínimo.', highlight: `${A} se encarga del progreso.` },
};

const legalCommon = {
  toc: 'En esta página',
  help: '¿Dudas sobre tus datos? Escríbenos.',
  updated: 'Última actualización: 3 de diciembre de 2026',
};

export const dataProtection: LegalContent = {
  ...legalCommon,
  updated: 'Última actualización: 29 de diciembre de 2026',
  meta: {
    title: `Política de Tratamiento de Datos Personales · ${A}`,
    description: `Cómo ${COMPANY_NAME} recolecta, usa y protege los datos personales de quienes usan ${A} (Ley 1581 de 2012).`,
  },
  crumb: 'Legal · Habeas Data',
  title: 'Política de Tratamiento de Datos Personales',
  law: 'Ley 1581 de 2012 · Decreto 1377 de 2013',
  since: 'Vigente desde',
  intro: `Esta política explica cómo ${COMPANY_NAME} recolecta, usa y protege los datos personales de quienes usan ${A}, y cómo puedes ejercer tus derechos.`,
  sections: [
    {
      id: 'responsable',
      title: 'Responsable',
      paragraphs: [
        `${COMPANY_NAME} es responsable de los datos personales recolectados a través de mikairo.co y app.mikairo.co.`,
      ],
      fields: [
        { label: 'Responsable', value: COMPANY_NAME },
        { label: 'Correo', value: SUPPORT_EMAIL },
        { label: 'Domicilio', value: 'Antioquia, Colombia' },
      ],
    },
    {
      id: 'tratamiento',
      title: 'Tratamiento y finalidades',
      paragraphs: ['Recolectamos, almacenamos, usamos y suprimimos datos personales solo para estas finalidades:'],
      items: [
        'Gestionar la lista de espera y enviarte novedades del lanzamiento.',
        `Prestar el servicio de ${A}: cuenta, hábitos, visión, metas, ahorro, sesiones y reportes.`,
        'Tratar datos sensibles, como hábitos o medidas de salud, solo con tu autorización expresa.',
        'Leer tu calendario, solo si lo conectas. Nunca lo modificamos.',
        'Medir el uso del sitio con Google Analytics, si lo autorizas.',
        `Analizar internamente la evolución comercial de los productos de ${COMPANY_SHORT_NAME} (cantidad de cuentas, estados, planes y uso agregado), con un identificador interno y sin datos de contacto. Si eliminas tu cuenta, en ese análisis solo queda un registro sin datos que te identifiquen.`,
        'Atender consultas, reclamos y solicitudes.',
      ],
    },
    {
      id: 'derechos',
      title: 'Derechos de los titulares',
      paragraphs: ['Como titular de los datos puedes:'],
      items: [
        'Conocer, actualizar y rectificar tus datos.',
        'Solicitar prueba de la autorización que nos diste.',
        'Saber cómo usamos tus datos.',
        'Presentar quejas ante la Superintendencia de Industria y Comercio (SIC).',
        'Revocar la autorización o pedir que suprimamos tus datos.',
        'Acceder gratis a tus datos.',
      ],
    },
    {
      id: 'consultas',
      title: 'Procedimiento de consultas y reclamos',
      paragraphs: [
        `Envía tu solicitud a ${SUPPORT_EMAIL} con tu nombre completo, número de documento, la descripción y tus datos de contacto.`,
      ],
      steps: [
        { title: 'Consultas', description: 'Respondemos en máximo 10 días hábiles, prorrogables por 5 más.' },
        { title: 'Reclamos', description: 'Respondemos en máximo 15 días hábiles, prorrogables por 8 más.' },
        {
          title: 'Solicitudes incompletas',
          description: 'Te pedimos la información faltante dentro de los 5 días siguientes.',
        },
      ],
    },
    {
      id: 'area',
      title: 'Área responsable',
      paragraphs: [
        `El área de Protección de Datos de ${COMPANY_SHORT_NAME} atiende todas las solicitudes sobre esta política en ${SUPPORT_EMAIL}.`,
      ],
    },
    {
      id: 'vigencia',
      title: 'Vigencia',
      paragraphs: [
        'Esta política rige desde la fecha indicada arriba. Conservamos los datos mientras sean necesarios para estas finalidades o lo exija la ley.',
        'Avisaremos los cambios importantes en esta página y por correo antes de que entren en vigor.',
      ],
    },
  ],
};

export const privacy: LegalContent = {
  ...legalCommon,
  updated: 'Última actualización: 29 de diciembre de 2026',
  meta: {
    title: `Política de privacidad · ${A}`,
    description: `Qué datos recolecta ${A}, para qué los usa, qué cookies tiene el sitio y cómo ejercer tus derechos.`,
  },
  crumb: 'Legal · Privacidad',
  title: 'Política de privacidad',
  law: 'Ley 1581 de 2012 · RGPD',
  intro: `Esta política resume qué datos personales tratamos en mikairo.co y en ${A}, para qué los usamos y cómo puedes controlarlos. El detalle legal está en la Política de Tratamiento de Datos Personales (Habeas Data).`,
  sections: [
    {
      id: 'responsable',
      title: 'Quién trata tus datos',
      paragraphs: [
        `${COMPANY_NAME} es responsable de los datos personales recolectados a través de mikairo.co y app.mikairo.co.`,
      ],
      fields: [
        { label: 'Responsable', value: COMPANY_NAME },
        { label: 'Correo', value: SUPPORT_EMAIL },
        { label: 'Domicilio', value: 'Antioquia, Colombia' },
      ],
    },
    {
      id: 'datos',
      title: 'Qué datos recolectamos',
      paragraphs: ['Solo los datos necesarios para cada finalidad:'],
      items: [
        'Lista de espera: los datos que escribes en el formulario de inscripción.',
        `${A}: tu cuenta, tus hábitos, registros, sesiones de enfoque y reportes.`,
        'Foto de perfil: solo si decides subirla. La guardamos recortada y sin metadatos, como la ubicación; solo tú la ves en la app y puedes quitarla cuando quieras.',
        'Fecha de nacimiento: para confirmar que eres mayor de edad.',
        'Visión: los objetivos, etapas, tareas y notas que escribes. Las imágenes son opcionales: las guardamos reducidas y sin metadatos, como la ubicación; solo tú las ves en la app y puedes quitarlas cuando quieras.',
        `Montos: los precios, ahorros, aportes y retiros que anotas. ${A} no se conecta con tu banco ni mueve tu dinero.`,
        'Datos sensibles: los hábitos y las medidas que pueden revelar tu salud, como tu peso. Solo los tratamos con tu autorización, que es voluntaria y puedes retirar en Ajustes. Retirarla no borra lo que ya guardaste; puedes borrarlo tú o eliminar tu cuenta.',
        'Calendario: solo lectura de tus eventos, si decides conectarlo.',
        'Sitio web: datos de uso anónimos de Google Analytics, solo si lo aceptas.',
        `Análisis interno: datos de tu cuenta sin información de contacto (un identificador interno, el estado y las fechas de la cuenta, el plan) y conteos diarios de uso agregados, para que ${COMPANY_SHORT_NAME} analice la evolución comercial de sus productos.`,
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies',
      paragraphs: [
        'Las cookies necesarias hacen que el sitio funcione y guardan tus preferencias de tema y de cookies. Siempre están activas.',
        'Las cookies de analítica (Google Analytics) solo se activan si las aceptas en el aviso de cookies. Puedes cambiar tu decisión en cualquier momento desde el enlace "Cookies" del pie de página.',
      ],
    },
    {
      id: 'google',
      title: 'Datos de tu cuenta de Google',
      paragraphs: [
        `El uso y la transferencia de la información que ${A} recibe de las API de Google cumplen la Política de Datos del Usuario de los Servicios de API de Google, incluidos los requisitos de uso limitado. También puedes retirar el acceso desde la configuración de seguridad de tu cuenta de Google.`,
        `Conectar Google es opcional. Si lo haces, ${A} usa estos datos solo para las funciones que ves en la app:`,
      ],
      items: [
        'Inicio de sesión con Google: tu nombre, tu correo, el identificador de tu cuenta y los datos básicos de tu perfil público, para crear tu cuenta y dejarte entrar.',
        'Google Calendar, solo lectura: el nombre y el color de tus calendarios y, de los que elijas, el título, el horario, el estado y la repetición de los eventos. Con ellos conectas tus hábitos con tus bloques y comparas lo planeado con lo realizado. Nunca creamos, cambiamos ni borramos eventos.',
        'Qué guardamos: los eventos desde 30 días antes hasta 60 días después de la fecha actual. No guardamos la descripción, los invitados, la ubicación ni los adjuntos.',
        'Cómo los protegemos: las conexiones usan HTTPS y las claves de acceso a tu calendario se guardan cifradas.',
        'Con quién los compartimos: solo con los proveedores de infraestructura que alojan la app y guardan sus copias de seguridad. No los vendemos, no los usamos para publicidad ni para entrenar modelos de inteligencia artificial.',
        'Cómo los borras: al desconectar el calendario en la app eliminamos los eventos y las claves de acceso, y pedimos a Google que las revoque. Si quitas un calendario de la selección, eliminamos sus eventos; el título de los que estén vinculados a un hábito se conserva hasta que desconectes. Si eliminas tu cuenta, el calendario se desconecta de inmediato y el resto se borra después de 7 días. Las copias de seguridad cifradas se eliminan a los 30 días.',
      ],
    },
    {
      id: 'terceros',
      title: 'Con quién compartimos datos',
      paragraphs: [
        'No vendemos tus datos. Solo los compartimos con proveedores que nos ayudan a prestar el servicio, como el alojamiento, el formulario de la lista de espera y la analítica, bajo acuerdos que los obligan a protegerlos.',
        `${COMPANY_NAME}, responsable de ${A}, usa además una herramienta interna de análisis comercial de sus productos. Esa herramienta recibe solo los datos descritos en "Análisis interno", por una red privada dentro del mismo servidor, y nunca tu nombre, tu correo, tu foto, tus hábitos, tu visión, tus montos, tus medidas ni tu calendario. No es una transferencia a terceros.`,
      ],
    },
    {
      id: 'derechos',
      title: 'Tus derechos',
      paragraphs: [
        'Puedes conocer, actualizar, rectificar, exportar o borrar tus datos y revocar tu autorización cuando quieras.',
      ],
      steps: [
        { title: 'Escríbenos', description: `Envía tu solicitud a ${SUPPORT_EMAIL}.` },
        { title: 'Respuesta', description: 'Respondemos en los plazos de la Ley 1581 de 2012.' },
      ],
    },
    {
      id: 'cambios',
      title: 'Cambios a esta política',
      paragraphs: ['Avisaremos los cambios importantes en esta página y por correo antes de que entren en vigor.'],
    },
  ],
};

export const terms: LegalContent = {
  ...legalCommon,
  help: '¿Dudas sobre estos términos? Escríbenos.',
  meta: {
    title: `Términos de uso · ${A}`,
    description: `Condiciones de uso de mikairo.co y de ${A}, de ${COMPANY_NAME}.`,
  },
  crumb: 'Legal · Términos',
  title: 'Términos de uso',
  intro: `Estos términos regulan el uso de mikairo.co y de ${A}. Al usar el sitio o la app los aceptas.`,
  sections: [
    {
      id: 'servicio',
      title: 'El servicio',
      paragraphs: [
        `${A} es una app web de ${COMPANY_NAME} para registrar hábitos, conectarlos con tu calendario y medir tu progreso. Hoy está en acceso anticipado por lista de espera.`,
      ],
    },
    {
      id: 'cuenta',
      title: 'Tu cuenta',
      paragraphs: ['Eres responsable de la información que registras y de mantener segura tu cuenta.'],
    },
    {
      id: 'uso',
      title: 'Uso aceptable',
      paragraphs: ['Al usar el servicio te comprometes a:'],
      items: [
        'No usarlo para fines ilegales.',
        'No intentar acceder a datos de otras personas.',
        'No afectar el funcionamiento del servicio.',
      ],
    },
    {
      id: 'propiedad',
      title: 'Propiedad intelectual',
      paragraphs: [
        `La marca, el diseño y el software de ${A} pertenecen a ${COMPANY_NAME}. Tus datos son tuyos: puedes exportarlos o borrarlos cuando quieras.`,
      ],
    },
    {
      id: 'responsabilidad',
      title: 'Responsabilidad',
      paragraphs: [
        'El servicio se ofrece tal como está mientras dura el acceso anticipado. Hacemos lo posible para que funcione sin interrupciones, pero no lo podemos garantizar.',
      ],
    },
    {
      id: 'ley',
      title: 'Ley aplicable',
      paragraphs: ['Estos términos se rigen por las leyes de Colombia.'],
    },
  ],
};

export const notFound: NotFoundContent = {
  meta: { title: `Página no encontrada · ${A}`, description: 'La página que buscas no existe.' },
  code: '404',
  title: 'No encontramos esta página.',
  description: 'Puede que el enlace esté roto o que la página se haya movido.',
  back: 'Volver al inicio',
};
