import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  History,
  MessageSquareWarning,
  Search,
  ShieldAlert,
  Smartphone,
  Sliders,
  X,
} from 'lucide-react';
import { EvidenceItem, GameCase } from '../types/game';

interface InteractiveDeviceModalProps {
  gameCase: GameCase;
  evidence: EvidenceItem;
  alreadyCollected: boolean;
  onCollect: (evidenceId: string) => void;
  onClose: () => void;
}

export function InteractiveDeviceModal({
  gameCase,
  evidence,
  alreadyCollected,
  onCollect,
  onClose,
}: InteractiveDeviceModalProps) {
  const [phoneTab, setPhoneTab] = useState<'feed' | 'log' | 'settings'>('feed');
  const [forensicTab, setForensicTab] = useState<'compare' | 'exif'>('compare');

  const isMinsuPhone = gameCase.caseId === 'case-1' && evidence.id === 'ev-1-1';
  const isAlgorithmMonitor = gameCase.caseId === 'case-1' && evidence.id === 'ev-1-2';
  const isForensicTablet = gameCase.caseId === 'case-2' && evidence.id === 'ev-2-1';
  const isGroupChatPhone =
    (gameCase.caseId === 'case-2' && evidence.id === 'ev-2-2') ||
    (gameCase.caseId === 'case-3' && evidence.id === 'ev-3-1');
  const isViralPhone = gameCase.caseId === 'case-5' && evidence.id === 'ev-5-1';

  const handleCollectAndClose = () => {
    onCollect(evidence.id);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={evidence.label}
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div className="min-w-0">
            <p className="text-xs text-blue-700 font-medium truncate">{evidence.source}</p>
            <h2 className="font-display text-base md:text-lg font-bold text-slate-900 truncate">
              {evidence.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Device Screen Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {isMinsuPhone ? (
            /* Interactive Simulated Smartphone of Minsu */
            <div className="mx-auto max-w-[340px] bg-slate-950 rounded-[28px] p-3 border-4 border-slate-800 text-white space-y-3">
              <div className="flex items-center justify-between px-2 text-[11px] text-slate-400 font-mono">
                <span>23:42</span>
                <span>민수의 스마트폰</span>
                <span>LTE</span>
              </div>

              {/* Phone Inner Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-xl text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPhoneTab('feed')}
                  className={`py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                    phoneTab === 'feed' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  추천 피드
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneTab('log')}
                  className={`py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                    phoneTab === 'log' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  시청 기록
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneTab('settings')}
                  className={`py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                    phoneTab === 'settings' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  알고리즘
                </button>
              </div>

              {phoneTab === 'feed' && (
                <div className="space-y-2.5 bg-slate-900 rounded-2xl p-3.5">
                  <div className="p-3 rounded-xl bg-red-950/60 border border-red-700/60 space-y-1">
                    <p className="text-[11px] font-mono text-red-300">추천 영상 #1 · 조회수 42만</p>
                    <p className="text-sm font-bold text-white">[충격 단독] OO중 폭로 2탄 (무조건 보세요)</p>
                    <p className="text-xs text-slate-300">공감 댓글 1,240개 · 반론 없음</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 space-y-1">
                    <p className="text-[11px] font-mono text-amber-300">추천 영상 #2 · 자동재생</p>
                    <p className="text-sm font-bold text-white">당사자 해명? 거짓말이라는 증거 모음</p>
                    <p className="text-xs text-slate-400">같은 시각 영상만 18개 연속 추천됨</p>
                  </div>
                </div>
              )}

              {phoneTab === 'log' && (
                <div className="space-y-2 bg-slate-900 rounded-2xl p-3.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">유사 주제 체류 시간</span>
                    <span className="font-mono font-bold text-white">42분</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">자극적 썸네일 클릭</span>
                    <span className="font-mono font-bold text-white">9회</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">반대 관점 영상 노출</span>
                    <span className="font-mono font-bold text-red-400">0회</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-amber-300 font-semibold">시청 시간 가중치</span>
                    <span className="font-mono font-bold text-amber-300">7배 (첫 단서: 7)</span>
                  </div>
                </div>
              )}

              {phoneTab === 'settings' && (
                <div className="space-y-2.5 bg-slate-900 rounded-2xl p-3.5 text-xs">
                  <p className="text-slate-300 leading-relaxed">
                    현재 맞춤 추천이 <span className="text-red-300 font-semibold">강력 편향 상태</span>입니다.
                  </p>
                  <div className="p-2.5 rounded-xl bg-slate-800 flex items-center justify-between">
                    <span>[1] 검색 · 시청 기록 초기화</span>
                    <span className="font-mono text-blue-300 font-bold">버튼 #1</span>
                  </div>
                </div>
              )}
            </div>
          ) : isAlgorithmMonitor ? (
            /* Case 1 Monitor */
            <div className="bg-slate-950 text-slate-100 rounded-2xl p-4 space-y-3 border border-slate-800">
              <div className="flex items-center justify-between text-xs text-blue-300 font-mono">
                <span>RECOMMENDATION ENGINE LOG</span>
                <span>STAGE CODE: 3</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  1단계 · 분노·충격 키워드 우선 노출 (활성)
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  2단계 · 동일 의견 사용자 클러스터링 (활성)
                </div>
                <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-700 text-amber-200 font-semibold">
                  3단계 · 다양성 필터 비활성화 → 코드 번호: 3
                </div>
              </div>
            </div>
          ) : isForensicTablet ? (
            /* Case 2 Forensic Tablet */
            <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
              <div className="flex gap-1 p-1 bg-slate-800 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setForensicTab('compare')}
                  className={`flex-1 py-2 rounded-lg cursor-pointer ${
                    forensicTab === 'compare' ? 'bg-amber-600 text-white' : 'text-slate-400'
                  }`}
                >
                  이미지 비교 분석
                </button>
                <button
                  type="button"
                  onClick={() => setForensicTab('exif')}
                  className={`flex-1 py-2 rounded-lg cursor-pointer ${
                    forensicTab === 'exif' ? 'bg-amber-600 text-white' : 'text-slate-400'
                  }`}
                >
                  EXIF 메타데이터
                </button>
              </div>
              {forensicTab === 'compare' ? (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-800 space-y-1">
                    <p className="text-emerald-300 font-semibold">원본 사진 (14:20)</p>
                    <p className="text-slate-300">수련회 단체 사진 · 정상 조명 및 윤곽선 일치</p>
                  </div>
                  <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 space-y-1">
                    <p className="text-red-300 font-semibold">합성 이미지 (21:05)</p>
                    <p className="text-slate-200">턱선·눈 주변 픽셀 불일치율: 48% (앞자리 4)</p>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-800 text-xs font-mono space-y-1.5">
                  <p>AI_SYNTHESIS_DETECTED: TRUE</p>
                  <p>CONSENT_RECORD: 0 (본인 동의 없음)</p>
                  <p className="text-amber-300">PIXEL_MISMATCH: 48% → 첫 단서 [4]</p>
                </div>
              )}
            </div>
          ) : isGroupChatPhone ? (
            /* Group chat screen for Case 2 & Case 3 */
            <div className="mx-auto max-w-[340px] bg-slate-100 rounded-2xl p-3.5 border border-slate-300 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-600 font-semibold pb-2 border-b border-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquareWarning className="w-4 h-4 text-red-600" />
                  학급 단체 채팅방 (24명)
                </span>
                <span className="font-mono text-[11px]">22:14</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                <p className="font-semibold text-slate-800 mb-0.5">익명 학생 A</p>
                <p className="text-slate-700">{evidence.content}</p>
              </div>
              <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-amber-900">
                <p className="font-semibold">모니터링 알림</p>
                <p>침묵과 웃음 이모티콘은 피해 학생에게 큰 고립감을 줍니다.</p>
              </div>
            </div>
          ) : isViralPhone ? (
            /* Case 5 Viral Fake News Phone */
            <div className="mx-auto max-w-[340px] bg-slate-950 text-white rounded-2xl p-4 border border-slate-800 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-red-400 font-semibold">
                <ShieldAlert className="w-4 h-4" />
                SNS 긴급 속보 카드뉴스
              </div>
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-700 space-y-1.5">
                <p className="text-sm font-bold">[긴급] 내일부터 급식 전면 중단 및 벌점 10점!</p>
                <p className="font-mono text-amber-300">URL: edu-news-korea-info.xyz</p>
                <p className="text-slate-300">계정 개설: 어제 · 팔로워 19명 · 의심 지수 9점</p>
              </div>
            </div>
          ) : (
            /* Physical Clue / Notebook / Poster / Monitor */
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <FileText className="w-4 h-4" />
                현장 단서 기록
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{evidence.content}</p>
            </div>
          )}

          {/* Core Evidence Text + Clue Note */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-blue-600" />
              정밀 분석 내용
            </p>
            <p className="text-sm text-slate-800 leading-relaxed">{evidence.content}</p>
            <p className="text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-2.5 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
              <span>{evidence.clueNote}</span>
            </p>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-4 border-t border-slate-200 bg-white flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium cursor-pointer"
          >
            방으로 돌아가기
          </button>
          <button
            type="button"
            onClick={handleCollectAndClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {alreadyCollected ? '단서 확인 완료' : '단서 수집하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
