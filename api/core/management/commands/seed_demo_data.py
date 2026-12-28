"""TEMPORARY: the story `seed_demo` tells. Spanish on purpose: it is what a user types."""

from collections.abc import Callable, Iterator
from datetime import date, timedelta
from typing import Any

PALETTES = [
    ("#8fb8de", "#fde2c4", "#7a9e87", "#4f7a65", "#2f5147"),
    ("#f4a988", "#fde8c9", "#b5657a", "#7b4b6e", "#46315a"),
    ("#a7d3c9", "#f7f3d9", "#79a99b", "#4b8078", "#2a5558"),
    ("#c4b2e0", "#fbdcd5", "#8d7fb8", "#5f5794", "#3a3868"),
    ("#f2c879", "#fdf0d0", "#c98d52", "#8f5f3f", "#5a3d30"),
    ("#6f9fc8", "#e6f0ee", "#5f8c9c", "#3e6678", "#234252"),
]

ONBOARDING = {
    "intent": "both",
    "focus_area_keys": ["health", "work", "money"],
    "experience_level": 3,
    "main_obstacle": "consistency",
    "daily_minutes": "30",
    "current_tracking": "paper",
}

LABELS = ["Rutina de mañana", "Antes de dormir", "Mi tienda"]
OWN_SUBCATEGORY = {"category": "leisure.hobbies", "name": "Bonsái", "polarity": "build"}

PRESETS = {
    "Bloque de tienda": {"work_minutes": 40, "break_minutes": 5, "cycles": 2},
    "Clase": {"work_minutes": 50, "break_minutes": 10, "cycles": 1},
}

CALENDARS = [
    ("Personal", "#4f7a65", True),
    ("Tienda", "#b5657a", True),
    ("Cumpleaños", "#c98d52", False),
]
# key: calendar, title, ISO weekdays, start hour, minutes
SERIES: dict[str, tuple[str, str, tuple[int, ...], float, int]] = {
    "deep_work": ("Tienda", "Trabajo profundo: tienda", (1, 2, 3, 4, 5), 9, 90),
    "english": ("Personal", "Clase de inglés", (2, 4), 18, 60),
    "suppliers": ("Tienda", "Llamada con proveedores", (3,), 11.5, 45),
    "lunch": ("Personal", "Almuerzo con Camila", (5,), 12.5, 60),
    "market": ("Personal", "Mercado de la semana", (6,), 10, 90),
}

Due = Callable[[date], bool]


def on_weekdays(*days: int) -> Due:
    return lambda day: day.isoweekday() in days


def on_month_days(*days: int) -> Due:
    return lambda day: day.day in days


def every_day(_day: date) -> bool:
    return True


def every_other_saturday(day: date) -> bool:
    return day.isoweekday() == 6 and (day - date(2026, 9, 5)).days % 14 == 0


Q3, Q4 = date(2026, 7, 1), date(2026, 10, 1)

