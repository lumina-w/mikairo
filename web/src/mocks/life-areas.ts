import type { components } from '@/shared/api/schema.gen';

type LifeArea = components['schemas']['LifeArea'];

const area = (
  key: LifeArea['key'],
  name_es: string,
  name_en: string,
  description_es: string,
  description_en: string,
): LifeArea => ({ key, name_es, name_en, description_es, description_en });

/** The eight areas the API seeds (`api/categories/data/life_area_tree.json`), with their real copy. */
export const LIFE_AREAS: readonly LifeArea[] = [
  area(
    'health',
    'Salud',
    'Health',
    'Salud física, mental y emocional.',
    'Physical, mental and emotional health.',
  ),
  area(
    'relationships',
    'Relaciones',
    'Relationships',
    'Pareja, familia, amistades y relaciones de trabajo.',
    'Partner, family, friendships and work relationships.',
  ),
  area(
    'work',
    'Trabajo',
    'Work',
    'Empleo, emprendimiento, trabajo independiente, carrera y productividad.',
    'Employment, entrepreneurship, freelancing, career and productivity.',
  ),
  area(
    'education',
    'Educación',
    'Education',
    'Colegio, universidad, cursos y aprendizaje autodidacta.',
    'School, university, courses and self-taught learning.',
  ),
  area(
    'money',
    'Dinero',
    'Money',
    'Finanzas personales: gastos, ahorro e inversión.',
    'Personal finances: spending, saving and investing.',
  ),
  area(
    'purpose',
    'Propósito',
    'Purpose',
    'Espiritualidad y contribución a otros.',
    'Spirituality and contribution to others.',
  ),
  area(
    'leisure',
    'Ocio',
    'Leisure',
    'Hobbies, creatividad y salidas.',
    'Hobbies, creative practice and outings.',
  ),
  area(
    'home',
    'Hogar',
    'Home',
    'Responsabilidades del hogar: limpieza, orden, cocina y mantenimiento.',
    'Home responsibilities: cleaning, order, cooking and upkeep.',
  ),
];
