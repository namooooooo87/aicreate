import { User } from 'firebase/auth';
import { Home, Scale, ServerCog } from 'lucide-react';

export type AppView = 'landing' | 'play' | 'admin';

interface TopNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function TopNav({
  currentView,
  onNavigate,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}: TopNavProps) {
  return (
    <>
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-base md:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-700 transition-colors"
          >
            AI 윤리 재판소
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentView === 'landing'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              홈
            </button>
            <button
              type="button"
              onClick={() => onNavigate('play')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentView === 'play'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              방탈출 법정
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentView === 'admin'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              관리자 서버 콘솔
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {authLoading ? (
              <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">확인 중...</span>
            ) : user ? (
              <button
                type="button"
                onClick={onSignOut}
                title="로그아웃"
                className="px-3.5 py-2 text-xs md:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[180px] truncate"
              >
                {user.displayName || user.email?.split('@')[0]} · 로그아웃
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs md:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Google 로그인
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 items-center"
      >
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            currentView === 'landing' ? 'text-blue-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px] leading-none">홈</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('play')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            currentView === 'play' ? 'text-blue-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Scale className="w-5 h-5" />
          <span className="text-[11px] leading-none">방탈출 법정</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            currentView === 'admin' ? 'text-blue-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <ServerCog className="w-5 h-5" />
          <span className="text-[11px] leading-none">관리자 콘솔</span>
        </button>
      </nav>
    </>
  );
}