HABITS: dict[str, dict[str, Any]] = {
    "water": {
        "subcategory": "health.physical.hydration",
        "due": every_day,
        "rate": 0.86,
        "trend": 0.08,
        "hour": 7,
        "step": 250,
        "body": {
            "title": "Tomar agua",
            "unit": "milliliters",
            "minimum": 1500,
            "target": 2000,
            "frequency": "daily",
            "repeatable": True,
            "serving": 250,
            "moments": ["morning", "afternoon", "evening"],
            "reminders": [{"local_time": "10:00"}, {"local_time": "15:30"}],
        },
    },
    "meditation": {
        "subcategory": "health.mental.meditation",
        "label": "Rutina de mañana",
        "due": every_day,
        "rate": 0.72,
        "trend": 0.2,
        "hour": 6.7,
        "stopwatch": True,
        "notes": ["Me costó concentrarme", "Muy tranquila hoy", "Con música suave"],
        "body": {
            "title": "Meditar al despertar",
            "unit": "minutes",
            "minimum": 10,
            "target": 15,
            "frequency": "daily",
            "reminders": [{"local_time": "06:30"}],
        },
    },
    "reading": {
        "subcategory": "education.self_taught.reading",
        "label": "Antes de dormir",
        "due": every_day,
        "rate": 0.97,
        "hour": 21.2,
        "notes": ["Capítulo largo", "No pude soltarlo", "Subrayé varias ideas"],
        "body": {
            "title": "Leer antes de dormir",
            "description": "Papel, nunca el celular.",
            "unit": "pages",
            "minimum": 10,
            "target": 20,
            "frequency": "daily",
            "reminders": [{"local_time": "21:00"}],
        },
    },
    "walk": {
        "subcategory": "health.physical.movement",
        "due": every_day,
        "rate": 0.8,
        "hour": 19,
        "step": 50,
        "body": {
            "title": "Caminar",
            "unit": "steps",
            "minimum": 6000,
            "target": 8000,
            "frequency": "daily",
        },
    },
    "sleep": {
        "subcategory": "health.physical.sleep",
        "label": "Antes de dormir",
        "due": every_day,
        "rate": 0.84,
        "trend": 0.05,
        "hour": 6.2,
        "body": {
            "title": "Dormir ocho horas",
            "unit": "yes_no",
            "minimum": 1,
            "target": 1,
            "frequency": "daily",
        },
    },
    "journal": {
        "subcategory": "health.emotional.journaling",
        "label": "Antes de dormir",
        "due": every_day,
        "rate": 0.62,
        "hour": 21.4,
        "from": date(2026, 9, 1),
        "body": {
            "title": "Escribir en mi diario",
            "unit": "yes_no",
            "minimum": 1,
            "target": 1,
            "frequency": "daily",
        },
    },
    "social": {
        "subcategory": "health.mental.social_media",
        "due": every_day,
        "rate": 0.74,
        "trend": 0.18,
        "hour": 20.8,
        "step": 5,
        "body": {
            "title": "Menos redes sociales",
            "unit": "minutes",
            "minimum": 60,
            "target": 30,
            "frequency": "daily",
        },
    },
    "coffee": {
        "subcategory": "health.physical.caffeine",
        "due": every_day,
        "rate": 0.88,
        "hour": 16,
        "body": {
            "title": "Menos café",
            "unit": "times",
            "minimum": 3,
            "target": 1,
            "frequency": "daily",
        },
    },
    "training": {
        "subcategory": "health.physical.training",
        "label": "Rutina de mañana",
        "due": on_weekdays(1, 3, 5),
        "rate": 0.9,
        "hour": 7.7,
        "step": 5,
        "notes": ["Subí de peso en sentadilla", "Con Camila", "Corta pero intensa"],
        "body": {
            "title": "Entrenar fuerza",
            "unit": "minutes",
            "minimum": 40,
            "target": 60,
            "frequency": "weekly",
            "schedule_days": [1, 3, 5],
            "times_per_period": 3,
            "reminders": [{"local_time": "06:00", "days": [1, 3, 5]}],
        },
    },
    "family": {
        "subcategory": "relationships.family.calls",
        "due": on_weekdays(3, 7),
        "rate": 0.88,
        "hour": 19.5,
        "body": {
            "title": "Llamar a mi familia",
            "unit": "times",
            "minimum": 1,
            "target": 1,
            "frequency": "weekly",
            "schedule_days": [1, 2, 3, 4, 5, 6, 7],
            "times_per_period": 2,
        },
    },
    "guitar": {
        "subcategory": "leisure.creativity.music",
        "due": on_weekdays(2, 4, 6),
        "rate": 0.82,
        "hour": 20,
        "step": 5,
        "stopwatch": True,
        "body": {
            "title": "Practicar guitarra",
            "unit": "minutes",
            "minimum": 20,
            "target": 30,
            "frequency": "weekly",
            "schedule_days": [1, 2, 3, 4, 5, 6, 7],
            "times_per_period": 3,
        },
    },
    "tidy": {
        "subcategory": "home.order.organizing",
        "due": on_weekdays(6),
        "rate": 0.85,
        "hour": 11.7,
        "body": {
            "title": "Ordenar mi espacio",
            "unit": "yes_no",
            "minimum": 1,
            "target": 1,
            "frequency": "weekly",
            "schedule_days": [6],
            "times_per_period": 1,
        },
    },
    "bonsai": {
        "subcategory": "own",
        "due": on_weekdays(7),
        "rate": 0.9,
        "hour": 9,
        "body": {
            "title": "Cuidar mi bonsái",
            "unit": "yes_no",
            "minimum": 1,
            "target": 1,
            "frequency": "weekly",
            "schedule_days": [7],
            "times_per_period": 1,
        },
    },
    "budget": {
        "subcategory": "money.spending.budget",
        "due": every_other_saturday,
        "rate": 0.95,
        "hour": 9.5,
        "body": {
            "title": "Revisar mi presupuesto",
            "unit": "yes_no",
            "minimum": 1,
            "target": 1,
            "frequency": "biweekly",
            "schedule_days": [6],
        },
    },
    "fund": {
        "subcategory": "money.saving.emergency_fund",
        "due": on_month_days(15),
        "rate": 0.97,
        "hour": 12.2,
        "step": 10000,
        "body": {
            "title": "Aportar al fondo de emergencia",
            "unit": "money",
            "currency": "cop",
            "minimum": 200000,
            "target": 300000,
            "frequency": "monthly",
            "monthly_mode": "month_days",
            "month_days": [15],
        },
    },
    "volunteer": {
        "subcategory": "purpose.contribution.volunteering",
        "due": on_month_days(20),
        "rate": 0.95,
        "hour": 15,
        "step": 10,
        "body": {
            "title": "Voluntariado en la biblioteca",
            "unit": "minutes",
            "minimum": 90,
            "target": 120,
            "frequency": "monthly",
            "monthly_mode": "any_day",
            "times_per_period": 1,
        },
    },
    "checkup": {
        "subcategory": "health.physical.checkups",
        "due": lambda day: day in (date(2026, 9, 10), date(2026, 11, 19)),
        "rate": 1,
        "hour": 10,
        "body": {
            "title": "Ir a control médico",
            "unit": "yes_no",
            "minimum": 1,
            "target": 1,
            "frequency": "quarterly",
        },
    },
    "french": {
        "subcategory": "education.complementary.study",
        "due": every_day,
        "to": date(2026, 10, 11),
        "rate": 0.45,
        "hour": 20.5,
        "step": 5,
        "body": {
            "title": "Estudiar francés",
            "unit": "minutes",
            "minimum": 15,
            "target": 25,
            "frequency": "daily",
        },
    },
    "deep_work": {
        "subcategory": "work.entrepreneurship.product",
        "label": "Mi tienda",
        "series": "deep_work",
        "checkpoint": ("store", Q3),
        "preset": "Bloque de tienda",
        "due": on_weekdays(1, 2, 3, 4, 5),
        "rate": 0.88,
        "body": {
            "title": "Trabajo profundo en mi tienda",
            "unit": "minutes",
            "minimum": 45,
            "target": 75,
            "frequency": "weekly",
            "schedule_days": [1, 2, 3, 4, 5],
            "times_per_period": 5,
        },
    },
    "english": {
        "subcategory": "education.complementary.classes",
        "series": "english",
        "checkpoint": ("english", Q3),
        "preset": "Clase",
        "due": on_weekdays(2, 4),
        "rate": 0.9,
        "body": {
            "title": "Clase de inglés",
            "unit": "minutes",
            "minimum": 30,
            "target": 50,
            "frequency": "weekly",
            "schedule_days": [2, 4],
            "times_per_period": 2,
        },
    },
}

