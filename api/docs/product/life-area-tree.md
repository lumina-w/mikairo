# Life-area tree

Last updated: 18-12-2026

The fixed tree every habit and goal sits in, approved by the owner on
18-12-2026 (ADR 0019, ADR 0020). It is part of the business rules (R21): a
change to this file is a change to the rules. English names, keys and
suggested values approved on 18-12-2026.

## Contents

<!-- toc -->
- [Structure](#structure)
- [Units](#units)
- [Areas](#areas)
  - [1. Salud (Health, `health`)](#1-salud-health-health)
  - [2. Relaciones (Relationships, `relationships`)](#2-relaciones-relationships-relationships)
  - [3. Trabajo (Work, `work`)](#3-trabajo-work-work)
  - [4. Educación (Education, `education`)](#4-educación-education-education)
  - [5. Dinero (Money, `money`)](#5-dinero-money-money)
  - [6. Propósito (Purpose, `purpose`)](#6-propósito-purpose-purpose)
  - [7. Ocio (Leisure, `leisure`)](#7-ocio-leisure-leisure)
  - [8. Hogar (Home, `home`)](#8-hogar-home-home)
- [Suggested values](#suggested-values)
- [Still to write](#still-to-write)
<!-- tocstop -->

## Structure

- Eight areas, 27 categories and 138 factory subcategories, the same for
  every user. Users cannot create, rename or delete factory nodes.
- Every category ends with **Otro**, where the user creates a subcategory
  of their own (R22).
- Below any subcategory, "Otro" included, a habit may carry one **label**
  (level 4, R23). Labels have no units and nothing below them.
- Every factory subcategory carries 4 to 8 search keywords in Spanish and
  in English (owner approval of 22-12-2026), so the habit form finds it by
  what people type ("tomar agua" finds Hidratación). They live in
  `categories/data/life_area_tree.json` (`keywords_es`, `keywords_en`);
  custom subcategories have none.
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

English names and keys approved by the owner on 18-12-2026. Keys are lowercase ASCII, built from the English names.

### 1. Salud (Health, `health`)

Physical, mental and emotional health. 3 categories, 35 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Física (Physical) | Entrenamiento | Training | `health.physical.training` | build | Time, Times, Distance |  |
|  | Movimiento | Movement | `health.physical.movement` | build | Steps, Time, Distance |  |
|  | Flexibilidad | Flexibility | `health.physical.flexibility` | build | Time, Yes/No |  |
|  | Alimentación | Nutrition | `health.physical.nutrition` | build | Times, Weight, Energy, Yes/No | Times counts servings or meals |
|  | Hidratación | Hydration | `health.physical.hydration` | build | Volume | suggested serving: 250 ml glass |
|  | Sueño | Sleep | `health.physical.sleep` | build | Yes/No | minimum equals target |
|  | Higiene | Hygiene | `health.physical.hygiene` | build | Yes/No, Times |  |
|  | Chequeos | Checkups | `health.physical.checkups` | build | Yes/No |  |
|  | Medicación | Medication | `health.physical.medication` | build | Yes/No, Times |  |
|  | Nicotina | Nicotine | `health.physical.nicotine` | quit | Times |  |
|  | Alcohol | Alcohol | `health.physical.alcohol` | quit | Times, Volume | Times counts drinks |
|  | Drogas | Drugs | `health.physical.drugs` | quit | Times |  |
|  | Azúcar | Sugar | `health.physical.sugar` | quit | Weight, Times |  |
|  | Ultraprocesados | Ultra-processed | `health.physical.ultra_processed` | quit | Times |  |
|  | Cafeína | Caffeine | `health.physical.caffeine` | quit | Times | cups: milligrams do not fit whole grams |
|  | Atracones | Bingeing | `health.physical.bingeing` | quit | Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Mental (Mental) | Meditación | Meditation | `health.mental.meditation` | build | Time |  |
|  | Visualización | Visualization | `health.mental.visualization` | build | Time, Yes/No |  |
|  | Terapia | Therapy | `health.mental.therapy` | build | Yes/No |  |
|  | Desconexión | Unplugging | `health.mental.unplugging` | build | Time |  |
|  | Pausas | Breaks | `health.mental.breaks` | build | Times |  |
|  | Pantallas | Screens | `health.mental.screens` | quit | Time |  |
|  | Redes | Social media | `health.mental.social_media` | quit | Time |  |
|  | Apuestas | Gambling | `health.mental.gambling` | quit | Money, Times |  |
|  | Videojuegos | Gaming | `health.mental.gaming` | quit | Time |  |
|  | Pornografía | Pornography | `health.mental.pornography` | quit | Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Emocional (Emotional) | Diario | Journaling | `health.emotional.journaling` | build | Yes/No, Words, Time |  |
|  | Gratitud | Gratitude | `health.emotional.gratitude` | build | Times, Yes/No |  |
|  | Afirmaciones | Affirmations | `health.emotional.affirmations` | build | Times, Yes/No |  |
|  | Respiración | Breathing | `health.emotional.breathing` | build | Time, Times |  |
|  | Autoconocimiento | Self-knowledge | `health.emotional.self_knowledge` | build | Time, Yes/No |  |
|  | Límites | Boundaries | `health.emotional.boundaries` | build | Times |  |
|  | Autocrítica | Self-criticism | `health.emotional.self_criticism` | quit | Times |  |
|  | Quejas | Complaining | `health.emotional.complaining` | quit | Times |  |
|  | Comparación | Comparison | `health.emotional.comparison` | quit | Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 2. Relaciones (Relationships, `relationships`)

Partner, family, friendships and work relationships. Its factory subcategories are build only. 4 categories, 13 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Pareja (Partner) | Citas | Dates | `relationships.partner.dates` | build | Yes/No, Times |  |
|  | Comunicación | Communication | `relationships.partner.communication` | build | Time, Yes/No |  |
|  | Detalles | Gestures | `relationships.partner.gestures` | build | Times, Yes/No |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Familia (Family) | Visitas | Visits | `relationships.family.visits` | build | Yes/No, Times |  |
|  | Llamadas | Calls | `relationships.family.calls` | build | Times, Time |  |
|  | Crianza | Parenting | `relationships.family.parenting` | build | Time, Yes/No |  |
|  | Mascotas | Pets | `relationships.family.pets` | build | Times, Time | Times counts walks |
|  | Cuidado | Caregiving | `relationships.family.caregiving` | build | Yes/No, Time, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Amistades (Friendships) | Contacto | Contact | `relationships.friendships.contact` | build | Times, Yes/No |  |
|  | Encuentros | Meetups | `relationships.friendships.meetups` | build | Times, Yes/No |  |
|  | Celebraciones | Celebrations | `relationships.friendships.celebrations` | build | Times, Yes/No | organizing or attending celebrations |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Colegas (Colleagues) | Colaboración | Collaboration | `relationships.colleagues.collaboration` | build | Times, Yes/No |  |
|  | Integración | Bonding | `relationships.colleagues.bonding` | build | Times, Yes/No |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 3. Trabajo (Work, `work`)

Employment, entrepreneurship, freelancing, career and productivity. 5 categories, 29 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Empleo (Employment) | Entregas | Deliverables | `work.employment.deliverables` | build | Times, Yes/No |  |
|  | Reuniones | Meetings | `work.employment.meetings` | build | Yes/No, Times |  |
|  | Seguimiento | Follow-up | `work.employment.follow_up` | build | Yes/No, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Emprendimiento (Entrepreneurship) | Estrategia | Strategy | `work.entrepreneurship.strategy` | build | Time, Times, Yes/No |  |
|  | Producto | Product | `work.entrepreneurship.product` | build | Time, Times, Yes/No |  |
|  | Ventas | Sales | `work.entrepreneurship.sales` | build | Times, Time, Money |  |
|  | Marketing | Marketing | `work.entrepreneurship.marketing` | build | Times, Time |  |
|  | Finanzas | Finance | `work.entrepreneurship.finance` | build | Time, Times, Yes/No |  |
|  | Operaciones | Operations | `work.entrepreneurship.operations` | build | Time, Times, Yes/No |  |
|  | Equipo | Team | `work.entrepreneurship.team` | build | Time, Times, Yes/No |  |
|  | Legal | Legal | `work.entrepreneurship.legal` | build | Yes/No, Time |  |
|  | Servicio | Support | `work.entrepreneurship.support` | build | Times, Time |  |
|  | Alianzas | Partnerships | `work.entrepreneurship.partnerships` | build | Times, Time |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Independiente (Freelance) | Prospección | Prospecting | `work.freelance.prospecting` | build | Times |  |
|  | Propuestas | Proposals | `work.freelance.proposals` | build | Times |  |
|  | Clientes | Clients | `work.freelance.clients` | build | Time, Times |  |
|  | Proyectos | Projects | `work.freelance.projects` | build | Time, Times, Yes/No |  |
|  | Facturación | Invoicing | `work.freelance.invoicing` | build | Yes/No, Money |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Carrera (Career) | Postulaciones | Applications | `work.career.applications` | build | Times |  |
|  | Entrevistas | Interviews | `work.career.interviews` | build | Time, Times |  |
|  | Contactos | Networking | `work.career.networking` | build | Times |  |
|  | Marca | Branding | `work.career.branding` | build | Times, Time |  |
|  | Portafolio | Portfolio | `work.career.portfolio` | build | Times, Time |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Productividad (Productivity) | Planificación | Planning | `work.productivity.planning` | build | Yes/No, Time |  |
|  | Priorización | Prioritization | `work.productivity.prioritization` | build | Yes/No, Time |  |
|  | Enfoque | Focus | `work.productivity.focus` | build | Time, Times, Yes/No |  |
|  | Revisión | Review | `work.productivity.review` | build | Yes/No, Time |  |
|  | Procrastinación | Procrastination | `work.productivity.procrastination` | quit | Times |  |
|  | Multitarea | Multitasking | `work.productivity.multitasking` | quit | Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 4. Educación (Education, `education`)

School, university, courses and self-taught learning. 3 categories, 15 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Formal (Formal) | Clases | Classes | `education.formal.classes` | build | Yes/No, Time | Yes/No means attended |
|  | Estudio | Study | `education.formal.study` | build | Time, Times, Pages |  |
|  | Tareas | Homework | `education.formal.homework` | build | Times, Yes/No |  |
|  | Exámenes | Exams | `education.formal.exams` | build | Time | preparation time |
|  | Tesis | Thesis | `education.formal.thesis` | build | Time, Words, Pages |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Complementaria (Complementary) | Clases | Classes | `education.complementary.classes` | build | Yes/No, Time | Yes/No means attended |
|  | Estudio | Study | `education.complementary.study` | build | Time, Times, Pages |  |
|  | Práctica | Practice | `education.complementary.practice` | build | Time, Times, Pages |  |
|  | Tareas | Homework | `education.complementary.homework` | build | Times, Yes/No |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Autodidacta (Self-taught) | Lectura | Reading | `education.self_taught.reading` | build | Pages, Time |  |
|  | Estudio | Study | `education.self_taught.study` | build | Time, Times, Pages |  |
|  | Práctica | Practice | `education.self_taught.practice` | build | Time, Times, Pages |  |
|  | Repaso | Revision | `education.self_taught.revision` | build | Time, Times, Pages |  |
|  | Proyectos | Projects | `education.self_taught.projects` | build | Time, Times, Pages |  |
|  | Investigación | Research | `education.self_taught.research` | build | Time, Times, Pages |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 5. Dinero (Money, `money`)

Personal finances: spending, saving and investing. 3 categories, 13 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Gastos (Spending) | Presupuesto | Budget | `money.spending.budget` | build | Yes/No, Time |  |
|  | Registro | Tracking | `money.spending.tracking` | build | Yes/No, Times |  |
|  | Pagos | Payments | `money.spending.payments` | build | Yes/No, Money | includes insurance |
|  | Abonos | Repayments | `money.spending.repayments` | build | Money |  |
|  | Compras | Shopping | `money.spending.shopping` | quit | Money, Times |  |
|  | Endeudamiento | Borrowing | `money.spending.borrowing` | quit | Money, Times |  |
|  | Domicilios | Takeout | `money.spending.takeout` | quit | Times, Money | includes restaurants |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Ahorro (Saving) | Emergencias | Emergency fund | `money.saving.emergency_fund` | build | Money |  |
|  | Retiro | Retirement | `money.saving.retirement` | build | Money |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Inversión (Investing) | Aportes | Contributions | `money.investing.contributions` | build | Money |  |
|  | Seguimiento | Follow-up | `money.investing.follow_up` | build | Yes/No, Time |  |
|  | Análisis | Analysis | `money.investing.analysis` | build | Time |  |
|  | Especulación | Speculation | `money.investing.speculation` | quit | Money, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 6. Propósito (Purpose, `purpose`)

Spirituality and contribution to others. 2 categories, 7 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Espiritualidad (Spirituality) | Oración | Prayer | `purpose.spirituality.prayer` | build | Time, Yes/No |  |
|  | Contemplación | Contemplation | `purpose.spirituality.contemplation` | build | Time, Yes/No |  |
|  | Reflexión | Reflection | `purpose.spirituality.reflection` | build | Time, Yes/No |  |
|  | Comunidad | Community | `purpose.spirituality.community` | build | Yes/No, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Contribución (Contribution) | Voluntariado | Volunteering | `purpose.contribution.volunteering` | build | Time, Times | includes recycling |
|  | Donaciones | Donations | `purpose.contribution.donations` | build | Money, Times |  |
|  | Mentoría | Mentoring | `purpose.contribution.mentoring` | build | Time, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 7. Ocio (Leisure, `leisure`)

Hobbies, creative practice and outings. 3 categories, 13 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Hobbies (Hobbies) | Juegos | Games | `leisure.hobbies.games` | build | Time, Times |  |
|  | Cine | Movies | `leisure.hobbies.movies` | build | Times |  |
|  | Conciertos | Concerts | `leisure.hobbies.concerts` | build | Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Creatividad (Creativity) | Música | Music | `leisure.creativity.music` | build | Time, Times |  |
|  | Dibujo | Drawing | `leisure.creativity.drawing` | build | Time, Times |  |
|  | Pintura | Painting | `leisure.creativity.painting` | build | Time, Times |  |
|  | Escritura | Writing | `leisure.creativity.writing` | build | Words, Time, Pages |  |
|  | Fotografía | Photography | `leisure.creativity.photography` | build | Time, Times |  |
|  | Manualidades | Crafts | `leisure.creativity.crafts` | build | Time, Times |  |
|  | Baile | Dance | `leisure.creativity.dance` | build | Time, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Salidas (Outings) | Naturaleza | Nature | `leisure.outings.nature` | build | Yes/No, Time, Distance |  |
|  | Escapadas | Getaways | `leisure.outings.getaways` | build | Yes/No, Times |  |
|  | Exploración | Exploration | `leisure.outings.exploration` | build | Yes/No, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

### 8. Hogar (Home, `home`)

Home responsibilities: cleaning, order, cooking and upkeep. 4 categories, 13 subcategories.

| Category | Subcategory | English | Key | Polarity | Units (default first) | Note |
|---|---|---|---|---|---|---|
| Limpieza (Cleaning) | Aseo | Housework | `home.cleaning.housework` | build | Yes/No, Time |  |
|  | Ropa | Laundry | `home.cleaning.laundry` | build | Yes/No, Times |  |
|  | Loza | Dishes | `home.cleaning.dishes` | build | Yes/No, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Orden (Order) | Depuración | Decluttering | `home.order.decluttering` | build | Times, Time | Times counts items let go |
|  | Organización | Organizing | `home.order.organizing` | build | Yes/No, Time |  |
|  | Acumulación | Hoarding | `home.order.hoarding` | quit | Times | Times counts items coming in |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Cocina (Kitchen) | Mercado | Groceries | `home.kitchen.groceries` | build | Yes/No, Times |  |
|  | Menú | Meal planning | `home.kitchen.meal_planning` | build | Yes/No, Times |  |
|  | Preparación | Meal prep | `home.kitchen.meal_prep` | build | Times, Time |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |
| Mantenimiento (Maintenance) | Reparaciones | Repairs | `home.maintenance.repairs` | build | Yes/No, Times |  |
|  | Plantas | Plants | `home.maintenance.plants` | build | Yes/No, Times |  |
|  | Vehículo | Vehicle | `home.maintenance.vehicle` | build | Yes/No, Times |  |
|  | Trámites | Errands | `home.maintenance.errands` | build | Yes/No, Times |  |
|  | Otro | Other |  | chosen | every unit | the user's own subcategory |

## Suggested values

Approved by the owner on 18-12-2026. The minimum and target
prefilled when a habit is created, always editable (R25). A quit row reads
them as limit and target.

**Default per unit** (when the subcategory has no override):

| Unit | Build: minimum / target | Quit: limit / target |
|---|---|---|
| Yes/No | 1 / 1 | 1 / 0 |
| Times | 1 / 3 | 3 / 0 |
| Time | 15 / 30 min | 120 / 60 min |
| Volume | 1,500 / 2,000 ml | 500 / 0 ml |
| Weight | 100 / 150 g | 50 / 25 g |
| Steps | 6,000 / 8,000 | |
| Distance | 2,000 / 3,000 m | |
| Pages | 10 / 20 | |
| Words | 300 / 500 | |
| Energy | none: the user enters it | none |
| Money | none: the user enters it | none |

**Overrides per subcategory:**

| Subcategory | Unit | Minimum / target | Serving |
|---|---|---|---|
| Hidratación | Volume | 2,000 / 3,000 ml | 250 ml |
| Movimiento | Steps | 6,000 / 8,000 | |
| Entrenamiento | Time | 30 / 45 min | |
| Entrenamiento | Distance | 3,000 / 5,000 m | |
| Meditación | Time | 10 / 20 min | |
| Pantallas | Time | limit 240 / target 120 min | |
| Redes, Videojuegos | Time | limit 120 / target 60 min | |
| Azúcar | Weight | limit 50 / target 25 g | |
| Cafeína | Times | limit 3 / target 2 cups | |
| Alcohol | Times | limit 2 / target 0 drinks | |
| Lectura | Pages | 10 / 20 | |
| Sueño | Yes/No | 1 / 1 | |

## Still to write

- Nothing: the data migration seeds this content
  (`/docs/data-model/redesign.md`).
