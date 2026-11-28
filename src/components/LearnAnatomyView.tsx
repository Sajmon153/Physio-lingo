import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  HeartHandshake,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  Zap,
} from 'lucide-react';
import { ANATOMY_DB, ANATOMY_MAP } from '../data/anatomyDb';
import { BONY_LANDMARKS } from '../data/bonyLandmarks';
import { MUSCLE_ACTIONS_MAP } from '../data/muscleActionsDb';
import { formatBilingualName } from '../three/anatomyTranslator';
import { resolveAttachedMuscleTarget } from '../three/boneSurfaceZones';
import {
  AnatomicalStructure,
  LessonNode,
  StructureIsolationContextMode,
  UserProgress,
} from '../types/anatomy';
import {
  buildLearnCurriculumSections,
  buildLearnSessionSteps,
  doesStructureMatchTissueFilter,
  getCategoryVisualMeta,
  getLearnLessonById,
  LEARN_TISSUE_FILTERS,
  type LearnCurriculumLesson,
  type LearnDiscoveryFocusTab,
  type LearnTissueFilter,
} from '../utils/learnModeLogic';
import { AnatomyViewport3D, type SelectedPartInfo } from './AnatomyViewport3D';
import { MuscleMotionSimulator3D } from './MuscleMotionSimulator3D';

export interface LearnSessionTarget {
  lessonId: string;
  initialStructureId?: string;
}

interface LearnAnatomyViewProps {
  progress: UserProgress;
  activeSessionTarget: LearnSessionTarget | null;
  onChangeSessionTarget: (target: LearnSessionTarget | null) => void;
  onMarkStructureLearned: (structureId: string, xpGain?: number) => void;
  onCompleteLearnLesson: (lessonId: string, structureIds: string[], bonusXp?: number) => void;
  onStartQuizLesson?: (lesson: LessonNode) => void;
  onReturnToQuizPath?: () => void;
}