BACKLOGS: dict[str, dict[str, list[str]]] = {
    "deep_work": {
        "Marca": [
            "Definir el nombre definitivo",
            "Elegir paleta de colores",
            "Dibujar tres opciones de logo",
            "Escribir la historia de la marca",
            "Diseñar la etiqueta del empaque",
        ],
        "Catálogo": [
            "Listar los primeros productos",
            "Calcular costos por producto",
            "Definir precios de lanzamiento",
            "Fotografiar las velas",
            "Fotografiar las cerámicas",
            "Editar las fotos",
            "Escribir descripciones de velas",
            "Escribir descripciones de cerámicas",
            "Organizar categorías",
        ],
        "Tienda en línea": [
            "Comparar plataformas",
            "Montar la plantilla",
            "Configurar pagos",
            "Configurar envíos",
            "Página de preguntas frecuentes",
            "Política de cambios",
            "Probar la compra en el celular",
            "Conectar el dominio",
            "Revisar textos con Camila",
        ],
        "Lanzamiento": [
            "Lista de correos de amigos",
            "Correo de bienvenida",
            "Calendario de publicaciones",
            "Video del proceso",
            "Preparar pedidos de prueba",
            "Descuento de apertura",
            "Anunciar la fecha",
        ],
        "Después de lanzar": [
            "Encuesta a primeros clientes",
            "Mejorar fotos con más visitas",
            "Kit de regalo de Navidad",
            "Negociar con el proveedor de cera",
            "Página para pedidos corporativos",
            "Plan de contenidos de enero",
            "Medir de dónde llegan las ventas",
            "Renovar el inventario de cerámica",
            "Diseñar la colección de marzo",
            "Buscar una feria local",
            "Guía de cuidado de las velas",
            "Automatizar el aviso de envío",
        ],
    },
    "english": {
        "Conversación": [
            "Presentar mi tienda",
            "Contar un viaje",
            "Simular una entrevista",
            "Debatir una noticia",
        ],
        "Gramática": [
            "Condicionales",
            "Tiempos perfectos",
            "Voz pasiva",
            "Conectores",
            "Verbos compuestos",
        ],
        "Examen": [
            "Simulacro de lectura",
            "Simulacro de escucha",
            "Ensayo con tiempo",
            "Repasar errores del simulacro",
        ],
    },
}

