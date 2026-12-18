# Life-area tree

Last updated: 18-12-2026

The fixed tree every habit and goal sits in, approved by the owner on
18-12-2026 (ADR 0019, ADR 0020). It is part of the business rules (R21): a
change to this file is a change to the rules. It is seeded only after the
English names and the suggested values below are approved.

## Contents

- [Structure](#structure)
- [Units](#units)
- [Areas](#areas)
- [Still to write](#still-to-write)

## Structure

- Eight areas, 27 categories and 138 factory subcategories, the same for
  every user. Users cannot create, rename or delete factory nodes.
- Every category ends with **Otro**, where the user creates a subcategory
  of their own (R22).
- Below any subcategory, "Otro" included, a habit may carry one **label**
  (level 4, R23). Labels have no units and nothing below them.
- A subcategory is a repeatable, countable behavior, named with a single
  noun. Emotions, states and one-off achievements (a trip, a certification,
  a legacy) are goals or nothing.
- **Polarity:** build or quit, fixed per subcategory. In the interface it is
  a soft tag with a sign and a word ("+ Build", "- Quit"), never color
  alone. Whether it reuses the `success` and `danger` roles of `@mikairo/ui`
  or gets roles of its own is a design system decision, because those roles
  already mean met and failed.
- Names in this file are the Spanish display names. Each factory node also
  gets an English key (`health.physical.hydration`) and an English name.

## Units

The eleven units of ADR 0020 section 6: Yes/No, Times, Time, Volume,
Weight, Steps, Distance, Pages, Words, Energy and Money.

- The first unit of each row is the default. The user picks one as the
  evaluated unit and, optionally, another one of the row as the
  informational extra unit (R25).
- "Otro" allows every unit.
- A calendar habit uses Time, so it can only sit in a row that lists Time
  ("Otro" included).
- Times is the unit for anything counted: servings, drinks, repetitions,
  contacts, proposals, items.

## Areas

### 1. Salud

Physical, mental and emotional health. 3 categories, 35 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Física | Entrenamiento | build | Time, Times, Distance |  |
|  | Movimiento | build | Steps, Time, Distance |  |
|  | Flexibilidad | build | Time, Yes/No |  |
|  | Alimentación | build | Times, Weight, Energy, Yes/No | Times counts servings or meals |
|  | Hidratación | build | Volume | suggested serving: 250 ml glass |
|  | Sueño | build | Yes/No | minimum equals target |
|  | Higiene | build | Yes/No, Times |  |
|  | Chequeos | build | Yes/No |  |
|  | Medicación | build | Yes/No, Times |  |
|  | Nicotina | quit | Times |  |
|  | Alcohol | quit | Times, Volume | Times counts drinks |
|  | Drogas | quit | Times |  |
|  | Azúcar | quit | Weight, Times |  |
|  | Ultraprocesados | quit | Times |  |
|  | Cafeína | quit | Times | cups: milligrams do not fit whole grams |
|  | Atracones | quit | Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Mental | Meditación | build | Time |  |
|  | Visualización | build | Time, Yes/No |  |
|  | Terapia | build | Yes/No |  |
|  | Desconexión | build | Time |  |
|  | Pausas | build | Times |  |
|  | Pantallas | quit | Time |  |
|  | Redes | quit | Time |  |
|  | Apuestas | quit | Money, Times |  |
|  | Videojuegos | quit | Time |  |
|  | Pornografía | quit | Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Emocional | Diario | build | Yes/No, Words, Time |  |
|  | Gratitud | build | Times, Yes/No |  |
|  | Afirmaciones | build | Times, Yes/No |  |
|  | Respiración | build | Time, Times |  |
|  | Autoconocimiento | build | Time, Yes/No |  |
|  | Límites | build | Times |  |
|  | Autocrítica | quit | Times |  |
|  | Quejas | quit | Times |  |
|  | Comparación | quit | Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 2. Relaciones

Partner, family, friendships and work relationships. Its factory subcategories are build only. 4 categories, 13 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Pareja | Citas | build | Yes/No, Times |  |
|  | Comunicación | build | Time, Yes/No |  |
|  | Detalles | build | Times, Yes/No |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Familia | Visitas | build | Yes/No, Times |  |
|  | Llamadas | build | Times, Time |  |
|  | Crianza | build | Time, Yes/No |  |
|  | Mascotas | build | Times, Time | Times counts walks |
|  | Cuidado | build | Yes/No, Time, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Amistades | Contacto | build | Times, Yes/No |  |
|  | Encuentros | build | Times, Yes/No |  |
|  | Celebraciones | build | Times, Yes/No | organizing or attending celebrations |
|  | Otro | chosen | every unit | the user's own subcategory |
| Colegas | Colaboración | build | Times, Yes/No |  |
|  | Integración | build | Times, Yes/No |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 3. Trabajo

Employment, entrepreneurship, freelancing, career and productivity. 5 categories, 29 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Empleo | Entregas | build | Times, Yes/No |  |
|  | Reuniones | build | Yes/No, Times |  |
|  | Seguimiento | build | Yes/No, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Emprendimiento | Estrategia | build | Time, Times, Yes/No |  |
|  | Producto | build | Time, Times, Yes/No |  |
|  | Ventas | build | Times, Time, Money |  |
|  | Marketing | build | Times, Time |  |
|  | Finanzas | build | Time, Times, Yes/No |  |
|  | Operaciones | build | Time, Times, Yes/No |  |
|  | Equipo | build | Time, Times, Yes/No |  |
|  | Legal | build | Yes/No, Time |  |
|  | Servicio | build | Times, Time |  |
|  | Alianzas | build | Times, Time |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Independiente | Prospección | build | Times |  |
|  | Propuestas | build | Times |  |
|  | Clientes | build | Time, Times |  |
|  | Proyectos | build | Time, Times, Yes/No |  |
|  | Facturación | build | Yes/No, Money |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Carrera | Postulaciones | build | Times |  |
|  | Entrevistas | build | Time, Times |  |
|  | Contactos | build | Times |  |
|  | Marca | build | Times, Time |  |
|  | Portafolio | build | Times, Time |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Productividad | Planificación | build | Yes/No, Time |  |
|  | Priorización | build | Yes/No, Time |  |
|  | Enfoque | build | Time, Times, Yes/No |  |
|  | Revisión | build | Yes/No, Time |  |
|  | Procrastinación | quit | Times |  |
|  | Multitarea | quit | Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 4. Educación

School, university, courses and self-taught learning. 3 categories, 15 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Formal | Clases | build | Yes/No, Time | Yes/No means attended |
|  | Estudio | build | Time, Times, Pages |  |
|  | Tareas | build | Times, Yes/No |  |
|  | Exámenes | build | Time | preparation time |
|  | Tesis | build | Time, Words, Pages |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Complementaria | Clases | build | Yes/No, Time | Yes/No means attended |
|  | Estudio | build | Time, Times, Pages |  |
|  | Práctica | build | Time, Times, Pages |  |
|  | Tareas | build | Times, Yes/No |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Autodidacta | Lectura | build | Pages, Time |  |
|  | Estudio | build | Time, Times, Pages |  |
|  | Práctica | build | Time, Times, Pages |  |
|  | Repaso | build | Time, Times, Pages |  |
|  | Proyectos | build | Time, Times, Pages |  |
|  | Investigación | build | Time, Times, Pages |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 5. Dinero

Personal finances: spending, saving and investing. 3 categories, 13 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Gastos | Presupuesto | build | Yes/No, Time |  |
|  | Registro | build | Yes/No, Times |  |
|  | Pagos | build | Yes/No, Money | includes insurance |
|  | Abonos | build | Money |  |
|  | Compras | quit | Money, Times |  |
|  | Endeudamiento | quit | Money, Times |  |
|  | Domicilios | quit | Times, Money | includes restaurants |
|  | Otro | chosen | every unit | the user's own subcategory |
| Ahorro | Emergencias | build | Money |  |
|  | Retiro | build | Money |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Inversión | Aportes | build | Money |  |
|  | Seguimiento | build | Yes/No, Time |  |
|  | Análisis | build | Time |  |
|  | Especulación | quit | Money, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 6. Propósito

Spirituality and contribution to others. 2 categories, 7 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Espiritualidad | Oración | build | Time, Yes/No |  |
|  | Contemplación | build | Time, Yes/No |  |
|  | Reflexión | build | Time, Yes/No |  |
|  | Comunidad | build | Yes/No, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Contribución | Voluntariado | build | Time, Times | includes recycling |
|  | Donaciones | build | Money, Times |  |
|  | Mentoría | build | Time, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 7. Ocio

Hobbies, creative practice and outings. 3 categories, 13 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Hobbies | Juegos | build | Time, Times |  |
|  | Cine | build | Times |  |
|  | Conciertos | build | Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Creatividad | Música | build | Time, Times |  |
|  | Dibujo | build | Time, Times |  |
|  | Pintura | build | Time, Times |  |
|  | Escritura | build | Words, Time, Pages |  |
|  | Fotografía | build | Time, Times |  |
|  | Manualidades | build | Time, Times |  |
|  | Baile | build | Time, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Salidas | Naturaleza | build | Yes/No, Time, Distance |  |
|  | Escapadas | build | Yes/No, Times |  |
|  | Exploración | build | Yes/No, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |

### 8. Hogar

Home responsibilities: cleaning, order, cooking and upkeep. 4 categories, 13 subcategories.

| Category | Subcategory | Polarity | Units (default first) | Note |
|---|---|---|---|---|
| Limpieza | Aseo | build | Yes/No, Time |  |
|  | Ropa | build | Yes/No, Times |  |
|  | Loza | build | Yes/No, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Orden | Depuración | build | Times, Time | Times counts items let go |
|  | Organización | build | Yes/No, Time |  |
|  | Acumulación | quit | Times | Times counts items coming in |
|  | Otro | chosen | every unit | the user's own subcategory |
| Cocina | Mercado | build | Yes/No, Times |  |
|  | Menú | build | Yes/No, Times |  |
|  | Preparación | build | Times, Time |  |
|  | Otro | chosen | every unit | the user's own subcategory |
| Mantenimiento | Reparaciones | build | Yes/No, Times |  |
|  | Plantas | build | Yes/No, Times |  |
|  | Vehículo | build | Yes/No, Times |  |
|  | Trámites | build | Yes/No, Times |  |
|  | Otro | chosen | every unit | the user's own subcategory |

## Still to write

Content the owner approves before the tree is seeded:

- The English key and name of every area, category and subcategory.
- The suggested minimum and target for each subcategory and unit, prefilled
  and editable (R25). Agreed so far: water 2,000 / 3,000 ml, steps
  6,000 / 8,000, meditation 10 / 20 min, screens limit 240 / target 120 min,
  sugar limit 50 / target 25 g, training 30 / 45 min or 3 / 5 km.
- The suggested serving of repeatable rows (Hidratación: a 250 ml glass).
