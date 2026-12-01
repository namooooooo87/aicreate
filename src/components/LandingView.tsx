import { useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, KeyRound, LockOpen, Scale, ShieldCheck } from 'lucide-react';
import { DEFAULT_CASES } from '../data/cases';
import { GradeLevel } from '../types/game';
import { sanitizeJoinCode } from '../services/serverService';

interface LandingViewProps {
  user: User | null;
  onSignIn: () => Promise<void>;
  onStartPractice: (nickname: string, grade: GradeLevel) => void;
  onJoinServer: (joinCode: string, nickname: string, grade: GradeLevel) => Promise<void>;
  onOpenAdmin: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_ai_courtroom_1795510378476.jpg';

export function LandingView({
  user,
  onSignIn,
  onStartPractice,
  onJoinServer,
  onOpenAdmin,
}: LandingViewProps) {
  const [joinCode, setJoinCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [grade, setGrade] = useState<GradeLevel>('중2');
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedCaseImgs, setFailedCaseImgs] = useState<Record<string, boolean>>({});

  const effectiveNickname = nickname.trim() || user?.displayName?.split(' ')[0] || '예비배심원';

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const code = sanitizeJoinCode(joinCode);
    if (code.length < 4) {
      setErrorMsg('선생님께 안내받은 4~12자리 서버 참여 코드를 입력해 주세요.');
      return;
    }
    setJoining(true);
    try {
      await onJoinServer(code, effectiveNickname, grade);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '서버 입장에 실패했습니다.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-8 pt-6 md:pt-12 pb-24 md:pb-16 space-y-12 md:space-y-16">
      {/* Hero 2-Column Balanced Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-2xl p-6 md:p-8">
          <div>
            <p className="text-xs font-medium text-blue-700 mb-3">
              중학교 1~3학년 디지털 윤리 · 3D 온라인 방탈출 재판소
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-slate-900 tracking-tight leading-tight mb-4">
              3D 사건 현장을 탐험하고
              <br />
              AI 윤리 재판소를 탈출하라
            </h1>
            <p className="text-sm md:text-base text-slate-600 leading-relaxed mb-6">
              민수의 방과 스마트폰, 포렌식 감정실, 방과 후 교실 등 3D 공간을 직접 둘러보며 단서를 수집하세요.
              잠긴 법정 문을 열고 AI 재판관 앞에서 나만의 윤리적 판결을 변론할 수 있습니다.
            </p>
          </div>

          <form onSubmit={handleJoinSubmit} className="space-y-4 pt-5 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="student-nickname" className="block text-xs font-medium text-slate-700 mb-1.5">
                  참가자 닉네임
                </label>
                <input
                  id="student-nickname"
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={user?.displayName?.split(' ')[0] || '예: 푸른고래'}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">학년 선택</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl min-h-[44px]">
                  {(['중1', '중2', '중3'] as GradeLevel[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrade(g)}
                      className={`text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        grade === g
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="server-join-code" className="block text-xs font-medium text-slate-700 mb-1.5">
                학급 서버 참여 코드 (선생님이 개설한 서버 입장)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="server-join-code"
                  type="text"
                  maxLength={12}
                  value={joinCode}
                  onChange={(e) => setJoinCode(sanitizeJoinCode(e.target.value))}
                  placeholder="예: ETHICS24"
                  className="flex-1 min-h-[44px] px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={joining}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  {joining ? '입장 중...' : user ? '서버 코드로 입장' : 'Google 로그인 후 입장'}
                </button>
              </div>
              {!user && (
                <p className="text-xs text-slate-500 mt-1.5">
                  학급 서버 참여 시 Google 계정 인증이 필요하며, 아래 자유 연습 모드는 로그인 없이 바로 체험할 수 있습니다.
                </p>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
              >
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onStartPractice(effectiveNickname, grade)}
                className="min-h-[44px] flex-1 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LockOpen className="w-4 h-4" />
                자유 연습 서버 바로 시작 (5개 법정)
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={user ? onOpenAdmin : () => void onSignIn()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                관리자 서버 관리
              </button>
            </div>
          </form>
        </div>

        {/* Hero Visual Container */}
        <div className="lg:col-span-6 bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 relative min-h-[260px] lg:min-h-full">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE}
              alt="청소년 AI 윤리 재판소 및 디지털 방탈출 법정 일러스트"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-slate-900 via-blue-950 to-slate-800 flex flex-col items-center justify-center p-8 text-white">
              <Scale className="w-12 h-12 text-amber-400 mb-3" />
              <p className="font-display text-lg font-bold">AI 윤리 재판소</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent flex flex-col justify-end p-6 md:p-8">
            <p className="text-xs font-medium text-amber-300 mb-1.5">
              방탈출 단서 추리 · AI 재판관 실시간 판결 · 교사 서버 통제
            </p>
            <p className="text-white text-base md:text-lg font-semibold leading-snug max-w-md">
              단순 OX 퀴즈가 아닌 실제 학교·SNS 속 윤리 딜레마를 탐구하고 내 생각을 변론하세요.
            </p>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-y border-slate-200 py-8">
        <div>
          <p className="text-xs font-mono text-blue-700 mb-1.5">01. EVIDENCE HUNT</p>
          <h2 className="text-base font-bold text-slate-900 mb-1.5">디지털 증거 조사 및 잠금 해제</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            시청 기록, 메타데이터, 단톡방 대화 로그 등 실제와 같은 증거를 살펴보고 3자리 보안 코드를 찾아 법정 문을 엽니다.
          </p>
        </div>
        <div>
          <p className="text-xs font-mono text-blue-700 mb-1.5">02. AI COURTROOM</p>
          <h2 className="text-base font-bold text-slate-900 mb-1.5">선택과 변론, AI 재판관 판결</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            정답이 하나로 고정되지 않은 윤리 상황에서 행동을 선택하고 이유를 작성하면 AI 재판관이 맞춤 피드백과 점수를 제공합니다.
          </p>
        </div>
        <div>
          <p className="text-xs font-mono text-blue-700 mb-1.5">03. SERVER CONTROL</p>
          <h2 className="text-base font-bold text-slate-900 mb-1.5">관리자 서버 개설 및 실시간 관리</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            선생님과 관리자가 학급별 서버를 직접 만들고, 사건 챕터를 조합하거나 커스텀 문제를 추가해 참여 현황을 실시간 관리합니다.
          </p>
        </div>
      </section>

      {/* 5 Curriculum Chambers Preview */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">중학교 1~3학년 핵심 성취기준 연계</p>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              5개의 디지털 윤리 방탈출 법정
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onStartPractice(effectiveNickname, grade)}
            className="self-start sm:self-auto text-sm font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            전체 법정 체험 시작하기
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {DEFAULT_CASES.map((item) => (
            <article
              key={item.caseId}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {!failedCaseImgs[item.caseId] ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedCaseImgs((prev) => ({ ...prev, [item.caseId]: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-800 to-blue-900 flex items-center justify-center text-white p-4">
                    <ShieldCheck className="w-8 h-8 text-blue-300" />
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <p className="text-xs text-slate-500 mb-1.5">
                  0{item.order} · {item.category}
                </p>
                <h3 className="text-base font-bold text-slate-900 leading-snug mb-2">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {item.situation}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
