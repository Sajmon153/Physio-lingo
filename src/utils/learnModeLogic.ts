import { ANATOMY_DB, ANATOMY_MAP } from '../data/anatomyDb';
import { SKILL_SECTIONS } from '../data/curriculum';
import { formatBilingualName } from '../three/anatomyTranslator';
import {
  AnatomicalStructure,
  LessonNode,
  RegionId,
  SkillSection,
  StructureCategory,
} from '../types/anatomy';

export type LearnTissueFilter =
  | 'all'
  | 'bone'
  | 'ligament_joint'
  | 'muscle'
  | 'tendon_bursa'
  | 'neurovascular'
  | 'organ';

export interface LearnTissueFilterMeta {
  id: LearnTissueFilter;
  labelPl: string;
  shortLabelPl: string;
  swatchHex: string;
  categories: StructureCategory[];
}

export const LEARN_TISSUE_FILTERS: LearnTissueFilterMeta[] = [
  {
    id: 'all',
    labelPl: 'Wszystkie struktury (280)',
    shortLabelPl: 'Wszystkie',
    swatchHex: '#10b981',
    categories: [
      'bone',
      'joint_ligament',
      'ligament',
      'muscle',
      'tendon',
      'bursa',
      'artery',
      'vein',
      'nerve',
      'organ',
      'skin',
    ],
  },
  {
    id: 'bone',
    labelPl: 'Kości i punkty kostne',
    shortLabelPl: 'Kości',
    swatchHex: '#ebdFc8',
    categories: ['bone'],
  },
  {
    id: 'ligament_joint',
    labelPl: 'Więzadła, stawy i chrząstki',
    shortLabelPl: 'Więzadła i stawy',
    swatchHex: '#d4af5a',
    categories: ['ligament', 'joint_ligament'],
  },
  {
    id: 'muscle',
    labelPl: 'Mięśnie szkieletowe (PP/PK)',
    shortLabelPl: 'Mięśnie',
    swatchHex: '#b83228',
    categories: ['muscle'],
  },
  {
    id: 'tendon_bursa',
    labelPl: 'Ścięgna, troczki i kaletki',
    shortLabelPl: 'Ścięgna i kaletki',
    swatchHex: '#38bdf8',
    categories: ['tendon', 'bursa'],
  },
  {
    id: 'neurovascular',
    labelPl: 'Tętnice, żyły i nerwy',
    shortLabelPl: 'Naczynia i nerwy',
    swatchHex: '#facc15',
    categories: ['artery', 'vein', 'nerve'],
  },
  {
    id: 'organ',
    labelPl: 'Narządy i powłoka wspólna',
    shortLabelPl: 'Narządy i skóra',
    swatchHex: '#c96f5b',
    categories: ['organ', 'skin'],
  },
];

export type LearnDiscoveryFocusTab =
  | 'structure_3d'
  | 'attachments_course'
  | 'function_motion'
  | 'clinical_palpation';

export type LearnMicroCheckKind =
  | 'identify_3d'
  | 'pick_attachment_or_function'
  | 'clinical_true_false';

export interface LearnMicroCheckOption {
  id: string;
  labelPl: string;
  sublabelLt?: string;
  isCorrect: boolean;
}

export interface LearnDiscoveryStep {
  type: 'discover_3d';
  id: string;
  structure: AnatomicalStructure;
  stepIndexInLesson: number;
  totalStructuresInLesson: number;
  xpReward: number;
}

export interface LearnMicroCheckStep {
  type: 'micro_check';
  id: string;
  kind: LearnMicroCheckKind;
  targetStructure: AnatomicalStructure;
  promptPl: string;
  subtitlePl: string;
  options: LearnMicroCheckOption[];
  explanationPl: string;
  xpReward: number;
}

export type LearnSessionStep = LearnDiscoveryStep | LearnMicroCheckStep;

export interface LearnCurriculumLesson {
  id: string;
  sectionId: RegionId;
  order: number;
  title: string;
  subtitle: string;
  iconName: LessonNode['iconName'];
  xpReward: number;
  structureIds: string[];
  isSupplementary?: boolean;
}

export interface LearnCurriculumSection {
  id: RegionId;
  number: number;
  title: string;
  subtitle: string;
  accentColor: SkillSection['accentColor'];
  lessons: LearnCurriculumLesson[];
}

export function doesStructureMatchTissueFilter(
  structure: AnatomicalStructure,
  filter: LearnTissueFilter,
): boolean {
  if (filter === 'all') return true;
  const meta = LEARN_TISSUE_FILTERS.find((f) => f.id === filter);
  if (!meta) return true;
  return meta.categories.includes(structure.category);
}

