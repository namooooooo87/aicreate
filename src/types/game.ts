export type GradeLevel = '중1' | '중2' | '중3';
export type TargetGrade = GradeLevel | '전체';
export type ServerStatus = 'waiting' | 'open' | 'closed';

export interface EvidenceItem {
  id: string;
  label: string;
  source: string;
  content: string;
  clueNote: string;
}

export interface GameCase {
  caseId: string;
  order: number;
  category: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  situation: string;
  evidenceItems: EvidenceItem[];
  puzzleQuestion: string;
  puzzleCode: string;
  puzzlePlaceholder: string;
  puzzleHint: string;
  options: string[];
  isCustom?: boolean;
}

export interface GameServer {
  serverId: string;
  joinCode: string;
  name: string;
  description: string;
  targetGrade: TargetGrade;
  status: ServerStatus;
  timeLimitMinutes: number;
  activeCaseIds: string[];
  customCaseIds: string[];
  allowHints: boolean;
  requireReasoning: boolean;
  ownerId: string;
  ownerName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomCaseDoc {
  caseId: string;
  serverId: string;
  serverOwnerId: string;
  order: number;
  category: string;
  title: string;
  situation: string;
  puzzleQuestion: string;
  puzzleCode: string;
  puzzleHint: string;
  options: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServerParticipant {
  studentUid: string;
  serverId: string;
  serverOwnerId: string;
  nickname: string;
  grade: GradeLevel;
  currentStage: number;
  completedCaseIds: string[];
  totalScore: number;
  status: 'active' | 'escaped';
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface CaseSubmission {
  submissionId: string;
  serverId: string;
  serverOwnerId: string;
  studentUid: string;
  nickname: string;
  grade: GradeLevel;
  caseId: string;
  caseTitle: string;
  puzzleSolved: boolean;
  selectedOptionIndex: number;
  selectedOptionLabel: string;
  reasoning: string;
  aiVerdictTitle: string;
  aiFeedback: string;
  aiTakeaway: string;
  score: number;
  createdAt?: unknown;
}

export interface JudgeVerdict {
  verdictTitle: string;
  feedback: string;
  takeaway: string;
  score: number;
}
