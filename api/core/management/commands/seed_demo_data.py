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
    "Pomodoro corto": {"work_minutes": 25, "break_minutes": 5, "cycles": 1},
}

CALENDARS = [
    ("Personal", "#4f7a65", True),
    ("Tienda", "#b5657a", True),
    ("Cumpleaños", "#c98d52", False),
]
# key: calendar, title, ISO weekdays, start hour, minutes. Two blocks never overlap.
SERIES: dict[str, tuple[str, str, tuple[int, ...], float, int]] = {
    "deep_work": ("Tienda", "Trabajo profundo: tienda", (1, 2, 3, 4, 5), 9, 90),
    "english": ("Personal", "Clase de inglés", (2, 4), 18, 60),
    "suppliers": ("Tienda", "Llamada con proveedores", (3,), 11.5, 45),
    "lunch": ("Personal", "Almuerzo con Camila", (5,), 12.5, 60),
    "market": ("Personal", "Mercado de la semana", (6,), 10, 90),
    "content": ("Tienda", "Crear contenido de la tienda", (1, 3), 15, 60),
    "ceramics_class": ("Personal", "Taller de cerámica", (2, 6), 7, 75),
    "finances": ("Personal", "Hora de las finanzas", (2, 5), 16, 45),
    "planning": ("Tienda", "Planear la semana", (1, 2), 8.25, 40),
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


ALL = (1, 2, 3, 4, 5, 6, 7)
MORE_FROM = date(2026, 11, 16)

# More of the everyday, several in one subcategory, so the lists and Today look full.
# key: subcategory, title, unit, minimum (or limit), target, ISO weekdays, rate, hour, step
_MORE: dict[str, tuple[str, str, str, int, int, tuple[int, ...], float, float, int]] = {
    "water_wake": (
        "health.physical.hydration",
        "Agua al despertar",
        "milliliters",
        250,
        500,
        ALL,
        0.9,
        6.3,
        50,
    ),
    "herbal": (
        "health.physical.hydration",
        "Infusión sin azúcar",
        "milliliters",
        200,
        400,
        ALL,
        0.7,
        17,
        50,
    ),
    "breaks_walk": (
        "health.physical.movement",
        "Pausas activas",
        "minutes",
        5,
        15,
        ALL,
        0.75,
        11,
        5,
    ),
    "bike": (
        "health.physical.movement",
        "Montar en bicicleta",
        "minutes",
        30,
        45,
        (2, 6),
        0.8,
        7,
        5,
    ),
    "vegetables": ("health.physical.nutrition", "Comer verduras", "times", 2, 3, ALL, 0.8, 13, 1),
    "fruit": ("health.physical.nutrition", "Comer fruta", "times", 1, 2, ALL, 0.85, 10, 1),
    "breakfast": (
        "health.physical.nutrition",
        "Desayunar en casa",
        "yes_no",
        1,
        1,
        ALL,
        0.88,
        7.4,
        1,
    ),
    "stretch": (
        "health.physical.flexibility",
        "Estirar la espalda",
        "minutes",
        5,
        10,
        ALL,
        0.7,
        6.9,
        1,
    ),
    "yoga": ("health.physical.flexibility", "Yoga suave", "yes_no", 1, 1, (2, 4), 0.8, 18.8, 1),
    "gratitude": (
        "health.emotional.gratitude",
        "Tres cosas que agradezco",
        "times",
        1,
        3,
        ALL,
        0.75,
        21.5,
        1,
    ),
    "thanks": (
        "health.emotional.gratitude",
        "Dar las gracias a alguien",
        "yes_no",
        1,
        1,
        ALL,
        0.7,
        18,
        1,
    ),
    "essay": (
        "education.self_taught.reading",
        "Leer sobre negocios",
        "minutes",
        10,
        20,
        ALL,
        0.7,
        13.5,
        5,
    ),
    "poem": (
        "education.self_taught.reading",
        "Leer poesía",
        "pages",
        2,
        5,
        (2, 5, 7),
        0.75,
        20.9,
        1,
    ),
    "ceramics": (
        "education.self_taught.study",
        "Curso de cerámica",
        "minutes",
        20,
        40,
        (2, 4),
        0.8,
        19.4,
        5,
    ),
    "plan_day": (
        "work.productivity.planning",
        "Planear el día",
        "yes_no",
        1,
        1,
        (1, 2, 3, 4, 5),
        0.9,
        8.2,
        1,
    ),
    "plan_top": (
        "work.productivity.planning",
        "Elegir mis tres prioridades",
        "yes_no",
        1,
        1,
        (1, 2, 3, 4, 5),
        0.82,
        8.3,
        1,
    ),
    "posts": (
        "work.entrepreneurship.marketing",
        "Publicar en la tienda",
        "times",
        1,
        2,
        (2, 4, 6),
        0.8,
        12,
        1,
    ),
    "photos": (
        "work.entrepreneurship.marketing",
        "Fotografiar productos",
        "minutes",
        20,
        40,
        (2, 5),
        0.75,
        15,
        5,
    ),
    "expenses": ("money.spending.tracking", "Anotar mis gastos", "yes_no", 1, 1, ALL, 0.8, 20.6, 1),
    "receipts": (
        "money.spending.tracking",
        "Guardar las facturas",
        "times",
        1,
        1,
        (2, 5),
        0.85,
        18.2,
        1,
    ),
    "bed": ("home.order.organizing", "Tender la cama", "yes_no", 1, 1, ALL, 0.94, 6.6, 1),
    "desk": (
        "home.order.organizing",
        "Despejar el escritorio",
        "minutes",
        5,
        10,
        ALL,
        0.72,
        17.8,
        1,
    ),
    "dishes": (
        "home.cleaning.dishes",
        "Lavar la loza de la noche",
        "yes_no",
        1,
        1,
        ALL,
        0.86,
        20.2,
        1,
    ),
    "friends": (
        "relationships.friendships.contact",
        "Escribir a una amiga",
        "times",
        1,
        1,
        (2, 6),
        0.85,
        19.2,
        1,
    ),
    "no_bed_phone": (
        "health.mental.social_media",
        "Nada de redes en la cama",
        "minutes",
        15,
        0,
        ALL,
        0.72,
        21.1,
        5,
    ),
    "no_reels": (
        "health.mental.social_media",
        "Menos videos cortos",
        "minutes",
        30,
        10,
        ALL,
        0.7,
        14,
        5,
    ),
    "series": (
        "health.mental.screens",
        "Menos series entre semana",
        "minutes",
        60,
        30,
        ALL,
        0.76,
        20.7,
        5,
    ),
    "late_coffee": (
        "health.physical.caffeine",
        "Sin café después de las cuatro",
        "times",
        1,
        0,
        ALL,
        0.85,
        17.5,
        1,
    ),
    "soda": ("health.physical.sugar", "Menos gaseosa", "times", 1, 0, ALL, 0.8, 13.2, 1),
    "sweets": ("health.physical.sugar", "Menos dulces", "times", 2, 1, ALL, 0.75, 16.5, 1),
    "takeout": ("money.spending.takeout", "Menos domicilios", "times", 1, 0, ALL, 0.86, 20.1, 1),
    "impulse": (
        "money.spending.shopping",
        "Menos compras por impulso",
        "times",
        1,
        0,
        ALL,
        0.88,
        19.8,
        1,
    ),
    "complaints": (
        "health.emotional.complaining",
        "Quejarme menos",
        "times",
        3,
        1,
        ALL,
        0.7,
        18.6,
        1,
    ),
    "postpone": (
        "work.productivity.procrastination",
        "Dejar de aplazar tareas",
        "times",
        2,
        1,
        ALL,
        0.7,
        17.2,
        1,
    ),
}
for _key, (_sub, _title, _unit, _low, _high, _days, _rate, _hour, _step) in _MORE.items():
    HABITS[_key] = {
        "subcategory": _sub,
        "from": MORE_FROM,
        "stopwatch": _unit == "minutes" and _low <= _high,
        "stopwatch_share": 0.35,
        "due": every_day if _days == ALL else on_weekdays(*_days),
        "rate": _rate,
        "hour": _hour,
        "step": _step,
        "body": {
            "title": _title,
            "unit": _unit,
            "minimum": _low,
            "target": _high,
            **(
                {"frequency": "daily"}
                if _days == ALL
                else {
                    "frequency": "weekly",
                    "schedule_days": list(_days),
                    "times_per_period": len(_days),
                }
            ),
        },
    }


# Calendar habits whose blocks carry focus sessions besides the store and the English class.
# key and series: subcategory, title, minimum, target, ISO weekdays, rate
_BLOCKS: dict[str, tuple[str, str, int, int, tuple[int, ...], float]] = {
    "content": ("work.entrepreneurship.marketing", "Crear contenido", 25, 50, (1, 3), 0.9),
    "ceramics_class": ("education.self_taught.study", "Taller de cerámica", 40, 60, (2, 6), 0.9),
    "finances": ("work.productivity.focus", "Hora de las finanzas", 20, 35, (2, 5), 0.85),
    "planning": ("work.productivity.planning", "Planear la semana", 15, 30, (1, 2), 0.95),
}
for _key, (_sub, _title, _low, _high, _days, _rate) in _BLOCKS.items():
    HABITS[_key] = {
        "subcategory": _sub,
        "series": _key,
        "preset": "Pomodoro corto",
        # A calendar habit works for a goal, or a checkpoint, of its area.
        "serves": (
            ("checkpoint", "english") if _sub.startswith("education") else ("goal", "quarter")
        ),
        "from": MORE_FROM,
        "due": on_weekdays(*_days),
        "rate": _rate,
        "body": {
            "title": _title,
            "unit": "minutes",
            "minimum": _low,
            "target": _high,
            "frequency": "weekly",
            "schedule_days": list(_days),
            "times_per_period": len(_days),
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
    "content": {
        "Ideas": ["Video del taller", "Cómo se hace una vela", "Antes y después", "Mi escritorio"],
        "Por publicar": ["Fotos de la feria", "Preguntas de clientes", "Receta de aromas"],
    },
    "ceramics_class": {
        "Torno": ["Centrar la arcilla", "Levantar paredes", "Hacer un cuenco", "Retornear"],
        "Esmaltes": ["Probar tres azules", "Mate contra brillante", "Registrar temperaturas"],
    },
    "finances": {
        "Cada mes": ["Pagar servicios", "Revisar la tarjeta", "Separar impuestos"],
        "Año nuevo": ["Presupuesto del año", "Meta de ahorro del viaje", "Comparar bancos"],
    },
    "planning": {
        "Semana": ["Revisar pendientes", "Elegir tres prioridades", "Bloquear la agenda"],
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


def months(values: dict[int, int]) -> list[dict[str, Any]]:
    """The months of 2027 with what each one expects."""
    return [{**quarter(date(2027, m, 1), v), "span": "month"} for m, v in values.items()]


H1, H2, Q1, Q2 = date(2027, 1, 1), date(2027, 7, 1), date(2027, 1, 1), date(2027, 4, 1)
Q3_27, Q4_27 = date(2027, 7, 1), date(2027, 10, 1)

# What each image of an objective is, by its key: the first one is its cover.
OBJECTIVE_IMAGES: dict[str, list[tuple[str, str]]] = {
    "laptop": [
        ("El que quiero", "Liviano y con buena batería, para trabajar fuera de casa."),
        ("Mi escritorio nuevo", "Así quiero que se vea cuando llegue."),
    ],
    "weight": [("Subir sin cansarme", "La loma de la casa, sin parar a mitad de camino.")],
    "books": [("Mi rincón de lectura", "La silla junto a la ventana, con el libro de turno.")],
    "store": [
        ("La vitrina", "Así imagino la página de inicio de la tienda."),
        ("El primer pedido", "La caja lista para enviar, con una nota escrita a mano."),
        ("Las fotos del producto", "Luz de mañana y fondo claro."),
    ],
    "english": [("El certificado", "El que voy a colgar al lado del escritorio.")],
    "anniversary": [("La mesa larga", "Toda la familia junta, como en la casa de antes.")],
    "studio": [("El estudio", "El cuarto de atrás, con la pared blanca y la lámpara.")],
    "surf": [("Mi primera ola", "De pie en la tabla, aunque sea tres segundos.")],
    "trip": [
        ("Kioto en otoño", "El camino de hojas rojas que queremos recorrer."),
        ("El tren", "De Tokio a Kioto, con ventana del lado de la montaña."),
        ("La cena", "Un sitio pequeño, de barra, sin reserva."),
    ],
    "sales": [
        ("El tablero de ventas", "La línea que quiero ver subir cada mes."),
        ("El taller", "Más espacio para empacar los pedidos."),
    ],
    "race": [("La meta", "Cruzar la línea corriendo, no caminando.")],
    "sleep_well": [("El cuarto sin pantallas", "El celular se queda cargando en la sala.")],
    "sister": [("Las dos en la playa", "Tres días sin trabajo y sin afanes.")],
    "ceramics": [("Mi primera vajilla", "Cuatro platos hechos por mí, aunque no queden iguales.")],
    "fund_year": [("Tranquilidad", "Saber que un mes difícil no me desordena la vida.")],
    "library": [("La mesa del fondo", "La que siempre está libre en la tarde.")],
    "balcony": [("El balcón verde", "Helechos arriba y suculentas donde pega el sol.")],
    "songs": [("La guitarra", "Doce canciones de principio a fin, sin mirar los acordes.")],
    "workshop": [("La mesa del taller", "Ocho puestos, cera, mechas y café para todos.")],
    "english_talk": [("La videollamada", "Responder tranquila, sin traducir en la cabeza.")],
    "parents": [("El almuerzo del domingo", "La sopa de mi mamá y la sobremesa larga.")],
    "debts": [("La última cuota", "El recibo que voy a guardar de recuerdo.")],
    "home_kitchen": [("La cocina", "Mesón claro y repisas abiertas.")],
    "mentor": [("La primera reunión", "Un café y su cuaderno de ideas.")],
    "strong": [("La barra del parque", "La barbilla por encima, una sola vez, bien hecha.")],
}

OBJECTIVES: dict[int, dict[str, dict[str, Any]]] = {
    2026: {
        "laptop": {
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
                "checkpoints": [
                    quarter(Q1, 8000),
                    quarter(Q2, 14000),
                    quarter(Q3_27, 21000),
                    *months({1: 4000, 2: 6000, 3: 8000}),
                ],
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
                "checkpoints": [
                    quarter(Q1, text="El celular duerme en la sala"),
                    quarter(Q2, text="Un mes completo sin recaídas"),
                ],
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
                "checkpoints": [
                    quarter(Q1, text="Destino elegido entre las dos"),
                    quarter(Q2, text="Destino y fechas reservados"),
                    quarter(Q3_27, text="El viaje, sin computador"),
                ],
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
                    quarter(Q1, text="Torno básico dominado"),
                    quarter(Q2, text="Primer módulo aprobado"),
                    half(H2, text="Colección final entregada"),
                    quarter(Q3_27, text="Esmaltes propios probados"),
                    quarter(Q4_27, text="Colección final entregada"),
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
                "checkpoints": [
                    half(H1, 1800000),
                    quarter(Q1, 900000),
                    quarter(Q2, 1800000),
                    half(H2, 3600000),
                    quarter(Q3_27, 2700000),
                    quarter(Q4_27, 3600000),
                    *months({m: 300000 * m for m in range(1, 13)}),
                ],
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
                "checkpoints": [
                    half(H1, 3000),
                    quarter(Q1, 1500),
                    quarter(Q2, 3000),
                    half(H2, 6000),
                    quarter(Q3_27, 4500),
                    quarter(Q4_27, 6000),
                ],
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
                "checkpoints": [
                    quarter(Q1, text="Medir el balcón y elegir las matas"),
                    quarter(Q2, text="Materas y riego instalados"),
                    quarter(Q3_27, text="Las primeras cinco matas"),
                    quarter(Q4_27, text="Diez matas vivas"),
                ],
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
                "checkpoints": [
                    half(H1, 5),
                    quarter(Q1, 2),
                    quarter(Q2, 5),
                    half(H2, 12),
                    quarter(Q3_27, 8),
                    quarter(Q4_27, 12),
                ],
            },
        },
        "workshop": {
            "body": {
                "area": "work",
                "type": "achievement",
                "title": "Dar mi primer taller de velas",
                "why": "Quiero enseñar lo que aprendí.",
                "verification": "Un taller con diez personas inscritas.",
                "deadline": "2027-12-31",
                "checkpoints": [
                    quarter(Q1, text="Temario y lugar definidos"),
                    quarter(Q2, text="Primer taller realizado"),
                    quarter(Q3_27, text="Segundo grupo abierto"),
                    quarter(Q4_27, text="Un taller cada mes"),
                ],
            },
        },
        "english_talk": {
            "body": {
                "area": "education",
                "type": "achievement",
                "title": "Atender un cliente en inglés",
                "why": "El examen fue el comienzo, ahora toca usarlo.",
                "verification": "Una venta cerrada en inglés.",
                "deadline": "2027-12-31",
                "checkpoints": [
                    quarter(Q1, text="Conversar cada semana"),
                    quarter(Q2, text="Primera llamada en inglés"),
                    quarter(Q3_27, text="Primera venta afuera"),
                    quarter(Q4_27, text="Tres clientes de otros países"),
                ],
            },
        },
        "parents": {
            "body": {
                "area": "relationships",
                "type": "achievement",
                "title": "Comer con mis papás cada semana",
                "why": "El tiempo con ellos no vuelve.",
                "verification": "Las fotos de los domingos.",
                "priority": "high",
                "deadline": "2027-12-31",
                "checkpoints": [
                    quarter(Q1, text="Domingos apartados"),
                    quarter(Q2, text="Aprender las recetas de mi mamá"),
                    quarter(Q3_27, text="Paseo en familia"),
                    quarter(Q4_27, text="Navidad en mi casa"),
                ],
            },
        },
        "debts": {
            "body": {
                "area": "money",
                "type": "achievement",
                "title": "Quedar sin deudas",
                "why": "Quiero que mi plata sea mía.",
                "verification": "Paz y salvo de todas las tarjetas.",
                "priority": "high",
                "deadline": "2027-12-31",
                "checkpoints": [
                    quarter(Q1, text="Lista de deudas y plan"),
                    quarter(Q2, text="Primera tarjeta en cero"),
                    quarter(Q3_27, text="Segunda tarjeta en cero"),
                    quarter(Q4_27, text="Paz y salvo de todo"),
                ],
            },
        },
        "home_kitchen": {
            "body": {
                "area": "home",
                "type": "achievement",
                "title": "Renovar la cocina",
                "why": "Cocinar en casa me ahorra y me relaja.",
                "verification": "Cocina pintada y con buena luz.",
                "priority": "low",
                "deadline": "2027-09-30",
                "checkpoints": [
                    quarter(Q1, text="Cotizar y escoger colores"),
                    quarter(Q2, text="Pintar y cambiar la luz"),
                    quarter(Q3_27, text="Estantes nuevos"),
                ],
            },
        },
        "mentor": {
            "body": {
                "area": "purpose",
                "type": "achievement",
                "title": "Acompañar a una emprendedora",
                "why": "A mí también me ayudaron al comenzar.",
                "verification": "Su negocio vende por su cuenta.",
                "deadline": "2027-12-31",
                "checkpoints": [
                    quarter(Q1, text="Conocernos y trazar un plan"),
                    quarter(Q2, text="Su primer producto listo"),
                    quarter(Q3_27, text="Sus primeras ventas"),
                    quarter(Q4_27, text="Celebrar el año"),
                ],
            },
        },
        "strong": {
            "body": {
                "area": "health",
                "type": "achievement",
                "title": "Hacer mi primera dominada",
                "why": "Quiero sentirme fuerte.",
                "verification": "Una dominada completa en video.",
                "deadline": "2027-12-31",
                "checkpoints": [
                    quarter(Q1, text="Colgarme un minuto"),
                    quarter(Q2, text="Dominada con banda delgada"),
                    quarter(Q3_27, text="La primera completa"),
                    quarter(Q4_27, text="Tres seguidas"),
                ],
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


TRIP_PLAN = {
    "name": "Ahorro para Japón",
    "total": 16000000,
    "starting_amount": 600000,
    "deadline": "2027-10-31",
    "frequency": "biweekly",
    "day": 5,
    "fill_checkpoints": False,
}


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
    "sub_focus": {
        "body": {
            "category": "work.productivity",
            "title": "Proteger mis mañanas",
            "why": "Lo importante se hace antes del mediodía.",
            "verification": "Mañanas sin reuniones.",
            "metrics": [outcome("Mañanas protegidas", "times", 0, 30, 45)],
        },
    },
    "sub_freelance": {
        "body": {
            "category": "work.freelance",
            "title": "Cerrar los encargos pendientes",
            "why": "No quiero empezar el año debiendo entregas.",
            "verification": "Encargos entregados.",
            "metrics": [outcome("Encargos entregados", "times", 0, 3, 5)],
        },
    },
}

NEXT_QUARTER = date(2027, 1, 1)
NEXT_GOAL = {
    "title": "Que la tienda venda cada semana",
    "why": "El primer trimestre decide si puedo vivir de esto.",
    "verification": "Ventas pagadas en el panel, semana por semana.",
    "notes": "Reviso los números cada viernes en la hora de las finanzas.",
    "metrics": [
        outcome("Semanas con ventas", "times", 0, 9, 12),
        outcome("Clientes que repiten", "times", 0, 8, 15),
        process("Tareas del trimestre", "task_progress", 80, 100),
    ],
}
NEXT_SUBGOALS: dict[str, dict[str, Any]] = {
    "next_brand": {
        "body": {
            "category": "work.career",
            "title": "Que me encuentren fácil",
            "why": "Las visitas todavía dependen de mis amigos.",
            "verification": "Visitas desde el buscador.",
            "metrics": [outcome("Artículos publicados", "times", 0, 6, 10)],
        },
    },
    "next_stock": {
        "body": {
            "category": "work.entrepreneurship",
            "title": "Nunca quedarme sin inventario",
            "why": "En diciembre perdí pedidos por falta de cera.",
            "verification": "Conteo de cada semana.",
            "metrics": [outcome("Semanas con inventario completo", "times", 0, 10, 12)],
        },
    },
    "next_focus": {
        "body": {
            "category": "work.productivity",
            "title": "Trabajar menos horas y mejor",
            "why": "No quiero cansarme en marzo.",
            "verification": "Sesiones completas.",
            "metrics": [outcome("Sesiones sin interrupciones", "times", 0, 40, 55)],
        },
    },
    "next_clients": {
        "body": {
            "category": "work.freelance",
            "title": "Dos clientes fijos al mes",
            "why": "Me dan aire mientras la tienda crece.",
            "verification": "Contratos firmados.",
            "metrics": [outcome("Contratos firmados", "times", 0, 2, 3)],
        },
    },
}
NEXT_TASKS: dict[str, list[tuple[str, date, Any]]] = {
    "Enero": [
        ("Publicar la colección de enero", date(2027, 1, 8), None),
        ("Llamar a los clientes de Navidad", date(2027, 1, 13), None),
        ("Negociar precio de la cera", date(2027, 1, 20), None),
        ("Montar el inventario en una hoja", date(2027, 1, 27), None),
    ],
    "Febrero": [
        ("Campaña de amor y amistad", date(2027, 2, 5), None),
        ("Fotos de la colección de barro", date(2027, 2, 12), None),
        ("Probar anuncios pagos", date(2027, 2, 19), None),
        ("Encuesta a clientes", date(2027, 2, 26), None),
    ],
    "Marzo": [
        ("Feria de artesanos", date(2027, 3, 6), None),
        ("Lanzar tarjetas de regalo", date(2027, 3, 15), None),
        ("Cerrar cuentas de marzo", date(2027, 3, 30), None),
    ],
}
# The first quarter of other objectives of 2027, as lists of tasks of their checkpoint.
CHECKPOINT_TASKS: dict[str, dict[str, list[tuple[str, date, Any]]]] = {
    "trip": {
        "Preparar": [
            ("Sacar el pasaporte", date(2027, 1, 22), None),
            ("Comparar vuelos", date(2027, 2, 10), None),
            ("Hacer la ruta con Camila", date(2027, 3, 20), None),
        ],
    },
    "race": {
        "Base": [
            ("Comprar zapatillas para correr", date(2027, 1, 9), None),
            ("Correr cinco kilómetros sin parar", date(2027, 2, 14), None),
            ("Inscribirme a una carrera corta", date(2027, 3, 1), None),
        ],
    },
    "debts": {
        "Orden": [
            ("Listar todas las deudas", date(2027, 1, 5), None),
            ("Llamar al banco por la tasa", date(2027, 1, 18), None),
            ("Pagar la deuda más pequeña", date(2027, 2, 28), None),
        ],
    },
    "workshop": {
        "Taller": [
            ("Escribir el temario", date(2027, 1, 30), None),
            ("Buscar un salón", date(2027, 2, 15), None),
            ("Abrir inscripciones", date(2027, 3, 10), None),
        ],
    },
    "parents": {
        "Domingos": [
            ("Apartar los domingos en la agenda", date(2027, 1, 3), None),
            ("Pedir la receta del ajiaco", date(2027, 1, 17), None),
        ],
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


def month(start: date, category: str, *, own_area: bool = True) -> dict[str, Any]:
    """The period and place of a goal; the goal or objective above it may give the area."""
    out = {"horizon": "monthly", "period_start": str(start), "category": category}
    return {**out, "area": category.split(".")[0]} if own_area else out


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
            **month(date(2026, 9, 1), "health.mental"),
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
            **month(date(2026, 10, 1), "work.entrepreneurship", own_area=False),
            "title": "Catálogo listo para publicar",
            "why": "Sin catálogo no hay tienda.",
            "verification": "Productos con foto, precio y descripción.",
            "metrics": [outcome("Productos listos", "times", 0, 16, 24)],
        },
    },
    "november": {
        "under_quarter": True,
        "body": {
            **month(date(2026, 11, 1), "work.entrepreneurship", own_area=False),
            "title": "Mis primeras ventas",
            "why": "Quiero comprobar que a alguien más le gusta.",
            "verification": "Pedidos pagados en noviembre.",
            "metrics": [outcome("Pedidos del mes", "times", 0, 8, 12)],
        },
    },
    "december": {
        "habits": ["training", "sleep", "walk"],
        "body": {
            **month(date(2026, 12, 1), "health.physical"),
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
            **month(date(2027, 1, 1), "money.spending"),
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
    "sub_focus": [
        (date(2026, 10, 31), 13),
        (date(2026, 11, 30), 27),
        (date(2026, 12, 26), 41),
    ],
    "sub_freelance": [(date(2026, 11, 6), 1), (date(2026, 12, 4), 3), (date(2026, 12, 23), 5)],
    "december:health.mental": [(date(2026, 12, 13), 3), (date(2026, 12, 27), 7)],
    "december:health.emotional": [(date(2026, 12, 13), 5), (date(2026, 12, 27), 9)],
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
    category: str,
    title: str,
    metric: str,
    levels: tuple[int, int],
    result: int,
    unit: str = "times",
    why: str = "Es lo que más mueve la semana.",
    check: str = "La cuenta que llevo aquí mismo.",
) -> dict[str, Any]:
    return {
        "area": category.split(".")[0],
        "category": category,
        "title": title,
        "metric": metric,
        "levels": levels,
        "result": result,
        "unit": unit,
        "why": why,
        "check": check,
    }


_WEEKS = [
    _week("home.order", "Sacar lo que no uso", "Cajas donadas", (2, 4), 4),
    _week("work.entrepreneurship", "Hablar con posibles clientes", "Conversaciones", (3, 5), 5),
    _week("relationships.friendships", "Ver a mis amigos", "Planes con amigos", (1, 2), 2),
    _week("money.spending", "Semana sin domicilios", "Comidas en casa", (10, 14), 12),
    _week("work.entrepreneurship", "Fotos del primer lote", "Productos fotografiados", (6, 10), 10),
    _week(
        "education.complementary", "Avanzar el curso de fotografía", "Lecciones vistas", (3, 5), 4
    ),
    _week("work.entrepreneurship", "Escribir el catálogo", "Descripciones", (8, 12), 12),
    _week("health.physical", "Cocinar para toda la semana", "Almuerzos preparados", (3, 5), 5),
    _week("leisure.creativity", "Volver a tocar en público", "Canciones ensayadas", (2, 3), 3),
    _week("work.entrepreneurship", "Abrir la tienda", "Pruebas de compra", (3, 5), 5),
    _week(
        "relationships.family",
        "Organizar la fiesta de mis papás",
        "Invitados confirmados",
        (15, 25),
        22,
    ),
    _week("work.entrepreneurship", "Atender los primeros pedidos", "Pedidos enviados", (5, 8), 8),
    _week("home.order", "Armar el árbol y la casa", "Cuartos listos", (2, 3), 3),
    _week("work.entrepreneurship", "Pedidos de Navidad", "Pedidos despachados", (6, 10), 9),
    _week("education.complementary", "Preparar el examen de inglés", "Simulacros", (3, 5), 1),
    _week("relationships.family", "Tiempo en familia", "Comidas juntos", (3, 5), 5),
    _week(
        "education.complementary",
        "Preparar el examen de inglés",
        "Simulacros",
        (2, 3),
        3,
        why="La semana de la feria no me dejó y el examen es ya.",
    ),
]
WEEKLY = {date(2026, 9, 7) + timedelta(days=7 * n): week for n, week in enumerate(_WEEKS)}

# More goals of a period that already has one, up to three: with an objective or with none.
# Key, day it is created, objective, body and readings.
EXTRA_GOALS: list[tuple[str, date, str | None, dict[str, Any], list[tuple[date, int]]]] = [
    (
        "december_english",
        date(2026, 11, 30),
        "english",
        {
            **month(date(2026, 12, 1), "education.complementary", own_area=False),
            "title": "Llegar lista al examen",
            "why": "Es el último mes para practicar.",
            "verification": "Los simulacros con su nota.",
            "metrics": [outcome("Simulacros hechos", "times", 0, 4, 6)],
        },
        [(date(2026, 12, 6), 2), (date(2026, 12, 13), 3), (date(2026, 12, 27), 5)],
    ),
    (
        "december_gifts",
        date(2026, 11, 30),
        None,
        {
            **month(date(2026, 12, 1), "money.spending"),
            "title": "Regalos sin endeudarme",
            "why": "En enero siempre pago los regalos de diciembre.",
            "verification": "Los regalos comprados de contado.",
            "metrics": [outcome("Regalos de contado", "times", 0, 8, 10)],
        },
        [(date(2026, 12, 12), 1), (date(2026, 12, 22), 3)],
    ),
    (
        "last_week_store",
        date(2026, 12, 28),
        "store",
        {
            "horizon": "weekly",
            "period_start": "2026-12-28",
            "category": "work.entrepreneurship",
            "title": "Cerrar el año de la tienda",
            "why": "Quiero empezar enero sin pendientes.",
            "verification": "Pedidos entregados y reseñas respondidas.",
            "metrics": [outcome("Pendientes cerrados", "times", 0, 4, 6)],
        },
        [(date(2026, 12, 29), 2), (date(2026, 12, 30), 4)],
    ),
    (
        "last_week_home",
        date(2026, 12, 28),
        None,
        {
            "horizon": "weekly",
            "period_start": "2026-12-28",
            "area": "home",
            "category": "home.order",
            "title": "Recibir el año con la casa en orden",
            "why": "Vienen mis papás el 31.",
            "verification": "Los cuartos que ya quedaron listos.",
            "metrics": [outcome("Cuartos listos", "times", 0, 3, 5)],
        },
        [(date(2026, 12, 29), 1)],
    ),
    (
        "january_race",
        date(2026, 12, 29),
        "race",
        {
            **month(date(2027, 1, 1), "health.physical", own_area=False),
            "title": "Empezar a correr sin afán",
            "why": "La carrera se prepara desde enero.",
            "verification": "Las salidas de cada semana.",
            "metrics": [outcome("Salidas a correr", "times", 0, 8, 12)],
        },
        [],
    ),
]

PROTECTED = ["reading", "coffee", "water", "sleep"]

# Not done yesterday, so its streak ends and the account has that notice to show.
MISSED_YESTERDAY = "walk"

# The goal of next week, planned ahead.
NEXT_WEEK = date(2027, 1, 4)
NEXT_WEEK_GOAL = _week("health.physical", "Volver a la rutina", "Entrenos hechos", (2, 3), 0)

# Sub-goals of the months that already have their goal: month, category, title, metric, levels.
MONTH_SUBGOALS = {
    "december": [
        ("health.mental", "Bajar el ritmo", "Tardes sin pantalla", (6, 10)),
        ("health.emotional", "Escribir lo bueno del año", "Páginas escritas", (8, 12)),
    ],
    "january": [
        ("money.spending", "Gastar con intención", "Días sin compras", (15, 20)),
        ("money.saving", "Apartar antes de gastar", "Aportes hechos", (2, 3)),
        ("money.investing", "Aprender a invertir", "Capítulos leídos", (3, 5)),
    ],
}