export function getCategoryVisualMeta(category: StructureCategory): {
  labelPl: string;
  swatchHex: string;
  ppLabelPl: string;
  pkLabelPl: string;
} {
  switch (category) {
    case 'muscle':
      return {
        labelPl: 'Mięsień szkieletowy',
        swatchHex: '#b83228',
        ppLabelPl: 'Przyczep początkowy (PP)',
        pkLabelPl: 'Przyczep końcowy (PK)',
      };
    case 'ligament':
      return {
        labelPl: 'Więzadło',
        swatchHex: '#d4af5a',
        ppLabelPl: 'Przyczep bliższy / początek',
        pkLabelPl: 'Przyczep dalszy / przebieg',
      };
    case 'joint_ligament':
      return {
        labelPl: 'Staw / obrąbek / krążek',
        swatchHex: '#74e3c4',
        ppLabelPl: 'Powierzchnie stawowe / budowa',
        pkLabelPl: 'Torebka i aparat wzmacniający',
      };
    case 'tendon':
      return {
        labelPl: 'Ścięgno / troczek / powięź',
        swatchHex: '#eee3ce',
        ppLabelPl: 'Przejście mięśniowo-ścięgniste / początek',
        pkLabelPl: 'Przyczep kostny / przebieg pochewki',
      };
    case 'bursa':
      return {
        labelPl: 'Kaletka maziowa',
        swatchHex: '#38bdf8',
        ppLabelPl: 'Położenie topograficzne',
        pkLabelPl: 'Sąsiedztwo i komunikacja stawowa',
      };
    case 'bone':
      return {
        labelPl: 'Kość / punkt kostny',
        swatchHex: '#ebdFc8',
        ppLabelPl: 'Budowa i położenie anatomiczne',
        pkLabelPl: 'Przyczepy mięśni i więzadeł',
      };
    case 'artery':
      return {
        labelPl: 'Tętnica',
        swatchHex: '#e11d48',
        ppLabelPl: 'Odezwisko / początek naczynia',
        pkLabelPl: 'Przebieg i gałęzie końcowe',
      };
    case 'vein':
      return {
        labelPl: 'Żyła',
        swatchHex: '#2563eb',
        ppLabelPl: 'Obszar spływu żylnego',
        pkLabelPl: 'Przebieg i ujście żylne',
      };
    case 'nerve':
      return {
        labelPl: 'Nerw obwodowy / splot',
        swatchHex: '#facc15',
        ppLabelPl: 'Korzenie i pochodzenie ze splotu',
        pkLabelPl: 'Przebieg topograficzny i gałęzie',
      };
    case 'organ':
      return {
        labelPl: 'Narząd wewnętrzny',
        swatchHex: '#c96f5b',
        ppLabelPl: 'Topografia i holotopia',
        pkLabelPl: 'Budowa makroskopowa i sąsiedztwo',
      };
    case 'skin':
    default:
      return {
        labelPl: 'Powłoka wspólna / dermatom',
        swatchHex: '#e2b89b',
        ppLabelPl: 'Obszar topograficzny skóry',
        pkLabelPl: 'Warstwy i unerwienie czuciowe',
      };
  }
}

/**
 * Builds the complete 11-section learning curriculum inside Ścieżka nauki,
 * combining all 37 core lessons with supplementary modules so 100% of all 280
 * structures in ANATOMY_DB can be explored in isolated 3D Duolingo Learn Mode.
 */
export function buildLearnCurriculumSections(): LearnCurriculumSection[] {
  const coveredIds = new Set<string>();
  const sections: LearnCurriculumSection[] = SKILL_SECTIONS.map((sec) => {
    const lessons: LearnCurriculumLesson[] = sec.lessons.map((les) => {
      const uniqueIds = Array.from(
        new Set(les.structureIds.filter((sid) => Boolean(ANATOMY_MAP[sid]))),
      );
      for (const sid of uniqueIds) coveredIds.add(sid);
      return {
        id: les.id,
        sectionId: sec.id,
        order: les.order,
        title: les.title,
        subtitle: les.subtitle,
        iconName: les.iconName,
        xpReward: les.xpReward,
        structureIds: uniqueIds,
      };
    });
    return {
      id: sec.id,
      number: sec.number,
      title: sec.title,
      subtitle: sec.subtitle,
      accentColor: sec.accentColor,
      lessons,
    };
  });

  // Group any remaining ANATOMY_DB structures into regional supplementary lessons
  // so every single one of the 280 structures is included in Poznaj anatomię 3D
  const uncoveredByRegion = new Map<RegionId, string[]>();
  for (const item of ANATOMY_DB) {
    if (coveredIds.has(item.id)) continue;
    const list = uncoveredByRegion.get(item.region) ?? [];
    list.push(item.id);
    uncoveredByRegion.set(item.region, list);
  }

  for (const sec of sections) {
    const extraIds = uncoveredByRegion.get(sec.id);
    if (!extraIds || extraIds.length === 0) continue;

    // Split into bite-sized Duolingo modules of up to 12 structures
    const chunkSize = 12;
    for (let i = 0; i < extraIds.length; i += chunkSize) {
      const slice = extraIds.slice(i, i + chunkSize);
      const partIdx = Math.floor(i / chunkSize) + 1;
      const totalParts = Math.ceil(extraIds.length / chunkSize);
      const nextOrder = sec.lessons.length + 1;
      sec.lessons.push({
        id: `${sec.id}_extra_3d_${partIdx}`,
        sectionId: sec.id,
        order: nextOrder,
        title:
          totalParts > 1
            ? `Atlas 3D regionu: struktury dodatkowe (cz. ${partIdx})`
            : 'Atlas 3D regionu: struktury dodatkowe i topografia',
        subtitle: 'Pozostałe mięśnie, punkty kostne, więzadła, kaletki i ścięgna tego regionu w izolacji 3D',
        iconName: 'activity',
        xpReward: 45,
        structureIds: slice,
        isSupplementary: true,
      });
    }
  }

  return sections;
}