SESSION_NOTES = [
    "Sin celular rindió el doble",
    "Me interrumpieron a la mitad",
    "Quedó listo antes de lo pensado",
    "Falta revisar los detalles mañana",
]


# -------------------------------------------------------------------- vision

PHRASES = {
    2026: "Un año para construir lo mío con calma y constancia.",
    2027: "Crecer sin prisa: más salud, más tiempo con los míos y una tienda que se sostiene sola.",
}


def quarter(start: date, value: int | None = None, text: str | None = None) -> dict[str, Any]:
    out: dict[str, Any] = {"span": "quarter", "period_start": str(start)}
    if value is not None:
        out["expected_value"] = value
    if text is not None:
        out["expected_text"] = text
    return out


def half(start: date, value: int | None = None, text: str | None = None) -> dict[str, Any]:
    return {**quarter(start, value, text), "span": "half_year"}


H1, H2, Q1, Q2 = date(2027, 1, 1), date(2027, 7, 1), date(2027, 1, 1), date(2027, 4, 1)
Q3_27, Q4_27 = date(2027, 7, 1), date(2027, 10, 1)

OBJECTIVES: dict[int, dict[str, dict[str, Any]]] = {
    2026: {
        "laptop": {
            "images": 2,
            "body": {
                "area": "money",
                "type": "material",
                "title": "Comprar un portátil para trabajar",
                "item_model": "Portátil liviano de catorce pulgadas",
                "why": "El que tengo se apaga a mitad de las fotos de la tienda.",
                "verification": "El portátil está en mi escritorio, pagado de contado.",
                "priority": "high",
                "currency": "cop",
                "start_value": 0,
                "minimum": 4200000,
                "target": 4800000,
                "deadline": "2026-12-31",
                "checkpoints": [quarter(Q3, 900000), quarter(Q4, 4800000)],
            },
        },
        "weight": {
            "body": {
                "area": "health",
                "type": "physical",
                "title": "Volver a mi peso saludable",
                "why": "Quiero subir escaleras sin cansarme y dormir mejor.",
                "verification": "La báscula, cada domingo en ayunas.",
                "unit": "grams",
                "direction": "down",
                "start_value": 74000,
                "minimum": 70000,
                "target": 68000,
                "deadline": "2026-12-31",
                "checkpoints": [quarter(Q3, 73000), quarter(Q4, 69000)],
            },
        },
        "books": {
            "habit": "reading",
            "body": {
                "area": "education",
                "type": "measurable",
                "title": "Leer más que el año pasado",
                "why": "Leer me baja el ruido del día.",
                "verification": "Las páginas que suma mi hábito de lectura.",
                "priority": "low",
                "unit": "pages",
                "start_value": 0,
                "minimum": 1800,
                "target": 2400,
                "deadline": "2026-12-31",
                "checkpoints": [quarter(Q3, 500), quarter(Q4, 2200)],
            },
        },
        "store": {
            "images": 3,
            "body": {
                "area": "work",
                "type": "achievement",
                "title": "Lanzar mi tienda en línea",
                "why": "Quiero vivir de lo que hago con las manos.",
                "verification": "La tienda está publicada y recibe pedidos de desconocidos.",
                "priority": "high",
                "deadline": "2026-12-31",
                "checkpoints": [
                    quarter(Q3, text="Marca y catálogo definidos"),
                    quarter(Q4, text="Tienda abierta con las primeras ventas"),
                ],
            },
        },
        "english": {
            "body": {
                "area": "education",
                "type": "achievement",
                "title": "Certificar mi inglés",
                "why": "Para hablar con proveedores de otros países.",
                "verification": "El certificado con nivel intermedio alto.",
                "deadline": "2026-12-31",
                "checkpoints": [
                    quarter(Q3, text="Retomar las clases"),
                    quarter(Q4, text="Presentar el examen"),
                ],
            },
        },
        "anniversary": {
            "body": {
                "area": "relationships",
                "type": "achievement",
                "title": "Celebrar el aniversario de mis papás",
                "why": "Cumplen treinta años juntos y nunca les hemos hecho una fiesta.",
                "verification": "La fiesta se hizo con toda la familia.",
                "deadline": "2026-11-30",
                "checkpoints": [quarter(Q4, text="Fiesta sorpresa en la finca")],
            },
        },
        "studio": {
            "body": {
                "area": "home",
                "type": "achievement",
                "title": "Montar mi estudio en casa",
                "why": "Trabajar en el comedor me tiene la espalda destruida.",
                "verification": "Escritorio, silla y buena luz en el cuarto de atrás.",
                "deadline": "2026-12-20",
            },
        },
        "surf": {
            "body": {
                "area": "leisure",
                "type": "achievement",
                "title": "Aprender a surfear",
                "why": "Siempre lo he aplazado.",
                "verification": "Pararme en la tabla tres veces seguidas.",
                "priority": "low",
                "deadline": "2026-12-31",
            },
        },
    },
    2027: {
        "trip": {
            "images": 3,
            "body": {
                "area": "leisure",
                "type": "material",
                "title": "Viajar a Japón con Camila",
                "item_model": "Dos semanas en primavera",
                "why": "Lo soñamos desde el colegio.",
                "verification": "Las fotos bajo los cerezos.",
                "priority": "high",
                "currency": "cop",
                "start_value": 0,
                "minimum": 14000000,
                "target": 16000000,
                "deadline": "2027-10-31",
                "checkpoints": [
                    half(H1, 8000000),
                    quarter(Q1, 4000000),
                    quarter(Q2, 8000000),
                    quarter(Q3_27, 13000000),
                ],
            },
        },
        "sales": {
            "images": 2,
            "body": {
                "area": "work",
                "type": "measurable",
                "title": "Que la tienda pague mi sueldo",
                "why": "Para dejar los trabajos que no me gustan.",
                "verification": "Ventas del año en el panel de la tienda.",
                "priority": "high",
                "unit": "money",
                "currency": "cop",
                "start_value": 0,
                "minimum": 36000000,
                "target": 48000000,
                "deadline": "2027-12-31",
                "checkpoints": [
                    half(H1, 18000000),
                    quarter(Q1, 7000000),
                    quarter(Q2, 18000000),
                    half(H2, 48000000),
                    quarter(Q3_27, 31000000),
                    quarter(Q4_27, 48000000),
                ],
            },
        },
        "race": {
            "body": {
                "area": "health",
                "type": "physical",
                "title": "Correr una media maratón",
                "why": "Quiero sentir que mi cuerpo puede.",
                "verification": "Medalla y tiempo oficial de la carrera.",
                "unit": "meters",
                "start_value": 3000,
                "minimum": 18000,
                "target": 21000,
                "deadline": "2027-09-30",
                "checkpoints": [quarter(Q1, 8000), quarter(Q2, 14000), quarter(Q3_27, 21000)],
            },
        },
        "sleep_well": {
            "body": {
                "area": "health",
                "type": "achievement",
                "title": "Dormir sin pantallas en el cuarto",
                "why": "Amanezco cansada cuando me duermo con el celular.",
                "verification": "El cargador vive en la sala.",
                "deadline": "2027-06-30",
                "checkpoints": [quarter(Q1, text="El celular duerme en la sala")],
            },
        },
        "sister": {
            "body": {
                "area": "relationships",
                "type": "achievement",
                "title": "Un viaje solo con mi hermana",
                "why": "Hace años no pasamos tiempo las dos.",
                "verification": "Un fin de semana largo juntas.",
                "deadline": "2027-08-31",
                "checkpoints": [quarter(Q2, text="Destino y fechas reservados")],
            },
        },
        "ceramics": {
            "body": {
                "area": "education",
                "type": "achievement",
                "title": "Terminar el diplomado de cerámica",
                "why": "Quiero hacer piezas grandes para la tienda.",
                "verification": "El diploma y mi primera colección.",
                "deadline": "2027-11-30",
                "checkpoints": [
                    half(H1, text="Primer módulo aprobado"),
                    half(H2, text="Colección final entregada"),
                ],
            },
        },
        "fund_year": {
            "habit": "fund",
            "body": {
                "area": "money",
                "type": "measurable",
                "title": "Seis meses de gastos guardados",
                "why": "Para que un mal mes no me quite el sueño.",
                "verification": "El saldo del fondo de emergencia.",
                "unit": "money",
                "currency": "cop",
                "start_value": 0,
                "minimum": 3000000,
                "target": 3600000,
                "deadline": "2027-12-31",
                "checkpoints": [half(H1, 1800000), half(H2, 3600000)],
            },
        },
        "library": {
            "body": {
                "area": "purpose",
                "type": "measurable",
                "title": "Cien horas en la biblioteca del barrio",
                "why": "Los niños que van me recuerdan por qué empecé.",
                "verification": "El registro de voluntarios.",
                "unit": "minutes",
                "start_value": 0,
                "minimum": 4800,
                "target": 6000,
                "deadline": "2027-12-31",
                "checkpoints": [half(H1, 3000), half(H2, 6000)],
            },
        },
        "balcony": {
            "body": {
                "area": "home",
                "type": "achievement",
                "title": "Llenar el balcón de plantas",
                "why": "Quiero desayunar rodeada de verde.",
                "verification": "Diez matas vivas en diciembre.",
                "priority": "low",
                "deadline": "2027-12-31",
                "checkpoints": [quarter(Q2, text="Materas y riego instalados")],
            },
        },
        "songs": {
            "body": {
                "area": "leisure",
                "type": "measurable",
                "title": "Tocar doce canciones completas",
                "why": "Para la próxima reunión con mis amigos.",
                "verification": "Grabadas de principio a fin.",
                "unit": "times",
                "start_value": 0,
                "minimum": 8,
                "target": 12,
                "deadline": "2027-12-31",
                "checkpoints": [half(H1, 5), half(H2, 12)],
            },
        },
    },
}

