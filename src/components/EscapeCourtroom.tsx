import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Delete,
  Eye,
  KeyRound,
  Lightbulb,
  Lock,
  LockOpen,
  RotateCcw,
  Scale,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  CaseSubmission,
  EvidenceItem,
  GameCase,
  GameServer,
  GradeLevel,
  JudgeVerdict,
  ServerParticipant,
} from '../types/game';
import { recordCaseSubmission } from '../services/serverService';
import { CameraPreset } from '../three/escapeScenes';
import { EscapeRoom3DViewport } from './EscapeRoom3DViewport';
import { InteractiveDeviceModal } from './InteractiveDeviceModal';

interface EscapeCourtroomProps {
  cases: GameCase[];
  nickname: string;
  grade: GradeLevel;
  server: GameServer | null;
  participant: ServerParticipant | null;
  initialSubmissions: CaseSubmission[];
  onParticipantUpdated: (next: ServerParticipant) => void;
  onExitToLanding: () => void;
}

export function EscapeCourtroom({
  cases,
  nickname,
  grade,
  server,
  participant,
  initialSubmissions,
  onParticipantUpdated,
  onExitToLanding,
}: EscapeCourtroomProps) {
  const [submissionsMap, setSubmissionsMap] = useState<Record<string, CaseSubmission>>(() => {
    const map: Record<string, CaseSubmission> = {};
    for (const sub of initialSubmissions) {
      map[sub.caseId] = sub;
    }
    return map;
  });

  const firstPendingIndex = useMemo(() => {
    const idx = cases.findIndex((c) => !submissionsMap[c.caseId]);
    return idx === -1 ? 0 : idx;
  }, [cases, submissionsMap]);

  const [currentIndex, setCurrentIndex] = useState<number>(firstPendingIndex);
  const [showCertificate, setShowCertificate] = useState<boolean>(
    cases.length > 0 && cases.every((c) => Boolean(submissionsMap[c.caseId]))
  );

  // 3D Room Exploration & Modal State
  const [unlockedCaseIds, setUnlockedCaseIds] = useState<Record<string, boolean>>({});
  const [collectedIds, setCollectedIds] = useState<Record<string, boolean>>({});
  const [cameraPresets, setCameraPresets] = useState<CameraPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string>('overview');
  const [focusTargetId, setFocusTargetId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [briefingExpanded, setBriefingExpanded] = useState<boolean>(true);

  const [activeEvidence, setActiveEvidence] = useState<EvidenceItem | null>(null);
  const [showDoorLockModal, setShowDoorLockModal] = useState<boolean>(false);
  const [showCourtroomModal, setShowCourtroomModal] = useState<boolean>(false);

  // Keypad State
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [showHint, setShowHint] = useState(false);

  // Courtroom Deliberation State
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [reasoning, setReasoning] = useState('');
  const [judging, setJudging] = useState(false);
  const [judgeError, setJudgeError] = useState('');

  // Countdown Timer
  const initialSeconds = (server?.timeLimitMinutes ?? 40) * 60;
  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);

  useEffect(() => {
    const completedCount = Object.keys(submissionsMap).length;
    if (showCertificate || completedCount >= cases.length) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showCertificate, submissionsMap, cases.length]);

  const currentCase = cases[currentIndex];
  const existingSubmission = currentCase ? submissionsMap[currentCase.caseId] : undefined;
  const isUnlocked = currentCase
    ? Boolean(unlockedCaseIds[currentCase.caseId] || existingSubmission)
    : false;
  const allCompleted = cases.length > 0 && cases.every((c) => Boolean(submissionsMap[c.caseId]));

  const allowHints = server ? server.allowHints : true;
  const requireReasoning = server ? server.requireReasoning : true;

  // Reset per-room state when changing chambers
  useEffect(() => {
    if (!currentCase) return;
    setActivePresetId('overview');
    setFocusTargetId(null);
    setActiveEvidence(null);
    setShowDoorLockModal(false);
    setShowCourtroomModal(false);
    setCodeInput('');
    setCodeError('');
    setShowHint(false);
    setJudgeError('');
    setSelectedOption(null);
    setReasoning('');
  }, [currentCase?.caseId]);

  const handleRegisterPresets = useCallback((presets: CameraPreset[]) => {
    setCameraPresets(presets);
  }, []);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleSelect3DTarget = useCallback(
    (targetId: string) => {
      if (!currentCase) return;
      setFocusTargetId(targetId);

      if (targetId === 'escape-door') {
        if (isUnlocked) {
          setShowCourtroomModal(true);
        } else {
          setShowDoorLockModal(true);
        }
        return;
      }

      const foundEv = currentCase.evidenceItems.find((ev) => ev.id === targetId);
      if (foundEv) {
        setActiveEvidence(foundEv);
      }
    },
    [currentCase, isUnlocked]
  );

  const handleCollectEvidence = (evidenceId: string) => {
    setCollectedIds((prev) => ({ ...prev, [evidenceId]: true }));
  };

  const handleKeypadPress = (digit: string) => {
    if (!currentCase) return;
    setCodeError('');
    if (codeInput.length < Math.max(6, currentCase.puzzleCode.length + 2)) {
      setCodeInput((prev) => prev + digit);
    }
  };

  const handleUnlockAttempt = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentCase) return;
    const normalizedInput = codeInput.trim().toUpperCase();
    const normalizedAnswer = currentCase.puzzleCode.trim().toUpperCase();
    if (!normalizedInput) {
      setCodeError('3D 방에서 찾은 단서 숫자를 입력해 주세요.');
      return;
    }
    if (normalizedInput !== normalizedAnswer) {
      setCodeError('보안 코드가 일치하지 않습니다. 3D 공간 속 스마트폰·문서 단서를 다시 살펴보세요.');
      return;
    }
    setCodeError('');
    setUnlockedCaseIds((prev) => ({ ...prev, [currentCase.caseId]: true }));
    setShowDoorLockModal(false);
    setShowCourtroomModal(true);
  };

  const handleSubmitVerdict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCase) return;
    setJudgeError('');

    if (selectedOption === null) {
      setJudgeError('재판소에서 내릴 대응 방안을 하나 선택해 주세요.');
      return;
    }

    const trimmedReason = reasoning.trim();
    if (requireReasoning && trimmedReason.length < 8) {
      setJudgeError('왜 그렇게 판단했는지 변론 이유를 8자 이상 간단히 작성해 주세요.');
      return;
    }

    const optionLabel = currentCase.options[selectedOption] ?? '';
    const finalReasoning =
      trimmedReason || '선택한 대응 방안이 디지털 윤리 원칙에 가장 적합하다고 판단했습니다.';

    setJudging(true);
    try {
      const response = await fetch('/api/judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseTitle: currentCase.title,
          category: currentCase.category,
          situation: currentCase.situation,
          selectedOptionLabel: optionLabel,
          reasoning: finalReasoning,
          studentGrade: grade,
          nickname,
        }),
      });

      const data = (await response.json()) as JudgeVerdict & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'AI 재판관 응답 중 오류가 발생했습니다.');
      }

      const verdict: JudgeVerdict = {
        verdictTitle: data.verdictTitle,
        feedback: data.feedback,
        takeaway: data.takeaway,
        score: data.score,
      };

      if (server && participant) {
        const result = await recordCaseSubmission({
          server,
          participant,
          gameCase: currentCase,
          selectedOptionIndex: selectedOption,
          selectedOptionLabel: optionLabel,
          reasoning: finalReasoning,
          verdict,
          totalCasesInServer: cases.length,
        });
        onParticipantUpdated(result.updatedParticipant);
        setSubmissionsMap((prev) => ({ ...prev, [currentCase.caseId]: result.submission }));
      } else {
        const localSub: CaseSubmission = {
          submissionId: `local_${currentCase.caseId}`,
          serverId: 'practice',
          serverOwnerId: 'local',
          studentUid: 'local',
          nickname,
          grade,
          caseId: currentCase.caseId,
          caseTitle: currentCase.title,
          puzzleSolved: true,
          selectedOptionIndex: selectedOption,
          selectedOptionLabel: optionLabel,
          reasoning: finalReasoning,
          aiVerdictTitle: verdict.verdictTitle,
          aiFeedback: verdict.feedback,
          aiTakeaway: verdict.takeaway,
          score: verdict.score,
        };
        setSubmissionsMap((prev) => ({ ...prev, [currentCase.caseId]: localSub }));
      }
    } catch (err) {
      setJudgeError(err instanceof Error ? err.message : '판결 요청 중 오류가 발생했습니다.');
    } finally {
      setJudging(false);
    }
  };

  const handleGoNextRoom = () => {
    setShowCourtroomModal(false);
    if (currentIndex < cases.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else if (allCompleted) {
      setShowCertificate(true);
    }
  };

  const totalScore = useMemo(() => {
    return Object.values(submissionsMap).reduce((acc, s) => acc + s.score, 0);
  }, [submissionsMap]);

  const averageScore = useMemo(() => {
    const count = Object.values(submissionsMap).length;
    return count > 0 ? Math.round(totalScore / count) : 0;
  }, [submissionsMap, totalScore]);

  if (!currentCase) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-600 mb-4">활성화된 사건 법정이 없습니다.</p>
        <button
          type="button"
          onClick={onExitToLanding}
          className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium cursor-pointer"
        >
          홈으로 돌아가기
        </button>
      </div>
    );
  }

  // Final Escape Certificate View
  if (showCertificate && allCompleted) {
    const orderedSubs = cases.map((c) => submissionsMap[c.caseId]).filter(Boolean);
    return (
      <main className="max-w-5xl mx-auto px-4 md:px-8 pt-8 pb-24 md:pb-16 space-y-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-slate-100">
            <div>
              <p className="text-xs font-mono text-emerald-700 font-semibold mb-2">
                3D ESCAPE COMPLETE · ALL CHAMBERS CLEARED
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 mb-2">
                디지털 시민 법정 탈출 인증서
              </h1>
              <p className="text-sm text-slate-600">
                {nickname} ({grade}) ·{' '}
                {server ? `${server.name} (코드: ${server.joinCode})` : '자유 연습 서버'}
              </p>
            </div>
            <div className="flex items-center gap-6 shrink-0">
              <div className="text-right">
                <p className="text-xs text-slate-500">총 윤리 역량 점수</p>
                <p className="font-mono tabular-nums text-3xl font-bold text-blue-700">
                  {totalScore}{' '}
                  <span className="text-sm font-normal text-slate-500">/ {cases.length * 100}</span>
                </p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Award className="w-8 h-8" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500 mb-1">해결한 3D 방탈출</p>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900">
                {cases.length} / {cases.length} 개
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">평균 성찰 점수</p>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900">
                {averageScore}점
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">남은 제한 시간</p>
              <p className="font-mono tabular-nums text-xl font-bold text-slate-900">
                {formatTime(secondsLeft)}
              </p>
            </div>
          </div>

          <div className="pt-8 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">법정별 AI 재판관 판결 요약</h2>
            <div className="divide-y divide-slate-100">
              {orderedSubs.map((sub, idx) => (
                <div key={sub.caseId} className="py-5 first:pt-2 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                    <p className="text-sm font-bold text-slate-900">
                      0{idx + 1}. {sub.caseTitle}
                    </p>
                    <span className="font-mono tabular-nums text-sm font-semibold text-blue-700">
                      {sub.score}점
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-700 mb-1">{sub.aiVerdictTitle}</p>
                  <p className="text-sm text-slate-600 leading-relaxed mb-2">{sub.aiFeedback}</p>
                  <p className="text-xs text-emerald-800 bg-emerald-50/70 px-3 py-2 rounded-lg">
                    핵심 원칙: {sub.aiTakeaway}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-slate-100 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setShowCertificate(false)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              3D 방 다시 둘러보기
            </button>
            <button
              type="button"
              onClick={onExitToLanding}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              홈으로 돌아가기
            </button>
          </div>
        </div>
      </main>
    );
  }

  const collectedInRoom = currentCase.evidenceItems.filter((ev) => collectedIds[ev.id]).length;

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-8 pt-4 md:pt-6 pb-24 md:pb-12 space-y-4">
      {/* Top Session & Stage Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 md:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs md:text-sm text-slate-600">
          <button
            type="button"
            onClick={onExitToLanding}
            className="min-h-[36px] inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            나가기
          </button>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span className="font-semibold text-slate-900">{nickname}</span>
          <span>{grade}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>{server ? `${server.name} (${server.joinCode})` : '자유 연습 서버'}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {cases.map((c, idx) => {
              const done = Boolean(submissionsMap[c.caseId]);
              const active = idx === currentIndex;
              return (
                <button
                  key={c.caseId}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 ${
                    active
                      ? 'bg-blue-600 text-white'
                      : done
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs md:text-sm font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
              <Clock className="w-4 h-4 text-slate-500" />
              {formatTime(secondsLeft)}
            </span>
            <span className="text-blue-700 font-bold">{totalScore}점</span>
            {allCompleted && (
              <button
                type="button"
                onClick={() => setShowCertificate(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-sans text-xs font-semibold cursor-pointer"
              >
                인증서
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Case Situation Briefing Strip (outside 3D canvas so viewport stays unobstructed) */}
      <section className="bg-white border border-slate-200 rounded-2xl px-4 py-3 md:px-5 md:py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-blue-700 font-medium truncate">
              {currentCase.subtitle} · {currentCase.category}
            </p>
            <h1 className="font-display text-base md:text-xl font-bold text-slate-900 truncate">
              {currentCase.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setBriefingExpanded((prev) => !prev)}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {briefingExpanded ? '사건 내용 접기' : '사건 내용 보기'}
            {briefingExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
        {briefingExpanded && (
          <p className="mt-2.5 pt-2.5 border-t border-slate-100 text-xs md:text-sm text-slate-700 leading-relaxed">
            {currentCase.situation}
          </p>
        )}
      </section>

      {/* Main Unobstructed 3D Escape Room Stage + Bottom Control Dock */}
      <section className="relative">
        <EscapeRoom3DViewport
          gameCase={currentCase}
          collectedIds={collectedIds}
          isUnlocked={isUnlocked}
          activePresetId={activePresetId}
          focusTargetId={focusTargetId}
          onSelectTarget={handleSelect3DTarget}
          onRegisterPresets={handleRegisterPresets}
        />

        {/* Top-left subtle 3D navigation guide (zero backdrop-blur) */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 bg-slate-950/85 text-slate-100 px-3 py-1.5 rounded-xl text-[11px] md:text-xs border border-slate-700">
          화면 드래그: 둘러보기 · 반짝이는 기기/단서 탭: 조사하기
        </div>

        {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[920px] z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="px-3.5 py-1 rounded-t-xl bg-slate-900 text-slate-200 text-[11px] font-medium border border-b-0 border-slate-700 inline-flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                단서 · 카메라 컨트롤 열기 ({collectedInRoom}/{currentCase.evidenceItems.length})
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                컨트롤 숨기기
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="w-full bg-slate-900/95 border border-slate-700 rounded-2xl p-3 md:p-3.5 text-white flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-xl">
              {/* Camera Presets */}
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <Camera className="w-4 h-4 text-slate-400 shrink-0 mr-1" />
                {cameraPresets.map((preset) => {
                  const active = activePresetId === preset.id && !focusTargetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setFocusTargetId(null);
                        setActivePresetId(preset.id);
                      }}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Collected Clue Inventory + Unlock / Courtroom CTA */}
              <div className="flex flex-wrap items-center justify-between md:justify-end gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {currentCase.evidenceItems.map((ev, idx) => {
                    const collected = Boolean(collectedIds[ev.id]);
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => handleSelect3DTarget(ev.id)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border cursor-pointer ${
                          collected
                            ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {collected ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Search className="w-3.5 h-3.5 text-blue-300" />
                        )}
                        단서 {idx + 1}
                      </button>
                    );
                  })}
                </div>

                {!isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFocusTargetId('escape-door');
                      setShowDoorLockModal(true);
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    법정 문 열기
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCourtroomModal(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    {existingSubmission ? 'AI 판결 확인' : 'AI 재판소 입장'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Interactive 3D Object / Device Modal */}
      {activeEvidence && (
        <InteractiveDeviceModal
          gameCase={currentCase}
          evidence={activeEvidence}
          alreadyCollected={Boolean(collectedIds[activeEvidence.id])}
          onCollect={handleCollectEvidence}
          onClose={() => setActiveEvidence(null)}
        />
      )}

      {/* Door Lock Keypad Modal */}
      {showDoorLockModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="법정 출입문 보안 잠금 해제"
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-600" />
                <h2 className="font-display text-base md:text-lg font-bold text-slate-900">
                  법정 출입문 보안 해제
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDoorLockModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">{currentCase.puzzleQuestion}</p>

              <form onSubmit={handleUnlockAttempt} className="space-y-4">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeError('');
                    setCodeInput(e.target.value.toUpperCase());
                  }}
                  placeholder={currentCase.puzzlePlaceholder}
                  className="w-full min-h-[52px] px-4 py-3 text-center font-mono tabular-nums text-2xl font-bold tracking-[0.25em] bg-slate-900 text-white placeholder:text-slate-500 placeholder:text-sm placeholder:tracking-normal rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />

                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleKeypadPress(digit)}
                      className="min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] font-mono tabular-nums text-lg font-bold text-slate-900 cursor-pointer"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setCodeError('');
                      setCodeInput('');
                    }}
                    className="min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    초기화
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeypadPress('0')}
                    className="min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] font-mono tabular-nums text-lg font-bold text-slate-900 cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCodeError('');
                      setCodeInput((prev) => prev.slice(0, -1));
                    }}
                    aria-label="지우기"
                    className="min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                </div>

                {codeError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl"
                  >
                    {codeError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  잠금 해제하고 AI 법정 열기
                </button>
              </form>

              {allowHints && (
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowHint((prev) => !prev)}
                    className="min-h-[36px] text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4 text-amber-600" />
                    {showHint ? '힌트 닫기' : '단서 힌트 보기'}
                  </button>
                  {showHint && (
                    <p className="mt-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3 leading-relaxed">
                      {currentCase.puzzleHint}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI Courtroom Deliberation & Verdict Modal */}
      {showCourtroomModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI 윤리 재판소 변론 및 판결"
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <LockOpen className="w-5 h-5 text-emerald-600" />
                <div>
                  <p className="text-[11px] font-mono text-emerald-700 font-semibold">
                    DOOR UNLOCKED · AI COURTROOM
                  </p>
                  <h2 className="font-display text-base md:text-lg font-bold text-slate-900">
                    {currentCase.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCourtroomModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {existingSubmission ? (
                /* Recorded AI Verdict */
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <p className="text-sm font-bold text-slate-900">
                      {existingSubmission.aiVerdictTitle}
                    </p>
                    <span className="font-mono tabular-nums text-2xl font-bold text-blue-700 shrink-0">
                      {existingSubmission.score}점
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    {existingSubmission.aiFeedback}
                  </p>

                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                    <span className="font-bold">기억할 디지털 윤리 원칙: </span>
                    {existingSubmission.aiTakeaway}
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-800">선택한 대응: </span>
                      {existingSubmission.selectedOptionLabel}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">나의 변론: </span>
                      {existingSubmission.reasoning}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoNextRoom}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {currentIndex < cases.length - 1 ? (
                      <>
                        다음 3D 방탈출({currentIndex + 2}번)로 이동
                        <ArrowRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        최종 탈출 인증서 확인하기
                        <Award className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              ) : (
                /* Deliberation Form */
                <form onSubmit={handleSubmitVerdict} className="space-y-4">
                  <div className="space-y-2.5">
                    <span className="block text-xs font-semibold text-slate-700">
                      1. 수집한 단서를 바탕으로 가장 윤리적인 대응을 선택하세요
                    </span>
                    {currentCase.options.map((opt, idx) => {
                      const active = selectedOption === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setJudgeError('');
                            setSelectedOption(idx);
                          }}
                          className={`w-full min-h-[52px] p-3.5 rounded-xl border text-left text-sm leading-relaxed transition-colors cursor-pointer flex items-start gap-3 ${
                            active
                              ? 'bg-blue-50 border-blue-600 text-slate-900 font-medium'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center text-xs font-mono shrink-0 ${
                              active
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'border-slate-300 text-slate-500'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label
                      htmlFor="courtroom-reasoning"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      2. 왜 그렇게 결정했나요? {requireReasoning ? '(필수 · 1~3문장)' : '(선택 사항)'}
                    </label>
                    <textarea
                      id="courtroom-reasoning"
                      rows={3}
                      maxLength={800}
                      value={reasoning}
                      onChange={(e) => {
                        setJudgeError('');
                        setReasoning(e.target.value);
                      }}
                      placeholder="3D 방에서 찾은 증거와 피해자·친구의 입장을 떠올리며 변론을 작성해 보세요."
                      className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white leading-relaxed"
                    />
                    <p className="text-[11px] text-slate-400 text-right font-mono tabular-nums mt-1">
                      {reasoning.length} / 800
                    </p>
                  </div>

                  {judgeError && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl"
                    >
                      {judgeError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={judging}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {judging ? (
                      <>
                        <Scale className="w-4 h-4 animate-spin" />
                        AI 재판관이 변론을 심사 중입니다...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        AI 재판관에게 판결 요청하기
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