export function getAllLearnLessons(): LearnCurriculumLesson[] {
  return buildLearnCurriculumSections().flatMap((s) => s.lessons);
}

export function getLearnLessonById(lessonId: string): LearnCurriculumLesson | undefined {
  return getAllLearnLessons().find((l) => l.id === lessonId);
}

export function getLearnLessonForStructure(structureId: string): LearnCurriculumLesson | undefined {
  const all = getAllLearnLessons();
  return all.find((l) => l.structureIds.includes(structureId));
}

function buildDistractorStructures(
  target: AnatomicalStructure,
  lessonPool: AnatomicalStructure[],
  count: number,
): AnatomicalStructure[] {
  const sameCategoryInLesson = lessonPool.filter(
    (s) => s.id !== target.id && s.category === target.category,
  );
  const otherInLesson = lessonPool.filter(
    (s) => s.id !== target.id && s.category !== target.category,
  );
  const sameCategoryInRegion = ANATOMY_DB.filter(
    (s) =>
      s.id !== target.id &&
      s.region === target.region &&
      s.category === target.category &&
      !lessonPool.some((lp) => lp.id === s.id),
  );
  const fallbackRegional = ANATOMY_DB.filter(
    (s) =>
      s.id !== target.id &&
      s.region === target.region &&
      !lessonPool.some((lp) => lp.id === s.id),
  );

  const combined: AnatomicalStructure[] = [];
  for (const cand of [
    ...sameCategoryInLesson,
    ...sameCategoryInRegion,
    ...otherInLesson,
    ...fallbackRegional,
    ...ANATOMY_DB,
  ]) {
    if (cand.id === target.id) continue;
    if (combined.some((c) => c.id === cand.id)) continue;
    combined.push(cand);
    if (combined.length >= count) break;
  }
  return combined;
}