# What the quarterly review of October decided about the third quarter.
REVIEW: dict[str, dict[str, Any]] = {
    "laptop": {"decision": "keep", "note": "Voy a buen ritmo."},
    "weight": {"decision": "adjust", "missing": "catch_up", "note": "Retomo los domingos."},
    "books": {"decision": "keep"},
    "store": {"decision": "keep", "note": "La marca quedó lista a tiempo."},
}
DROP_NOTE = "Este año preferí invertir ese tiempo en la tienda."


def _weights() -> Iterator[tuple[date, int, str | None]]:
    values = [73900, 73600, 73500, 73100, 72800, 72900, 72400, 72100, 71900, 71500, 71600]
    values += [71200, 70900, 70600, 70500, 70200, 70100]
    notes = {0: "Punto de partida", 5: "Semana de cumpleaños", 15: "Ya me queda el pantalón"}
    for index, value in enumerate(values):
        yield date(2026, 9, 6) + timedelta(days=7 * index), value, notes.get(index)


OBJECTIVE_READINGS = {"weight": list(_weights())}

SAVINGS_PLAN = {
    "name": "Ahorro para el portátil",
    "total": 4800000,
    "starting_amount": 350000,
    "deadline": "2026-12-31",
    "frequency": "biweekly",
    "day": 5,
    "fill_checkpoints": False,
}
SAVINGS = [
    (date(2026, 9, 4), 450000, None),
    (date(2026, 9, 18), 450000, None),
    (date(2026, 10, 2), 500000, "Vendí la bicicleta vieja"),
    (date(2026, 10, 16), 400000, None),
    (date(2026, 10, 30), 450000, None),
    (date(2026, 11, 6), -200000, "Arreglo de la nevera"),
    (date(2026, 11, 13), 450000, None),
    (date(2026, 11, 27), 500000, "Primeras ventas de la tienda"),
    (date(2026, 12, 11), 550000, None),
    (date(2026, 12, 24), 400000, "Prima de Navidad"),
]