export const LearnAnatomyView: React.FC<LearnAnatomyViewProps> = ({
  progress,
  activeSessionTarget,
  onChangeSessionTarget,
  onMarkStructureLearned,
  onCompleteLearnLesson,
  onStartQuizLesson,
  onReturnToQuizPath,
}) => {
  const [tissueFilter, setTissueFilter] = useState<LearnTissueFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isolationMode, setIsolationMode] =
    useState<StructureIsolationContextMode>('joint_bones');
  const [focusTab, setFocusTab] = useState<LearnDiscoveryFocusTab>('structure_3d');
  const [showLiveMotionSim, setShowLiveMotionSim] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedMicroOptionId, setSelectedMicroOptionId] = useState<string | null>(null);
  const [isSessionFinished, setIsSessionFinished] = useState(false);
  const [sessionXpEarned, setSessionXpEarned] = useState(0);
  const [inspectedPartInfo, setInspectedPartInfo] = useState<SelectedPartInfo | null>(null);
  const [previewAttachedStructureId, setPreviewAttachedStructureId] = useState<string | null>(null);

  const isDarkMode = progress.theme === 'dark';
  const learnedSet = useMemo(
    () => new Set(progress.learnedStructureIds ?? []),
    [progress.learnedStructureIds],
  );
  const completedLearnSet = useMemo(
    () => new Set(progress.completedLearnLessonIds ?? []),
    [progress.completedLearnLessonIds],
  );

  const sections = useMemo(() => buildLearnCurriculumSections(), []);
  const activeLesson: LearnCurriculumLesson | undefined = useMemo(() => {
    if (!activeSessionTarget) return undefined;
    return getLearnLessonById(activeSessionTarget.lessonId);
  }, [activeSessionTarget]);

  const sessionSteps = useMemo(() => {
    if (!activeLesson) return [];
    return buildLearnSessionSteps(activeLesson.structureIds, tissueFilter);
  }, [activeLesson, tissueFilter]);

  // Reset or jump to requested initialStructureId whenever activeSessionTarget changes
  useEffect(() => {
    if (!activeSessionTarget || !activeLesson) return;
    setIsSessionFinished(false);
    setSelectedMicroOptionId(null);
    setFocusTab('structure_3d');
    setShowLiveMotionSim(false);
    setIsolationMode('joint_bones');

    if (activeSessionTarget.initialStructureId) {
      const targetIdx = sessionSteps.findIndex(
        (s) =>
          s.type === 'discover_3d' &&
          s.structure.id === activeSessionTarget.initialStructureId,
      );
      setStepIndex(targetIdx >= 0 ? targetIdx : 0);
    } else {
      setStepIndex(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSessionTarget?.lessonId, activeSessionTarget?.initialStructureId]);

  const currentStep = sessionSteps[stepIndex] ?? sessionSteps[0];
  const currentStructure: AnatomicalStructure | undefined =
    currentStep?.type === 'discover_3d'
      ? currentStep.structure
      : currentStep?.type === 'micro_check'
        ? currentStep.targetStructure
        : undefined;

  const muscleActionProfile = currentStructure
    ? MUSCLE_ACTIONS_MAP[currentStructure.id]
    : undefined;

  useEffect(() => {
    setSelectedMicroOptionId(null);
    setShowLiveMotionSim(false);
    setInspectedPartInfo(null);
    setPreviewAttachedStructureId(null);
  }, [stepIndex]);

  const attachedMusclesList = useMemo(() => {
    if (!currentStructure) return [];
    const fallbackLandmarkIds: Record<string, string> = {
      fossa_supraspinata: 'scapula_supraspinous_fossa_r',
      fossa_infraspinata: 'scapula_infraspinous_fossa_r',
      cavitas_glenoidalis: 'shoulder_labrum_glenoidale_r',
      acetabulum: 'pelvis_aiis_r',
    };
    const fbId = fallbackLandmarkIds[currentStructure.id];
    const directLandmarks = BONY_LANDMARKS.filter(
      (lm) =>
        lm.side !== 'left' &&
        (lm.structureId === currentStructure.id ||
          lm.id === currentStructure.id ||
          (fbId && lm.id === fbId)),
    );
    const matches =
      directLandmarks.length > 0
        ? directLandmarks
        : BONY_LANDMARKS.filter(
            (lm) => lm.side !== 'left' && lm.boneId === currentStructure.id,
          );

    const unique = new Set<string>();
    for (const lm of matches) {
      for (const m of lm.attachedMuscles ?? []) {
        if (m.trim()) unique.add(m.trim());
      }
    }
    if (unique.size > 0) {
      return Array.from(unique).slice(0, 8);
    }

    if (
      currentStructure.category === 'bone' ||
      currentStructure.category === 'ligament' ||
      currentStructure.category === 'joint_ligament'
    ) {
      return currentStructure.pk
        .split(/[;]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2)
        .slice(0, 6);
    }

    if (currentStructure.category === 'muscle') {
      return [
        `PP: ${currentStructure.pp}`,
        `PK: ${currentStructure.pk}`,
      ];
    }

    return [];
  }, [currentStructure]);

  const handleAdvanceStep = () => {
    if (!activeLesson || !currentStep) return;
    if (currentStep.type === 'discover_3d') {
      onMarkStructureLearned(currentStep.structure.id, currentStep.xpReward);
      setSessionXpEarned((prev) => prev + currentStep.xpReward);
    }

    if (stepIndex + 1 < sessionSteps.length) {
      setStepIndex(stepIndex + 1);
    } else {
      onCompleteLearnLesson(
        activeLesson.id,
        activeLesson.structureIds,
        Math.round(activeLesson.xpReward * 0.6),
      );
      setSessionXpEarned((prev) => prev + Math.round(activeLesson.xpReward * 0.6));
      setIsSessionFinished(true);
    }
  };

  const handleSelectMicroOption = (optionId: string, isCorrect: boolean, xpReward: number) => {
    if (selectedMicroOptionId !== null) return;
    setSelectedMicroOptionId(optionId);
    if (currentStep?.type === 'micro_check') {
      onMarkStructureLearned(
        currentStep.targetStructure.id,
        isCorrect ? xpReward : Math.round(xpReward * 0.5),
      );
      setSessionXpEarned((prev) => prev + (isCorrect ? xpReward : Math.round(xpReward * 0.5)));
    }
  };

  // ===========================================================================
  // STATE B: ACTIVE INTERACTIVE DUOLINGO 3D GUIDED LEARN SESSION
  // ===========================================================================
  if (activeLesson && currentStructure) {
    const categoryMeta = getCategoryVisualMeta(currentStructure.category);
    const bilingualTitle = formatBilingualName(
      currentStructure.namePl,
      currentStructure.nameLt,
    );
    const progressPct =
      sessionSteps.length > 0
        ? Math.round(((stepIndex + (isSessionFinished ? 1 : 0)) / sessionSteps.length) * 100)
        : 100;

    return (
      <div
        data-testid="learn-active-session"
        className="mx-auto w-full max-w-6xl space-y-4 pb-24 md:pb-12"
      >
        {/* Session Header & Progress Bar */}
        <div className="rounded-3xl border-2 border-[#d6e7dc] bg-white p-4 shadow-sm dark:border-[#233d2f] dark:bg-[#112018]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="learn-session-back-btn"
              onClick={() => {
                onChangeSessionTarget(null);
                onReturnToQuizPath?.();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-b-4 border-[#c2d8ca] bg-[#f4faf6] px-3 py-1.5 text-xs font-extrabold text-[#16291f] transition hover:bg-emerald-50 active:translate-y-0.5 active:border-b-2 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#e6f2ea]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Wróć do ścieżki</span>
            </button>

            <div className="min-w-0 flex-1 text-center">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Poznaj anatomię w 3D • {activeLesson.title}
              </div>
              <div className="truncate font-display text-sm font-extrabold text-[#16291f] dark:text-white">
                {bilingualTitle}
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <HeartHandshake className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Tryb nauki • Bez utraty serc</span>
            </div>
          </div>

          {/* Step progress bar + quick structure jump pills */}
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#52695b] dark:text-[#94b0a0]">
              <span>
                Krok {Math.min(stepIndex + 1, sessionSteps.length)} z {sessionSteps.length}
              </span>
              <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                +{sessionXpEarned} XP w tej sesji
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e2ede6] dark:bg-[#182b21]">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Direct Structure Switcher Pills inside current lesson */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {sessionSteps.map((st, idx) => {
                if (st.type !== 'discover_3d') return null;
                const isCurr = idx === stepIndex && !isSessionFinished;
                const isDone = learnedSet.has(st.structure.id) || idx < stepIndex;
                const meta = getCategoryVisualMeta(st.structure.category);
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`learn-step-pill-${st.structure.id}`}
                    onClick={() => {
                      setIsSessionFinished(false);
                      setStepIndex(idx);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                      isCurr
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : isDone
                          ? 'border-emerald-300 bg-emerald-50/80 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-[#c2d8ca] bg-[#f4faf6] text-[#354c3f] hover:border-emerald-400 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#c7dbcf]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: meta.swatchHex }}
                    />
                    <span className="max-w-[150px] truncate">{st.structure.namePl}</span>
                    {isDone && <Check className="h-3 w-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lesson Completion Card */}
        {isSessionFinished ? (
          <div
            data-testid="learn-session-complete-card"
            className="rounded-3xl border-2 border-b-4 border-emerald-600 bg-white p-6 text-center shadow-sm dark:bg-[#112018]"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400">
              <Award className="h-9 w-9" />
            </div>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-[#16291f] dark:text-white">
              Moduł 3D ukończony: {activeLesson.title}!
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-sm font-medium text-[#52695b] dark:text-[#94b0a0]">
              Poznałeś w izolacji 3D wszystkie struktury z tego modułu ({activeLesson.structureIds.length}{' '}
              struktur) wraz z ich przyczepami, biomechaniką i korelacją kliniczną.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>Zdobyto +{sessionXpEarned} XP za naukę w 3D</span>
            </div>

            <div className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
              {activeLesson.structureIds.map((sid) => {
                const st = ANATOMY_MAP[sid];
                if (!st) return null;
                const meta = getCategoryVisualMeta(st.category);
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      const idx = sessionSteps.findIndex(
                        (s) => s.type === 'discover_3d' && s.structure.id === sid,
                      );
                      setIsSessionFinished(false);
                      setStepIndex(idx >= 0 ? idx : 0);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-1.5 text-xs font-bold text-[#16291f] transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: meta.swatchHex }}
                    />
                    <span>{formatBilingualName(st.namePl, st.nameLt)}</span>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {!activeLesson.isSupplementary && onStartQuizLesson && (
                <button
                  type="button"
                  data-testid="learn-launch-quiz-btn"
                  onClick={() =>
                    onStartQuizLesson({
                      id: activeLesson.id,
                      sectionId: activeLesson.sectionId,
                      order: activeLesson.order,
                      title: activeLesson.title,
                      subtitle: activeLesson.subtitle,
                      iconName: activeLesson.iconName,
                      xpReward: activeLesson.xpReward,
                      structureIds: activeLesson.structureIds,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-2xl border-2 border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Sprawdź się w Quizie z tej lekcji</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsSessionFinished(false);
                  setStepIndex(0);
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#c2d8ca] bg-[#f4faf6] px-4 py-2.5 text-sm font-extrabold text-[#16291f] transition hover:bg-emerald-50 active:translate-y-0.5 active:border-b-2 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#e6f2ea]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Powtórz moduł 3D</span>
              </button>

              <button
                type="button"
                data-testid="learn-finish-return-btn"
                onClick={() => {
                  onChangeSessionTarget(null);
                  onReturnToQuizPath?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-b-4 border-amber-600 bg-amber-500 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-amber-600 active:translate-y-0.5 active:border-b-2"
              >
                <span>Wróć do Ścieżki nauki</span>
              </button>
            </div>
          </div>
        ) : (
          /* Main Split Layout: Left 3D Isolated Joint Viewport | Right Duolingo Card */
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Column: Isolated 3D Viewport (7 cols on desktop) */}
            <div className="space-y-2.5 lg:col-span-7">
              {showLiveMotionSim && muscleActionProfile ? (
                <div className="space-y-2 rounded-2xl border-2 border-emerald-500 bg-white p-3 dark:bg-[#112018]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                      <Activity className="h-4 w-4 text-emerald-600" />
                      <span>
                        Symulator skurczu i ruchu 3D: {bilingualTitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLiveMotionSim(false)}
                      className="rounded-xl border border-emerald-600 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200"
                    >
                      Wróć do izolacji statycznej PP/PK
                    </button>
                  </div>
                  <MuscleMotionSimulator3D
                    profile={muscleActionProfile}
                    compact
                    isDarkMode={isDarkMode}
                  />
                </div>
              ) : (
                <AnatomyViewport3D
                  region={currentStructure.region}
                  highlightedStructureId={previewAttachedStructureId ?? currentStructure.id}
                  isolatedStudyTarget={{
                    structureId: previewAttachedStructureId ?? currentStructure.id,
                    contextMode: isolationMode,
                    preferredSide: 'right',
                  }}
                  onChangeIsolationContextMode={setIsolationMode}
                  enableExtendedLayers
                  onSelectPart={setInspectedPartInfo}
                  heightClassName="h-[370px] sm:h-[450px] lg:h-[490px]"
                  isDarkMode={isDarkMode}
                  allowUpload={false}
                />
              )}

              {/* Context Banner below 3D Viewport */}
              <div
                data-testid="learn-isolation-status-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d6e7dc] bg-[#f4faf6] px-3.5 py-2 text-xs dark:border-[#233d2f] dark:bg-[#14261c]"
              >
                <div className="flex items-center gap-2 font-bold text-[#16291f] dark:text-[#e6f2ea]">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-black/20"
                    style={{ backgroundColor: categoryMeta.swatchHex }}
                  />
                  <span>
                    {isolationMode === 'joint_bones'
                      ? 'Izolacja 3D: Tylko badana struktura + kości tworzące ten staw'
                      : isolationMode === 'solo_only'
                        ? 'Izolacja 3D: Wyłącznie sama badana struktura (100% solo)'
                        : 'Izolacja 3D: Badana struktura na tle pełnego szkieletu regionu'}
                  </span>
                </div>
                {inspectedPartInfo && (
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                    Kliknięto 3D: {inspectedPartInfo.bilingualName || inspectedPartInfo.namePl}
                  </span>
                )}
              </div>
            </div>

            {/* Right Column: Interactive Duolingo Discovery or Micro-Check Card (5 cols on desktop) */}
            <div className="flex flex-col justify-between rounded-3xl border-2 border-[#d6e7dc] bg-white p-5 shadow-sm dark:border-[#233d2f] dark:bg-[#112018] lg:col-span-5">
              {currentStep.type === 'discover_3d' ? (
                <div data-testid="learn-discovery-card" className="space-y-4">
                  {/* Structure Identity Header */}
                  <div className="space-y-1.5 border-b border-[#e2ede6] pb-3.5 dark:border-[#233d2f]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c2d8ca] bg-[#f4faf6] px-2.5 py-0.5 text-[11px] font-extrabold text-[#26382e] dark:border-[#294737] dark:bg-[#182b21] dark:text-[#d7ebe0]">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: categoryMeta.swatchHex }}
                        />
                        {categoryMeta.labelPl}
                      </span>
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                        Struktura {currentStep.stepIndexInLesson} z{' '}
                        {currentStep.totalStructuresInLesson}
                      </span>
                    </div>

                    <h2
                      data-testid="learn-structure-title-pl"
                      className="font-display text-xl font-extrabold text-[#16291f] dark:text-white"
                    >
                      {currentStructure.namePl}
                    </h2>
                    {currentStructure.nameLt && (
                      <div
                        data-testid="learn-structure-title-lt"
                        className="text-sm font-bold italic text-emerald-800 dark:text-emerald-300"
                      >
                        {currentStructure.nameLt}
                      </div>
                    )}
                  </div>

                  {/* 4 Interactive Focus Tabs */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#f4faf6] p-1.5 dark:bg-[#182b21]">
                    {(
                      [
                        { id: 'structure_3d', label: '1. Budowa 3D', icon: Box },
                        { id: 'attachments_course', label: '2. Przyczepy / Przebieg', icon: Compass },
                        { id: 'function_motion', label: '3. Czynność i ruch', icon: Activity },
                        { id: 'clinical_palpation', label: '4. Klinika i testy', icon: Stethoscope },
                      ] as const
                    ).map((tab) => {
                      const Icon = tab.icon;
                      const active = focusTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          data-testid={`learn-focus-tab-${tab.id}`}
                          onClick={() => setFocusTab(tab.id)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition ${
                            active
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'text-[#354c3f] hover:bg-white dark:text-[#c7dbcf] dark:hover:bg-[#233d2f]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Tab Content */}
                  {focusTab === 'structure_3d' && (
                    <div className="space-y-3 text-sm">
                      <div className="rounded-2xl border border-[#d6e7dc] bg-[#f4faf6] p-3.5 dark:border-[#233d2f] dark:bg-[#16291f]">
                        <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                          Rola w układzie ruchu
                        </div>
                        <p className="mt-1 leading-relaxed font-medium text-[#16291f] dark:text-[#e6f2ea]">
                          {currentStructure.functionDesc}
                        </p>
                      </div>

                      {/* Lista mięśni / przyczepów pomiędzy Rolą w układzie ruchu a Wskazówką do zapamiętania */}
                      {attachedMusclesList.length > 0 && (
                        <div
                          data-testid="learn-attached-muscles-box"
                          className="rounded-2xl border border-emerald-200 bg-emerald-50/55 p-3.5 dark:border-emerald-800/70 dark:bg-emerald-950/25"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-900 dark:text-emerald-300">
                              {currentStructure.category === 'muscle'
                                ? 'Przyczepy mięśnia (PP i PK)'
                                : 'Przyczepione mięśnie / struktury'}
                            </span>
                            {previewAttachedStructureId && (
                              <button
                                type="button"
                                onClick={() => setPreviewAttachedStructureId(null)}
                                className="rounded-lg border border-emerald-600 bg-white px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-50 dark:bg-[#112018] dark:text-emerald-200"
                              >
                                Wróć do: {currentStructure.namePl}
                              </button>
                            )}
                          </div>
                          <ul className="mt-2 space-y-1.5 text-xs text-[#16291f] dark:text-[#e6f2ea]">
                            {attachedMusclesList.map((mText, idx) => {
                              const resolved = resolveAttachedMuscleTarget(mText);
                              const canPreview = Boolean(
                                resolved.structureId &&
                                  resolved.structureId !== currentStructure.id,
                              );
                              const isPreviewActive =
                                canPreview && previewAttachedStructureId === resolved.structureId;

                              return (
                                <li key={idx}>
                                  {canPreview ? (
                                    <button
                                      type="button"
                                      data-testid={`learn-attached-muscle-${idx}`}
                                      onClick={() =>
                                        setPreviewAttachedStructureId((prev) =>
                                          prev === resolved.structureId
                                            ? null
                                            : (resolved.structureId ?? null),
                                        )
                                      }
                                      className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-1.5 text-left font-semibold transition ${
                                        isPreviewActive
                                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                                          : 'border-emerald-200/80 bg-white/90 text-[#16291f] hover:border-emerald-500 hover:bg-emerald-50 dark:border-emerald-800/60 dark:bg-[#112018] dark:text-emerald-100'
                                      }`}
                                    >
                                      <span
                                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                          isPreviewActive ? 'bg-white' : 'bg-emerald-500'
                                        }`}
                                      />
                                      <span className="leading-snug">{mText}</span>
                                    </button>
                                  ) : (
                                    <div className="flex items-start gap-2 rounded-xl border border-emerald-200/60 bg-white/80 px-2.5 py-1.5 font-medium dark:border-emerald-900/50 dark:bg-[#112018]">
                                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                      <span className="leading-snug">{mText}</span>
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/30">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-900 dark:text-amber-300">
                          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                          <span>Wskazówka do zapamiętania</span>
                        </div>
                        <p className="mt-1 leading-relaxed font-medium text-amber-950 dark:text-amber-100">
                          {currentStructure.funFact}
                        </p>
                      </div>
                    </div>
                  )}

                  {focusTab === 'attachments_course' && (
                    <div className="space-y-3 text-sm">
                      <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/60 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/25">
                        <div className="text-xs font-extrabold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                          {categoryMeta.ppLabelPl}
                        </div>
                        <p className="mt-1 leading-relaxed font-semibold text-[#16291f] dark:text-rose-50">
                          {currentStructure.pp}
                        </p>
                      </div>

                      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                        <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                          {categoryMeta.pkLabelPl}
                        </div>
                        <p className="mt-1 leading-relaxed font-semibold text-[#16291f] dark:text-emerald-50">
                          {currentStructure.pk}
                        </p>
                      </div>

                      {currentStructure.bloodSupply && currentStructure.bloodSupply !== '—' && (
                        <div className="rounded-xl border border-[#d6e7dc] bg-[#f4faf6] px-3 py-2 text-xs dark:border-[#233d2f] dark:bg-[#16291f]">
                          <span className="font-extrabold text-[#16291f] dark:text-white">
                            Unaczynienie:{' '}
                          </span>
                          <span className="font-medium text-[#354c3f] dark:text-[#c7dbcf]">
                            {currentStructure.bloodSupply}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {focusTab === 'function_motion' && (
                    <div className="space-y-3 text-sm">
                      <div className="rounded-2xl border border-[#d6e7dc] bg-[#f4faf6] p-3.5 dark:border-[#233d2f] dark:bg-[#16291f]">
                        <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                          Czynność i biomechanika
                        </div>
                        <p className="mt-1 leading-relaxed font-medium text-[#16291f] dark:text-[#e6f2ea]">
                          {currentStructure.functionDesc}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#d6e7dc] bg-[#f4faf6] p-2.5 text-xs dark:border-[#233d2f] dark:bg-[#16291f]">
                          <div className="font-extrabold text-amber-800 dark:text-amber-300">
                            Unerwienie
                          </div>
                          <div className="mt-0.5 font-semibold text-[#16291f] dark:text-[#e6f2ea]">
                            {currentStructure.innervation}
                          </div>
                        </div>
                        <div className="rounded-xl border border-[#d6e7dc] bg-[#f4faf6] p-2.5 text-xs dark:border-[#233d2f] dark:bg-[#16291f]">
                          <div className="font-extrabold text-emerald-800 dark:text-emerald-300">
                            Segmenty rdzeniowe
                          </div>
                          <div className="mt-0.5 font-mono-tabular font-bold text-[#16291f] dark:text-[#e6f2ea]">
                            {currentStructure.spinalSegments || '—'}
                          </div>
                        </div>
                      </div>

                      {muscleActionProfile && (
                        <button
                          type="button"
                          data-testid="learn-toggle-motion-sim-btn"
                          onClick={() => setShowLiveMotionSim((prev) => !prev)}
                          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-emerald-700 bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-700 active:translate-y-0.5 active:border-b-2"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>
                            {showLiveMotionSim
                              ? 'Pokaż statyczną izolację 3D (PP/PK)'
                              : 'Uruchom żywą symulację skurczu i ruchu 3D'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {focusTab === 'clinical_palpation' && (
                    <div className="space-y-3 text-sm">
                      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-800/70 dark:bg-amber-950/30">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-900 dark:text-amber-300">
                          <Stethoscope className="h-4 w-4 text-amber-600" />
                          <span>Korelacja kliniczna, patologia i palpacja</span>
                        </div>
                        <p className="mt-1.5 leading-relaxed font-medium text-[#16291f] dark:text-amber-50">
                          {currentStructure.clinicalCorrelation}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Duolingo Stress-Free Micro-Check Step */
                <div data-testid="learn-micro-check-card" className="space-y-4">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                    <Zap className="h-3.5 w-3.5 text-amber-500" />
                    <span>Mikro-ćwiczenie utrwalające • +{currentStep.xpReward} XP</span>
                  </div>

                  <h3 className="font-display text-lg font-extrabold text-[#16291f] dark:text-white">
                    {currentStep.promptPl}
                  </h3>
                  <p className="text-xs leading-relaxed font-medium text-[#52695b] dark:text-[#94b0a0]">
                    {currentStep.subtitlePl}
                  </p>

                  <div className="space-y-2">
                    {currentStep.options.map((opt, idx) => {
                      const isPicked = selectedMicroOptionId === opt.id;
                      const isAnswered = selectedMicroOptionId !== null;
                      let btnStyle =
                        'border-[#c2d8ca] bg-[#f4faf6] text-[#16291f] hover:border-emerald-500 hover:bg-emerald-50/60 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#e6f2ea]';
                      if (isAnswered) {
                        if (opt.isCorrect) {
                          btnStyle =
                            'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
                        } else if (isPicked) {
                          btnStyle =
                            'border-amber-500 bg-amber-50 text-amber-950 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-100';
                        } else {
                          btnStyle =
                            'border-[#d6e7dc] bg-white/60 text-[#6b8274] opacity-70 dark:border-[#233d2f] dark:bg-[#112018]';
                        }
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`learn-micro-option-${idx}`}
                          disabled={isAnswered}
                          onClick={() =>
                            handleSelectMicroOption(opt.id, opt.isCorrect, currentStep.xpReward)
                          }
                          className={`flex w-full items-start justify-between gap-2 rounded-2xl border-2 p-3 text-left text-xs font-bold transition ${btnStyle}`}
                        >
                          <div className="space-y-0.5">
                            <div className="font-extrabold">{opt.labelPl}</div>
                            {opt.sublabelLt && (
                              <div className="italic opacity-80">{opt.sublabelLt}</div>
                            )}
                          </div>
                          {isAnswered && opt.isCorrect && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedMicroOptionId !== null && (
                    <div
                      data-testid="learn-micro-explanation"
                      className="rounded-2xl border border-emerald-300 bg-emerald-50/80 p-3 text-xs leading-relaxed font-semibold text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
                    >
                      {currentStep.explanationPl}
                    </div>
                  )}
                </div>
              )}

              {/* Step Navigation Footer */}
              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#e2ede6] pt-4 dark:border-[#233d2f]">
                <button
                  type="button"
                  data-testid="learn-prev-step-btn"
                  disabled={stepIndex === 0}
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-[#c2d8ca] bg-[#f4faf6] px-3 py-2 text-xs font-extrabold text-[#16291f] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#e6f2ea]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Poprzedni</span>
                </button>

                <button
                  type="button"
                  data-testid="learn-next-step-btn"
                  disabled={
                    currentStep.type === 'micro_check' && selectedMicroOptionId === null
                  }
                  onClick={handleAdvanceStep}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>
                    {currentStep.type === 'discover_3d'
                      ? `Znam tę strukturę — Dalej (+${currentStep.xpReward} XP)`
                      : stepIndex + 1 < sessionSteps.length
                        ? 'Kontynuuj naukę 3D'
                        : 'Zakończ moduł 3D'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===========================================================================
  // STATE A: CURRICULUM & TISSUE BROWSER INSIDE ŚCIEŻKA NAUKI
  // ===========================================================================
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <div data-testid="learn-curriculum-browser" className="space-y-6">
      {/* Filter & Search Header Card */}
      <div className="rounded-3xl border-2 border-[#d6e7dc] bg-white p-4 shadow-sm dark:border-[#233d2f] dark:bg-[#112018]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#16291f] dark:text-white">
              Poznaj anatomię w izolacji 3D (krok po kroku jak na Duolingo)
            </h2>
            <p className="text-xs font-medium text-[#52695b] dark:text-[#94b0a0]">
              Kliknij cały moduł lub pojedynczą strukturę (np. wybrane więzadło, mięsień lub kaletkę) — w oknie 3D zobaczysz wyłącznie tę strukturę oraz kości tworzące dany staw.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            Poznano {learnedSet.size} / {ANATOMY_DB.length} struktur 3D
          </div>
        </div>

        {/* Search input */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b8274]" />
          <input
            type="text"
            data-testid="learn-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Szukaj struktury po polsku lub po łacinie (np. więzadło kruczo-barkowe, labrum glenoidale, m. nadgrzebieniowy)..."
            className="w-full rounded-2xl border-2 border-[#c2d8ca] bg-[#f4faf6] py-2 pr-4 pl-10 text-xs font-bold text-[#16291f] placeholder:text-[#6b8274] focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-[#294737] dark:bg-[#182b21] dark:text-white"
          />
        </div>

        {/* Tissue Category Filter Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {LEARN_TISSUE_FILTERS.map((f) => {
            const active = tissueFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-testid={`learn-tissue-filter-${f.id}`}
                onClick={() => setTissueFilter(f.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? 'border-emerald-700 bg-emerald-600 text-white shadow-sm'
                    : 'border-[#c2d8ca] bg-[#f4faf6] text-[#26382e] hover:border-emerald-400 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#d7ebe0]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: f.swatchHex }}
                />
                <span>{f.shortLabelPl}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 11 Regional Sections & Lessons */}
      {sections.map((section) => {
        const visibleLessons = section.lessons
          .map((les) => {
            const matchingStructs = les.structureIds
              .map((sid) => ANATOMY_MAP[sid])
              .filter((st): st is AnatomicalStructure => Boolean(st))
              .filter((st) => doesStructureMatchTissueFilter(st, tissueFilter))
              .filter((st) => {
                if (!normalizedQuery) return true;
                const hay = `${st.namePl} ${st.nameLt ?? ''} ${st.nameEn ?? ''} ${st.aliases.join(' ')}`.toLowerCase();
                return hay.includes(normalizedQuery);
              });
            return { lesson: les, matchingStructs };
          })
          .filter((item) => item.matchingStructs.length > 0);

        if (visibleLessons.length === 0) return null;

        return (
          <section key={section.id} className="space-y-3">
            <div className="rounded-3xl border-2 border-b-4 border-emerald-700 bg-emerald-600 p-4 text-white shadow-sm">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/85">
                Dział {section.number} • Tryb nauki 3D
              </div>
              <h3 className="font-display text-lg font-extrabold sm:text-xl">
                {section.title}
              </h3>
              <p className="text-xs font-medium text-white/90">{section.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {visibleLessons.map(({ lesson, matchingStructs }) => {
                const learnedCount = lesson.structureIds.filter((sid) =>
                  learnedSet.has(sid),
                ).length;
                const isModCompleted =
                  completedLearnSet.has(lesson.id) ||
                  learnedCount === lesson.structureIds.length;

                return (
                  <div
                    key={lesson.id}
                    data-testid={`learn-lesson-card-${lesson.id}`}
                    className="flex flex-col justify-between rounded-3xl border-2 border-[#d6e7dc] bg-white p-4 shadow-sm dark:border-[#233d2f] dark:bg-[#112018]"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                            Moduł {lesson.order} • Poznano {learnedCount}/{lesson.structureIds.length}
                          </div>
                          <h4 className="font-display text-base font-extrabold text-[#16291f] dark:text-white">
                            {lesson.title}
                          </h4>
                          <p className="text-xs text-[#52695b] dark:text-[#94b0a0]">
                            {lesson.subtitle}
                          </p>
                        </div>

                        {isModCompleted && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                            Poznano
                          </span>
                        )}
                      </div>

                      {/* Clickable single-structure chips */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {matchingStructs.map((st) => {
                          const meta = getCategoryVisualMeta(st.category);
                          const isStLearned = learnedSet.has(st.id);
                          return (
                            <button
                              key={st.id}
                              type="button"
                              data-testid={`learn-structure-chip-${st.id}`}
                              onClick={() =>
                                onChangeSessionTarget({
                                  lessonId: lesson.id,
                                  initialStructureId: st.id,
                                })
                              }
                              title={`Poznaj w izolacji 3D na stawie: ${formatBilingualName(st.namePl, st.nameLt)}`}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-left text-[11px] font-bold transition ${
                                isStLearned
                                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-100'
                                  : 'border-[#c2d8ca] bg-[#f4faf6] text-[#16291f] hover:border-emerald-500 hover:bg-emerald-50 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#e6f2ea]'
                              }`}
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                                style={{ backgroundColor: meta.swatchHex }}
                              />
                              <span>{formatBilingualName(st.namePl, st.nameLt)}</span>
                              {isStLearned && (
                                <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#e2ede6] pt-3 dark:border-[#233d2f]">
                      <button
                        type="button"
                        data-testid={`learn-start-lesson-${lesson.id}`}
                        onClick={() =>
                          onChangeSessionTarget({
                            lessonId: lesson.id,
                            initialStructureId: matchingStructs[0]?.id,
                          })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-emerald-700 bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Poznaj krok po kroku w 3D</span>
                      </button>

                      {!lesson.isSupplementary && onStartQuizLesson && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartQuizLesson({
                              id: lesson.id,
                              sectionId: lesson.sectionId,
                              order: lesson.order,
                              title: lesson.title,
                              subtitle: lesson.subtitle,
                              iconName: lesson.iconName,
                              xpReward: lesson.xpReward,
                              structureIds: lesson.structureIds,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-2xl border-2 border-b-4 border-[#c2d8ca] bg-[#f4faf6] px-3 py-2 text-xs font-extrabold text-[#16291f] transition hover:bg-emerald-50 active:translate-y-0.5 active:border-b-2 dark:border-[#294737] dark:bg-[#182b21] dark:text-[#e6f2ea]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Quiz</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
