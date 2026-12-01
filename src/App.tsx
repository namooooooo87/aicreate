import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { DEFAULT_CASES } from './data/cases';
import { joinServerWithCode } from './services/serverService';
import {
  CaseSubmission,
  GameCase,
  GameServer,
  GradeLevel,
  ServerParticipant,
} from './types/game';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppView, TopNav } from './components/TopNav';
import { LandingView } from './components/LandingView';
import { EscapeCourtroom } from './components/EscapeCourtroom';
import { AdminConsole } from './components/AdminConsole';

function AppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [authError, setAuthError] = useState('');

  // Active Gameplay Session State
  const [sessionNickname, setSessionNickname] = useState('예비배심원');
  const [sessionGrade, setSessionGrade] = useState<GradeLevel>('중2');
  const [activeServer, setActiveServer] = useState<GameServer | null>(null);
  const [activeCases, setActiveCases] = useState<GameCase[]>(DEFAULT_CASES);
  const [activeParticipant, setActiveParticipant] = useState<ServerParticipant | null>(null);
  const [initialSubmissions, setInitialSubmissions] = useState<CaseSubmission[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const handleSignIn = async (): Promise<User | null> => {
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google 로그인에 실패했습니다.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    if (activeServer) {
      setActiveServer(null);
      setActiveParticipant(null);
      setInitialSubmissions([]);
      setCurrentView('landing');
    }
  };

  const handleStartPractice = (nickname: string, grade: GradeLevel) => {
    setSessionNickname(nickname);
    setSessionGrade(grade);
    setActiveServer(null);
    setActiveCases(DEFAULT_CASES);
    setActiveParticipant(null);
    setInitialSubmissions([]);
    setCurrentView('play');
  };

  const handleJoinServer = async (joinCode: string, nickname: string, grade: GradeLevel) => {
    let currentUser = user;
    if (!currentUser) {
      currentUser = await handleSignIn();
      if (!currentUser) {
        throw new Error('서버 입장을 위해 Google 계정 로그인을 완료해 주세요.');
      }
    }

    const joined = await joinServerWithCode(joinCode, currentUser.uid, nickname, grade);
    setSessionNickname(joined.participant.nickname);
    setSessionGrade(joined.participant.grade);
    setActiveServer(joined.server);
    setActiveCases(joined.cases);
    setActiveParticipant(joined.participant);
    setInitialSubmissions(joined.existingSubmissions);
    setCurrentView('play');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        currentView={currentView}
        onNavigate={setCurrentView}
        user={user}
        authLoading={authLoading}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      {authError && (
        <div className="max-w-7xl mx-auto w-full px-4 md:px-8 pt-4">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {authError}
          </div>
        </div>
      )}

      <div className="flex-1">
        {currentView === 'landing' && (
          <LandingView
            user={user}
            onSignIn={async () => {
              const signedUser = await handleSignIn();
              if (signedUser) setCurrentView('admin');
            }}
            onStartPractice={handleStartPractice}
            onJoinServer={handleJoinServer}
            onOpenAdmin={() => setCurrentView('admin')}
          />
        )}

        {currentView === 'play' && (
          <EscapeCourtroom
            key={`${activeServer?.serverId ?? 'practice'}_${activeParticipant?.studentUid ?? 'local'}`}
            cases={activeCases}
            nickname={sessionNickname}
            grade={sessionGrade}
            server={activeServer}
            participant={activeParticipant}
            initialSubmissions={initialSubmissions}
            onParticipantUpdated={setActiveParticipant}
            onExitToLanding={() => setCurrentView('landing')}
          />
        )}

        {currentView === 'admin' && (
          <AdminConsole
            user={user}
            onSignIn={async () => {
              await handleSignIn();
            }}
          />
        )}
      </div>

      <footer className="hidden md:block border-t border-slate-200 bg-white py-6">
        <div className="max-w-7xl mx-auto px-8 flex items-center justify-between text-xs text-slate-500">
          <span>AI 윤리 재판소: 시그널 이스케이프</span>
          <span>중학교 1~3학년 디지털 윤리 · 디지털 리터러시 교육 플랫폼</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