# --------------------------------------------------------------------- goals


def outcome(
    title: str, unit: str, start: int, minimum: int, target: int, direction: str = "up"
) -> dict[str, Any]:
    out = {"title": title, "kind": "outcome", "unit": unit, "direction": direction}
    return {**out, "start_value": start, "minimum": minimum, "target": target}


def process(
    title: str, source: str, minimum: int, target: int, habit: str | None = None
) -> dict[str, Any]:
    out: dict[str, Any] = {"title": title, "kind": "process", "process_source": source}
    if habit:
        out["habit"] = habit
    return {**out, "minimum": minimum, "target": target}


QUARTER_GOAL = {
    "title": "Abrir la tienda y vender",
    "why": "Es el paso que convierte la idea en un trabajo.",
    "verification": "La tienda está abierta y hay pedidos pagados.",
    "notes": "Los viernes reviso avances con Camila.",
    "metrics": [
        outcome("Pedidos pagados", "times", 0, 20, 30),
        process("Tareas del trimestre", "task_progress", 80, 100),
        process("Avance de los planes de sesión", "plan_progress", 30, 60),
        process("Minutos de trabajo profundo", "habit_total", 3000, 4200, "deep_work"),
    ],
}
QUARTER_SUBGOALS: dict[str, dict[str, Any]] = {
    "sub_marketing": {
        "body": {
            "category": "work.career",
            "title": "Que la gente conozca la marca",
            "why": "Sin visitas no hay ventas.",
            "verification": "Seguidores de la cuenta de la tienda.",
            "metrics": [outcome("Seguidores", "times", 40, 300, 500)],
        },
    },
    "sub_suppliers": {
        "body": {
            "category": "work.entrepreneurship",
            "title": "Tener proveedores confiables",
            "why": "En diciembre no puedo quedarme sin cera.",
            "verification": "Acuerdos firmados.",
            "metrics": [outcome("Acuerdos firmados", "times", 0, 2, 3)],
        },
    },
}