function rotateOptionsDeterministically<T>(items: T[], seedStr: string): T[] {
  if (items.length <= 1) return items;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const offset = hash % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function createMicroCheckForStructure(
  target: AnatomicalStructure,
  lessonStructures: AnatomicalStructure[],
  checkIndex: number,
): LearnMicroCheckStep {
  const kinds: LearnMicroCheckKind[] = [
    'identify_3d',
    'pick_attachment_or_function',
    'clinical_true_false',
  ];
  const kind = kinds[checkIndex % kinds.length];
  const distractors = buildDistractorStructures(target, lessonStructures, 3);
  const bilingualTarget = formatBilingualName(target.namePl, target.nameLt);

  if (kind === 'identify_3d') {
    const rawOptions: LearnMicroCheckOption[] = [
      {
        id: target.id,
        labelPl: target.namePl,
        sublabelLt: target.nameLt,
        isCorrect: true,
      },
      ...distractors.slice(0, 3).map((d) => ({
        id: d.id,
        labelPl: d.namePl,
        sublabelLt: d.nameLt,
        isCorrect: false,
      })),
    ];
    return {
      type: 'micro_check',
      id: `mc_id3d_${target.id}_${checkIndex}`,
      kind: 'identify_3d',
      targetStructure: target,
      promptPl: 'Mikro-ćwiczenie 3D: Jaka struktura jest teraz wyizolowana na modelu stawu?',
      subtitlePl:
        'Przyjrzyj się wyizolowanej strukturze oraz kościom tworzącym staw w oknie 3D (możesz swobodnie obracać model).',
      options: rotateOptionsDeterministically(rawOptions, `${target.id}_id3d_${checkIndex}`),
      explanationPl: `${bilingualTarget} — ${target.functionDesc}`,
      xpReward: 10,
    };
  }

  if (kind === 'pick_attachment_or_function') {
    const askAttachment = target.category === 'muscle' || target.category === 'ligament';
    const rawOptions: LearnMicroCheckOption[] = [
      {
        id: `${target.id}_correct`,
        labelPl: askAttachment ? `${target.pp} → ${target.pk}` : target.functionDesc,
        isCorrect: true,
      },
      ...distractors.slice(0, 2).map((d) => ({
        id: `${d.id}_dist`,
        labelPl: askAttachment ? `${d.pp} → ${d.pk}` : d.functionDesc,
        isCorrect: false,
      })),
    ];
    return {
      type: 'micro_check',
      id: `mc_func_${target.id}_${checkIndex}`,
      kind: 'pick_attachment_or_function',
      targetStructure: target,
      promptPl: askAttachment
        ? `Wskaż prawidłowy przebieg / przyczepy (PP → PK) dla: ${bilingualTarget}`
        : `Wskaż główną rolę anatomiczną i biomechaniczną dla: ${bilingualTarget}`,
      subtitlePl:
        'Bez stresu i bez utraty serc — sprawdź, czy kojarzysz przebieg i działanie właśnie poznanej struktury 3D.',
      options: rotateOptionsDeterministically(rawOptions, `${target.id}_func_${checkIndex}`),
      explanationPl: askAttachment
        ? `Prawidłowy przebieg ${target.namePl}: PP: ${target.pp} | PK: ${target.pk}`
        : `${bilingualTarget}: ${target.functionDesc}`,
      xpReward: 10,
    };
  }

  // clinical_true_false
  const isTrueStatement = checkIndex % 2 === 0;
  const swapPartner = distractors[0] ?? target;
  const statementText = isTrueStatement
    ? target.clinicalCorrelation
    : swapPartner.clinicalCorrelation;

  return {
    type: 'micro_check',
    id: `mc_tf_${target.id}_${checkIndex}`,
    kind: 'clinical_true_false',
    targetStructure: target,
    promptPl: `Prawda czy Fałsz dla struktury ${bilingualTarget}?`,
    subtitlePl: `„${statementText}”`,
    options: [
      {
        id: 'true',
        labelPl: 'Prawda — ten opis kliniczny dotyczy badanej struktury',
        isCorrect: isTrueStatement,
      },
      {
        id: 'false',
        labelPl: 'Fałsz — ten opis dotyczy innej struktury anatomicznej',
        isCorrect: !isTrueStatement,
      },
    ],
    explanationPl: isTrueStatement
      ? `Zgadza się! Korelacja kliniczna dla ${bilingualTarget}: ${target.clinicalCorrelation}`
      : `To opis dla ${formatBilingualName(swapPartner.namePl, swapPartner.nameLt)}. Natomiast dla ${bilingualTarget}: ${target.clinicalCorrelation}`,
    xpReward: 10,
  };
}

/**
 * Builds an interleaved Duolingo-style 3D learning session:
 * - Every structure gets an interactive 3D Discovery Card (discover_3d) with isolated 3D joint view
 * - Every 2 structures (and at the end of the module), a stress-free Micro-Check (micro_check) reinforces memory
 */
export function buildLearnSessionSteps(
  structureIds: string[],
  tissueFilter: LearnTissueFilter = 'all',
): LearnSessionStep[] {
  const allLessonStructures = structureIds
    .map((sid) => ANATOMY_MAP[sid])
    .filter((s): s is AnatomicalStructure => Boolean(s));

  if (allLessonStructures.length === 0) return [];

  const filtered = allLessonStructures.filter((s) =>
    doesStructureMatchTissueFilter(s, tissueFilter),
  );
  const activeStructures = filtered.length > 0 ? filtered : allLessonStructures;

  const steps: LearnSessionStep[] = [];
  let checkCounter = 0;

  for (let i = 0; i < activeStructures.length; i++) {
    const structure = activeStructures[i];
    steps.push({
      type: 'discover_3d',
      id: `disc_${structure.id}_${i}`,
      structure,
      stepIndexInLesson: i + 1,
      totalStructuresInLesson: activeStructures.length,
      xpReward: 5,
    });

    const isSecondPair = (i + 1) % 2 === 0;
    const isLast = i === activeStructures.length - 1;
    if (isSecondPair || isLast) {
      // Create a micro-check targeting the current structure (or the previous one in the pair)
      const targetForCheck =
        isSecondPair && checkCounter % 2 === 1 && i > 0
          ? activeStructures[i - 1]
          : structure;
      steps.push(
        createMicroCheckForStructure(targetForCheck, activeStructures, checkCounter),
      );
      checkCounter += 1;
    }
  }

  return steps;
}
