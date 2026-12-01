import { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Download,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_CASES } from '../data/cases';
import {
  addCustomCaseToServer,
  createGameServer,
  deleteGameServer,
  deleteSubmissionRecord,
  generateJoinCode,
  removeCustomCaseFromServer,
  sanitizeJoinCode,
  subscribeOwnedServers,
  subscribeServerCustomCases,
  subscribeServerParticipants,
  subscribeServerSubmissions,
  updateGameServer,
} from '../services/serverService';
import {
  CaseSubmission,
  CustomCaseDoc,
  GameServer,
  ServerParticipant,
  ServerStatus,
  TargetGrade,
} from '../types/game';

interface AdminConsoleProps {
  user: User | null;
  onSignIn: () => Promise<void>;
}

type AdminTab = 'students' | 'cases' | 'analytics';

const STATUS_LABELS: Record<ServerStatus, string> = {
  waiting: '대기중',
  open: '진행중 (입장 허용)',
  closed: '종료됨',
};

export function AdminConsole({ user, onSignIn }: AdminConsoleProps) {
  const [servers, setServers] = useState<GameServer[]>([]);
  const [loadingServers, setLoadingServers] = useState(true);
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('students');

  // Selected server live data
  const [participants, setParticipants] = useState<ServerParticipant[]>([]);
  const [submissions, setSubmissions] = useState<CaseSubmission[]>([]);
  const [customCases, setCustomCases] = useState<CustomCaseDoc[]>([]);
  const [inspectedStudent, setInspectedStudent] = useState<ServerParticipant | null>(null);

  // Create server drawer/modal
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCode, setNewCode] = useState(() => generateJoinCode());
  const [newGrade, setNewGrade] = useState<TargetGrade>('전체');
  const [newTimeLimit, setNewTimeLimit] = useState(40);
  const [newActiveCases, setNewActiveCases] = useState<string[]>(
    DEFAULT_CASES.map((c) => c.caseId)
  );
  const [newAllowHints, setNewAllowHints] = useState(true);
  const [newRequireReasoning, setNewRequireReasoning] = useState(true);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Custom case form
  const [showCustomCaseForm, setShowCustomCaseForm] = useState(false);
  const [ccCategory, setCcCategory] = useState('디지털 시민성');
  const [ccTitle, setCcTitle] = useState('');
  const [ccSituation, setCcSituation] = useState('');
  const [ccQuestion, setCcQuestion] = useState('');
  const [ccCode, setCcCode] = useState('');
  const [ccHint, setCcHint] = useState('');
  const [ccOpt1, setCcOpt1] = useState('');
  const [ccOpt2, setCcOpt2] = useState('');
  const [ccOpt3, setCcOpt3] = useState('');
  const [savingCase, setSavingCase] = useState(false);

  // Subscribe to owned servers
  useEffect(() => {
    if (!user) {
      setServers([]);
      setLoadingServers(false);
      return;
    }
    setLoadingServers(true);
    const unsub = subscribeOwnedServers(user.uid, user.email, (items) => {
      setServers(items);
      setLoadingServers(false);
      setSelectedServerId((prev) => {
        if (prev && items.some((s) => s.serverId === prev)) return prev;
        return items[0]?.serverId ?? null;
      });
    });
    return () => unsub();
  }, [user]);

  const selectedServer = useMemo(
    () => servers.find((s) => s.serverId === selectedServerId) ?? null,
    [servers, selectedServerId]
  );

  // Subscribe to selected server subcollections
  useEffect(() => {
    if (!selectedServer) {
      setParticipants([]);
      setSubmissions([]);
      setCustomCases([]);
      setInspectedStudent(null);
      return;
    }
    const unsubPart = subscribeServerParticipants(selectedServer.serverId, setParticipants);
    const unsubSub = subscribeServerSubmissions(selectedServer.serverId, setSubmissions);
    const unsubCases = subscribeServerCustomCases(selectedServer.serverId, setCustomCases);
    return () => {
      unsubPart();
      unsubSub();
      unsubCases();
    };
  }, [selectedServer?.serverId]);

  const handleCreateServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setActionError('');
    if (!newName.trim()) {
      setActionError('서버 이름(예: 2학년 3반 정보 수업)을 입력해 주세요.');
      return;
    }
    setCreating(true);
    try {
      const created = await createGameServer({
        name: newName,
        description: newDesc,
        joinCode: newCode,
        targetGrade: newGrade,
        timeLimitMinutes: newTimeLimit,
        activeCaseIds: newActiveCases,
        allowHints: newAllowHints,
        requireReasoning: newRequireReasoning,
        ownerId: user.uid,
        ownerName: user.displayName || user.email?.split('@')[0] || '관리자',
      });
      setSelectedServerId(created.serverId);
      setShowCreateForm(false);
      setNewName('');
      setNewDesc('');
      setNewCode(generateJoinCode());
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '서버 생성 중 오류가 발생했습니다.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (status: ServerStatus) => {
    if (!selectedServer) return;
    setActionError('');
    try {
      await updateGameServer(selectedServer, { status });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '서버 상태 변경 실패');
    }
  };

  const handleToggleBuiltInCase = async (caseId: string) => {
    if (!selectedServer) return;
    setActionError('');
    const exists = selectedServer.activeCaseIds.includes(caseId);
    const next = exists
      ? selectedServer.activeCaseIds.filter((id) => id !== caseId)
      : [...selectedServer.activeCaseIds, caseId];
    if (next.length === 0) {
      setActionError('서버에는 최소 1개 이상의 사건 법정이 포함되어야 합니다.');
      return;
    }
    try {
      await updateGameServer(selectedServer, { activeCaseIds: next });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '사건 구성 업데이트 실패');
    }
  };

  const handleToggleHints = async () => {
    if (!selectedServer) return;
    await updateGameServer(selectedServer, { allowHints: !selectedServer.allowHints });
  };

  const handleToggleReasoning = async () => {
    if (!selectedServer) return;
    await updateGameServer(selectedServer, { requireReasoning: !selectedServer.requireReasoning });
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDeleteServer = async (srv: GameServer) => {
    setActionError('');
    try {
      await deleteGameServer(srv);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '서버 삭제 중 오류가 발생했습니다.');
    }
  };

  const handleAddCustomCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedServer) return;
    setActionError('');
    if (!ccTitle.trim() || !ccSituation.trim() || !ccQuestion.trim() || !ccCode.trim()) {
      setActionError('사건명, 상황, 잠금 문제, 정답 코드를 모두 입력해 주세요.');
      return;
    }
    setSavingCase(true);
    try {
      await addCustomCaseToServer(selectedServer, {
        category: ccCategory,
        title: ccTitle,
        situation: ccSituation,
        puzzleQuestion: ccQuestion,
        puzzleCode: ccCode,
        puzzleHint: ccHint,
        options: [ccOpt1, ccOpt2, ccOpt3],
      });
      setShowCustomCaseForm(false);
      setCcTitle('');
      setCcSituation('');
      setCcQuestion('');
      setCcCode('');
      setCcHint('');
      setCcOpt1('');
      setCcOpt2('');
      setCcOpt3('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '커스텀 사건 저장 실패');
    } finally {
      setSavingCase(false);
    }
  };

  const handleExportCsv = () => {
    if (!selectedServer) return;
    const headers = ['닉네임', '학년', '진행법정', '총점', '상태', '사건명', '선택대응', '변론내용', 'AI판결요약', '사건점수'];
    const rows: string[][] = [];
    for (const p of participants) {
      const studentSubs = submissions.filter((s) => s.studentUid === p.studentUid);
      if (studentSubs.length === 0) {
        rows.push([
          p.nickname,
          p.grade,
          `${p.currentStage}/${selectedServer.activeCaseIds.length}`,
          String(p.totalScore),
          p.status === 'escaped' ? '탈출완료' : '진행중',
          '-',
          '-',
          '-',
          '-',
          '0',
        ]);
      } else {
        for (const sub of studentSubs) {
          rows.push([
            p.nickname,
            p.grade,
            `${p.currentStage}/${selectedServer.activeCaseIds.length}`,
            String(p.totalScore),
            p.status === 'escaped' ? '탈출완료' : '진행중',
            sub.caseTitle,
            sub.selectedOptionLabel,
            sub.reasoning,
            sub.aiVerdictTitle,
            String(sub.score),
          ]);
        }
      }
    }
    const escapeCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedServer.joinCode}_results.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Sign-in gate for Admin Console
  if (!user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">
              관리자 서버 관리 콘솔
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Google 계정으로 로그인하면 학급·동아리별 방탈출 서버를 직접 개설하고,
              참여 학생들의 실시간 진행 현황과 AI 재판소 변론 기록을 관리할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            Google 계정으로 관리자 로그인
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 md:px-8 pt-6 md:pt-8 pb-24 md:pb-16 space-y-6">
      {/* Top Bar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            서버 운영 콘솔 · {user.displayName || user.email}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            게임 서버 및 법정 관리
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setActionError('');
            setShowCreateForm(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          새 게임 서버 개설
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs md:text-sm text-red-700 font-medium flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create New Server Modal / Panel */}
      {showCreateForm && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-slate-900">새 방탈출 서버 만들기</h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleCreateServer} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  서버 이름
                </label>
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="예: 2학년 3반 디지털 윤리 방탈출"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  참여 코드 (4~12자 영문/숫자)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={12}
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(sanitizeJoinCode(e.target.value))}
                    className="flex-1 min-h-[44px] px-3 py-2 font-mono text-sm uppercase bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setNewCode(generateJoinCode())}
                    title="코드 자동 생성"
                    className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  대상 학년
                </label>
                <select
                  value={newGrade}
                  onChange={(e) => setNewGrade(e.target.value as TargetGrade)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="전체">중학교 전체 (1~3학년)</option>
                  <option value="중1">중학교 1학년</option>
                  <option value="중2">중학교 2학년</option>
                  <option value="중3">중학교 3학년</option>
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  제한 시간 (분)
                </label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={newTimeLimit}
                  onChange={(e) => setNewTimeLimit(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2 font-mono tabular-nums text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  서버 안내 메모 (선택)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="예: 모둠별 1인 1기기 참여"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                포함할 기본 사건 법정 선택
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {DEFAULT_CASES.map((c) => {
                  const checked = newActiveCases.includes(c.caseId);
                  return (
                    <button
                      key={c.caseId}
                      type="button"
                      onClick={() => {
                        setNewActiveCases((prev) =>
                          prev.includes(c.caseId)
                            ? prev.length > 1
                              ? prev.filter((id) => id !== c.caseId)
                              : prev
                            : [...prev, c.caseId]
                        );
                      }}
                      className={`min-h-[44px] p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                        checked
                          ? 'bg-blue-50 border-blue-600 text-slate-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      0{c.order}. {c.category}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAllowHints}
                  onChange={(e) => setNewAllowHints(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
                방탈출 힌트 허용
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRequireReasoning}
                  onChange={(e) => setNewRequireReasoning(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
                AI 재판소 서술형 변론 필수
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={creating}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {creating ? '서버 생성 중...' : '서버 개설 완료'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Workspace Split: Left Server List + Right Management Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Managed Servers */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">운영 중인 서버 목록</h2>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {servers.length}개
            </span>
          </div>

          {loadingServers ? (
            <div className="p-6 space-y-3">
              <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
              <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
            </div>
          ) : servers.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">아직 개설한 게임 서버가 없습니다.</p>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                첫 번째 서버 개설하기
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {servers.map((srv) => {
                const active = srv.serverId === selectedServerId;
                return (
                  <button
                    key={srv.serverId}
                    type="button"
                    onClick={() => setSelectedServerId(srv.serverId)}
                    className={`w-full p-4 text-left transition-colors cursor-pointer ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {srv.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 shrink-0">
                        {srv.joinCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {STATUS_LABELS[srv.status]} · {srv.targetGrade} · 사건 {srv.activeCaseIds.length}개
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Main Panel: Selected Server Controls */}
        <section className="lg:col-span-8 space-y-6">
          {!selectedServer ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              왼쪽 목록에서 관리할 서버를 선택하거나 새 서버를 개설하세요.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-7 space-y-6">
              {/* Server Header & Quick Controls */}
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                    <span>{selectedServer.targetGrade}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">제한 {selectedServer.timeLimitMinutes}분</span>
                    <span aria-hidden="true">·</span>
                    <span>{STATUS_LABELS[selectedServer.status]}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {selectedServer.name}
                  </h2>
                  {selectedServer.description && (
                    <p className="text-sm text-slate-600">{selectedServer.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(selectedServer.joinCode)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 text-white font-mono tabular-nums text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {selectedServer.joinCode}
                    {copiedCode ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4 text-slate-300" />
                    )}
                  </button>

                  {confirmDeleteId === selectedServer.serverId ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDeleteServer(selectedServer)}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        삭제 확인
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedServer.serverId)}
                      title="서버 삭제"
                      className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-red-50 hover:text-red-700 text-slate-600 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Server Live Status & Rule Toggles */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
                  {(['waiting', 'open', 'closed'] as ServerStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void handleStatusChange(st)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        selectedServer.status === st
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st === 'open' ? <Play className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      {st === 'waiting' ? '대기중' : st === 'open' ? '진행중' : '종료'}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedServer.allowHints}
                      onChange={() => void handleToggleHints()}
                      className="w-4 h-4 accent-blue-600"
                    />
                    힌트 허용
                  </label>
                  <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedServer.requireReasoning}
                      onChange={() => void handleToggleReasoning()}
                      className="w-4 h-4 accent-blue-600"
                    />
                    서술형 변론 필수
                  </label>
                </div>
              </div>

              {/* KPI Strip (Tabular Numerals, No Nested Cards) */}
              <div className="grid grid-cols-3 gap-4 pb-6 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500 mb-1">참여 학생</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                    {participants.length}명
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">탈출 완료</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700">
                    {participants.filter((p) => p.status === 'escaped').length}명
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">누적 AI 판결</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-blue-700">
                    {submissions.length}건
                  </p>
                </div>
              </div>

              {/* Management Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setActiveTab('students')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeTab === 'students' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    실시간 참여자 현황
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cases')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeTab === 'cases' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    사건 시나리오 관리
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('analytics')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeTab === 'analytics' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    윤리 판단 통계
                  </button>
                </div>

                {activeTab === 'students' && participants.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV 내보내기
                  </button>
                )}
              </div>

              {/* Tab 1: Live Students Table */}
              {activeTab === 'students' && (
                <div className="space-y-4">
                  {participants.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                      <Users className="w-7 h-7 text-slate-400 mx-auto" />
                      <p className="text-sm font-medium text-slate-700">
                        아직 입장한 학생이 없습니다.
                      </p>
                      <p className="text-xs text-slate-500">
                        학생들에게 참여 코드 <span className="font-mono font-bold">{selectedServer.joinCode}</span>를 안내해 주세요.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4 font-semibold">닉네임</th>
                            <th className="py-3 px-3 font-semibold">학년</th>
                            <th className="py-3 px-3 font-semibold text-right">진행 법정</th>
                            <th className="py-3 px-3 font-semibold text-right">총점</th>
                            <th className="py-3 px-4 font-semibold text-right">상태</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {participants.map((p) => {
                            const selected = inspectedStudent?.studentUid === p.studentUid;
                            return (
                              <tr
                                key={p.studentUid}
                                onClick={() => setInspectedStudent(selected ? null : p)}
                                className={`cursor-pointer transition-colors ${
                                  selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-3 px-4 font-semibold text-slate-900">
                                  {p.nickname}
                                </td>
                                <td className="py-3 px-3 text-slate-600">{p.grade}</td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {p.currentStage} / {selectedServer.activeCaseIds.length}
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-blue-700">
                                  {p.totalScore}
                                </td>
                                <td className="py-3 px-4 text-right text-xs font-semibold">
                                  <span
                                    className={
                                      p.status === 'escaped' ? 'text-emerald-700' : 'text-amber-700'
                                    }
                                  >
                                    {p.status === 'escaped' ? '탈출 완료' : '탐색 중'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Selected Student Detailed Submissions */}
                  {inspectedStudent && (
                    <div className="pt-5 border-t border-slate-200 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900">
                          {inspectedStudent.nickname} ({inspectedStudent.grade}) 변론 상세 기록
                        </h3>
                        <button
                          type="button"
                          onClick={() => setInspectedStudent(null)}
                          className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          닫기
                        </button>
                      </div>
                      {submissions.filter((s) => s.studentUid === inspectedStudent.studentUid).length === 0 ? (
                        <p className="text-xs text-slate-500">아직 제출된 판결 기록이 없습니다.</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {submissions
                            .filter((s) => s.studentUid === inspectedStudent.studentUid)
                            .map((sub) => (
                              <div key={sub.submissionId} className="py-3.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-semibold text-slate-900">
                                    {sub.caseTitle}
                                  </p>
                                  <div className="flex items-center gap-3">
                                    <span className="font-mono tabular-nums text-xs font-bold text-blue-700">
                                      {sub.score}점
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void deleteSubmissionRecord(selectedServer.serverId, sub.submissionId)
                                      }
                                      title="기록 초기화"
                                      className="text-xs text-slate-400 hover:text-red-600 cursor-pointer"
                                    >
                                      삭제
                                    </button>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-600">
                                  선택: {sub.selectedOptionLabel}
                                </p>
                                <p className="text-xs text-slate-800 bg-slate-50 p-2.5 rounded-lg">
                                  변론: {sub.reasoning}
                                </p>
                                <p className="text-xs text-emerald-800">
                                  AI 재판관: {sub.aiFeedback}
                                </p>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Case Configuration & Custom Case Authoring */}
              {activeTab === 'cases' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                      기본 디지털 윤리 법정 활성화
                    </h3>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {DEFAULT_CASES.map((c) => {
                        const enabled = selectedServer.activeCaseIds.includes(c.caseId);
                        return (
                          <div
                            key={c.caseId}
                            className="p-3.5 flex items-center justify-between gap-3 bg-white"
                          >
                            <div className="min-w-0">
                              <p className="text-xs text-slate-500">
                                0{c.order} · {c.category} · 코드 {c.puzzleCode}
                              </p>
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {c.title}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleToggleBuiltInCase(c.caseId)}
                              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                                enabled
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {enabled ? '사용 중' : '비활성'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Cases List + Creator */}
                  <div className="pt-4 border-t border-slate-100 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        관리자 추가 커스텀 사건 ({customCases.length}/10)
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowCustomCaseForm((prev) => !prev)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        커스텀 사건 추가
                      </button>
                    </div>

                    {showCustomCaseForm && (
                      <form
                        onSubmit={handleAddCustomCase}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            maxLength={40}
                            value={ccCategory}
                            onChange={(e) => setCcCategory(e.target.value)}
                            placeholder="분야 (예: 개인정보 보호)"
                            className="min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                          />
                          <input
                            type="text"
                            maxLength={100}
                            required
                            value={ccTitle}
                            onChange={(e) => setCcTitle(e.target.value)}
                            placeholder="사건 제목"
                            className="min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                          />
                        </div>
                        <textarea
                          rows={3}
                          maxLength={1000}
                          required
                          value={ccSituation}
                          onChange={(e) => setCcSituation(e.target.value)}
                          placeholder="학생들에게 제시할 디지털 윤리 딜레마 상황을 입력하세요."
                          className="w-full p-3 text-sm bg-white border border-slate-200 rounded-xl"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            maxLength={400}
                            required
                            value={ccQuestion}
                            onChange={(e) => setCcQuestion(e.target.value)}
                            placeholder="방탈출 잠금 퀴즈 질문"
                            className="sm:col-span-2 min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                          />
                          <input
                            type="text"
                            maxLength={20}
                            required
                            value={ccCode}
                            onChange={(e) => setCcCode(e.target.value)}
                            placeholder="정답 코드 (예: 204)"
                            className="min-h-[42px] px-3 py-2 font-mono text-sm bg-white border border-slate-200 rounded-xl"
                          />
                        </div>
                        <input
                          type="text"
                          maxLength={300}
                          value={ccHint}
                          onChange={(e) => setCcHint(e.target.value)}
                          placeholder="힌트 문구 (선택)"
                          className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                        />
                        <div className="space-y-2">
                          <input
                            type="text"
                            maxLength={200}
                            required
                            value={ccOpt1}
                            onChange={(e) => setCcOpt1(e.target.value)}
                            placeholder="선택지 1 (필수)"
                            className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                          />
                          <input
                            type="text"
                            maxLength={200}
                            required
                            value={ccOpt2}
                            onChange={(e) => setCcOpt2(e.target.value)}
                            placeholder="선택지 2 (필수)"
                            className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                          />
                          <input
                            type="text"
                            maxLength={200}
                            value={ccOpt3}
                            onChange={(e) => setCcOpt3(e.target.value)}
                            placeholder="선택지 3 (선택)"
                            className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowCustomCaseForm(false)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium cursor-pointer"
                          >
                            취소
                          </button>
                          <button
                            type="submit"
                            disabled={savingCase}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            {savingCase ? '저장 중...' : '서버에 사건 추가'}
                          </button>
                        </div>
                      </form>
                    )}

                    {customCases.length > 0 && (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                        {customCases.map((cc) => (
                          <div key={cc.caseId} className="p-3.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs text-slate-500">
                                {cc.category} · 정답 코드 {cc.puzzleCode}
                              </p>
                              <p className="text-sm font-semibold text-slate-900 truncate">{cc.title}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void removeCustomCaseFromServer(selectedServer, cc.caseId)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              삭제
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Analytics */}
              {activeTab === 'analytics' && (
                <div className="space-y-4">
                  {submissions.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      학생들이 AI 재판소 판결을 제출하면 사건별 윤리 판단 분포와 평균 점수가 표시됩니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {DEFAULT_CASES.filter((c) => selectedServer.activeCaseIds.includes(c.caseId)).map(
                        (c) => {
                          const caseSubs = submissions.filter((s) => s.caseId === c.caseId);
                          const avg =
                            caseSubs.length > 0
                              ? Math.round(
                                  caseSubs.reduce((acc, s) => acc + s.score, 0) / caseSubs.length
                                )
                              : 0;
                          return (
                            <div key={c.caseId} className="py-4 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-bold text-slate-900">
                                  0{c.order}. {c.title}
                                </p>
                                <span className="font-mono tabular-nums text-xs font-semibold text-slate-600">
                                  제출 {caseSubs.length}건 · 평균 {avg}점
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                {c.options.map((opt, oIdx) => {
                                  const count = caseSubs.filter(
                                    (s) => s.selectedOptionIndex === oIdx
                                  ).length;
                                  const pct =
                                    caseSubs.length > 0
                                      ? Math.round((count / caseSubs.length) * 100)
                                      : 0;
                                  return (
                                    <div key={oIdx} className="text-xs space-y-1">
                                      <div className="flex items-center justify-between gap-2 text-slate-600">
                                        <span className="truncate">
                                          선택 {oIdx + 1}: {opt}
                                        </span>
                                        <span className="font-mono tabular-nums shrink-0 font-semibold text-slate-800">
                                          {count}명 ({pct}%)
                                        </span>
                                      </div>
                                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          className="h-full bg-blue-600 rounded-full transition-all"
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