STORE_TASKS: dict[str, list[tuple[str, date, Any]]] = {
    "Preparar": [
        ("Registrar la marca", date(2026, 10, 9), date(2026, 10, 7)),
        ("Abrir cuenta bancaria del negocio", date(2026, 10, 14), date(2026, 10, 15)),
        ("Sesión de fotos de producto", date(2026, 10, 23), date(2026, 10, 22)),
        ("Comprar empaques", date(2026, 10, 30), date(2026, 10, 28)),
    ],
    "Abrir": [
        ("Publicar la tienda", date(2026, 11, 13), date(2026, 11, 12)),
        ("Invitar a los primeros clientes", date(2026, 11, 16), date(2026, 11, 16)),
        ("Resolver el envío a otras ciudades", date(2026, 11, 27), date(2026, 12, 2)),
    ],
    "Vender": [
        ("Campaña de Navidad", date(2026, 12, 4), date(2026, 12, 4)),
        ("Feria de diciembre en el parque", date(2026, 12, 19), date(2026, 12, 19)),
        ("Responder reseñas pendientes", date(2026, 12, 28), None),
        ("Cerrar cuentas del trimestre", date(2026, 12, 30), None),
        ("Inventario de fin de año", date(2026, 12, 31), None),
    ],
}
ENGLISH_TASKS: dict[str, list[tuple[str, date, Any]]] = {
    "Examen": [
        ("Inscribirme al examen", date(2026, 10, 20), date(2026, 10, 19)),
        ("Primer simulacro completo", date(2026, 11, 15), date(2026, 11, 14)),
        ("Segundo simulacro completo", date(2026, 12, 13), date(2026, 12, 13)),
        ("Presentar el examen oficial", date(2026, 12, 29), None),
    ],
}


def done_tasks() -> Iterator[tuple[str, date]]:
    for stages in (STORE_TASKS, ENGLISH_TASKS):
        for tasks in stages.values():
            for title, _due, done in tasks:
                if done is not None:
                    yield title, done


def month(start: date, area: str | None = None) -> dict[str, Any]:
    out = {"horizon": "monthly", "period_start": str(start)}
    return {**out, "area": area} if area else out


MONTHLY_ON = {
    "september": date(2026, 9, 1),
    "october": date(2026, 9, 29),
    "november": date(2026, 10, 30),
    "december": date(2026, 11, 29),
    "january": date(2026, 12, 26),
}
MONTHLY: dict[str, dict[str, Any]] = {
    "september": {
        "habits": ["meditation", "journal"],
        "body": {
            **month(date(2026, 9, 1), "health"),
            "title": "Empezar el día con calma",
            "why": "Septiembre viene pesado y no quiero arrancar corriendo.",
            "verification": "Mis registros de meditación y diario.",
            "metrics": [
                process("Meditar casi todos los días", "habit_compliance", 60, 90, "meditation"),
                process("Minutos meditados", "habit_total", 220, 350, "meditation"),
            ],
        },
    },
    "october": {
        "under_quarter": True,
        "body": {
            **month(date(2026, 10, 1)),
            "title": "Catálogo listo para publicar",
            "why": "Sin catálogo no hay tienda.",
            "verification": "Productos con foto, precio y descripción.",
            "metrics": [outcome("Productos listos", "times", 0, 16, 24)],
        },
    },
    "november": {
        "under_quarter": True,
        "body": {
            **month(date(2026, 11, 1)),
            "title": "Mis primeras ventas",
            "why": "Quiero comprobar que a alguien más le gusta.",
            "verification": "Pedidos pagados en noviembre.",
            "metrics": [outcome("Pedidos del mes", "times", 0, 8, 12)],
        },
    },
    "december": {
        "habits": ["training", "sleep", "walk"],
        "body": {
            **month(date(2026, 12, 1), "health"),
            "title": "Cerrar el año con energía",
            "why": "Diciembre siempre me descuadra y este año no quiero.",
            "verification": "Entrenos, descanso y cómo me siento.",
            "metrics": [
                process("Constancia en el entrenamiento", "habit_compliance", 70, 95, "training"),
                process("Noches bien dormidas", "habit_compliance", 70, 90, "sleep"),
                process("Pasos del mes", "habit_total", 160000, 230000, "walk"),
                outcome("Flexiones seguidas", "times", 6, 12, 18),
            ],
        },
    },
    "january": {
        "habits": ["budget"],
        "body": {
            **month(date(2027, 1, 1), "money"),
            "title": "Ordenar mis finanzas",
            "why": "Enero es el mes de poner las cuentas en su lugar.",
            "verification": "Presupuesto del año escrito y deudas al día.",
            "metrics": [
                outcome("Deudas pequeñas pagadas", "times", 0, 2, 3),
            ],
        },
    },
}

GOAL_READINGS: dict[str, list[tuple[date, int]]] = {
    "october": [(date(2026, 10, d), v) for d, v in ((8, 5), (15, 11), (23, 18), (30, 25))],
    "november": [(date(2026, 11, d), v) for d, v in ((14, 3), (20, 6), (29, 9))],
    "december": [(date(2026, 12, d), v) for d, v in ((5, 8), (12, 10), (19, 13), (26, 15))],
    "quarter": [
        (date(2026, 11, 14), 3),
        (date(2026, 11, 29), 9),
        (date(2026, 12, 8), 15),
        (date(2026, 12, 20), 24),
        (date(2026, 12, 27), 27),
    ],
    "sub_marketing": [
        (date(2026, 10, 15), 95),
        (date(2026, 11, 15), 210),
        (date(2026, 12, 1), 290),
        (date(2026, 12, 22), 385),
    ],
    "sub_suppliers": [(date(2026, 10, 27), 1), (date(2026, 12, 3), 2)],
}

ROUTINE = [
    (
        1,
        "Pierna",
        ["Sentadilla, cuatro series", "Peso muerto", "Zancadas", "Puente de glúteo", "Estirar"],
    ),
    (3, "Empuje", ["Flexiones", "Press con mancuernas", "Elevaciones laterales", "Plancha"]),
    (5, "Tracción", ["Remo con banda", "Dominadas asistidas", "Curl de bíceps", "Estirar espalda"]),
]

FAILED_WEEK, RETRY_WEEK = date(2026, 12, 14), date(2026, 12, 28)


def _week(
    area: str,
    title: str,
    metric: str,
    levels: tuple[int, int],
    result: int,
    unit: str = "times",
    why: str = "Es lo que más mueve la semana.",
    check: str = "La cuenta que llevo aquí mismo.",
) -> dict[str, Any]:
    return {
        "area": area,
        "title": title,
        "metric": metric,
        "levels": levels,
        "result": result,
        "unit": unit,
        "why": why,
        "check": check,
    }


_WEEKS = [
    _week("home", "Sacar lo que no uso", "Cajas donadas", (2, 4), 4),
    _week("work", "Hablar con posibles clientes", "Conversaciones", (3, 5), 5),
    _week("relationships", "Ver a mis amigos", "Planes con amigos", (1, 2), 2),
    _week("money", "Semana sin domicilios", "Comidas en casa", (10, 14), 12),
    _week("work", "Fotos del primer lote", "Productos fotografiados", (6, 10), 10),
    _week("education", "Avanzar el curso de fotografía", "Lecciones vistas", (3, 5), 4),
    _week("work", "Escribir el catálogo", "Descripciones", (8, 12), 12),
    _week("health", "Cocinar para toda la semana", "Almuerzos preparados", (3, 5), 5),
    _week("leisure", "Volver a tocar en público", "Canciones ensayadas", (2, 3), 3),
    _week("work", "Abrir la tienda", "Pruebas de compra", (3, 5), 5),
    _week(
        "relationships", "Organizar la fiesta de mis papás", "Invitados confirmados", (15, 25), 22
    ),
    _week("work", "Atender los primeros pedidos", "Pedidos enviados", (5, 8), 8),
    _week("home", "Armar el árbol y la casa", "Cuartos listos", (2, 3), 3),
    _week("work", "Pedidos de Navidad", "Pedidos despachados", (6, 10), 9),
    _week("education", "Preparar el examen de inglés", "Simulacros", (3, 5), 1),
    _week("relationships", "Tiempo en familia", "Comidas juntos", (3, 5), 5),
    _week(
        "education",
        "Preparar el examen de inglés",
        "Simulacros",
        (2, 3),
        3,
        why="La semana de la feria no me dejó y el examen es ya.",
    ),
]
WEEKLY = {date(2026, 9, 7) + timedelta(days=7 * n): week for n, week in enumerate(_WEEKS)}

PROTECTED = ["reading", "coffee", "water", "sleep"]

# Not done yesterday, so its streak ends and the account has that notice to show.
MISSED_YESTERDAY = "walk"
