import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CaseSubmission,
  CustomCaseDoc,
  GameCase,
  GameServer,
  GradeLevel,
  JudgeVerdict,
  ServerParticipant,
  ServerStatus,
  TargetGrade,
} from '../types/game';
import { DEFAULT_CASES } from '../data/cases';

export const SUPER_ADMIN_EMAIL = 'mandy03122@gmail.com';

export function isSuperAdminEmail(email?: string | null): boolean {
  return email?.toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function sanitizeJoinCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

export interface CreateServerInput {
  name: string;
  description: string;
  joinCode: string;
  targetGrade: TargetGrade;
  timeLimitMinutes: number;
  activeCaseIds: string[];
  allowHints: boolean;
  requireReasoning: boolean;
  ownerId: string;
  ownerName: string;
}

export async function createGameServer(input: CreateServerInput): Promise<GameServer> {
  const cleanCode = sanitizeJoinCode(input.joinCode);
  if (cleanCode.length < 4) {
    throw new Error('참여 코드는 영문 대문자·숫자 4~12자로 입력해 주세요.');
  }
  const serverId = sanitizeId(`srv_${cleanCode}_${Date.now().toString(36)}`);
  const serverRef = doc(db, 'servers', serverId);
  const codeRef = doc(db, 'serverCodes', cleanCode);

  // Check if join code already exists
  try {
    const existingCode = await getDoc(codeRef);
    if (existingCode.exists()) {
      throw new Error(`참여 코드 "${cleanCode}"는 이미 사용 중입니다. 다른 코드를 입력해 주세요.`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('이미 사용 중')) {
      throw err;
    }
    // If permission error happens, surface structured error
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.GET, `serverCodes/${cleanCode}`);
    }
  }

  const cleanName = input.name.trim().slice(0, 80) || '새 AI 윤리 재판소 서버';
  const cleanDesc = input.description.trim().slice(0, 300);
  const cleanOwnerName = input.ownerName.trim().slice(0, 60) || '관리자';
  const activeIds = input.activeCaseIds.length > 0 ? input.activeCaseIds.slice(0, 15) : ['case-1'];
  const boundedTime = Math.max(5, Math.min(120, Math.round(input.timeLimitMinutes || 45)));

  const serverPayload: GameServer = {
    serverId,
    joinCode: cleanCode,
    name: cleanName,
    description: cleanDesc,
    targetGrade: input.targetGrade,
    status: 'open',
    timeLimitMinutes: boundedTime,
    activeCaseIds: activeIds,
    customCaseIds: [],
    allowHints: Boolean(input.allowHints),
    requireReasoning: Boolean(input.requireReasoning),
    ownerId: input.ownerId,
    ownerName: cleanOwnerName,
  };

  const batch = writeBatch(db);
  batch.set(serverRef, {
    ...serverPayload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(codeRef, {
    code: cleanCode,
    serverId,
    ownerId: input.ownerId,
    serverName: cleanName,
    status: 'open',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return serverPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `servers/${serverId}`);
  }
}

export async function updateGameServer(
  server: GameServer,
  updates: Partial<
    Pick<
      GameServer,
      | 'name'
      | 'description'
      | 'targetGrade'
      | 'status'
      | 'timeLimitMinutes'
      | 'activeCaseIds'
      | 'customCaseIds'
      | 'allowHints'
      | 'requireReasoning'
    >
  >
): Promise<void> {
  const serverRef = doc(db, 'servers', server.serverId);
  const codeRef = doc(db, 'serverCodes', server.joinCode);

  const nextName = (updates.name ?? server.name).trim().slice(0, 80) || server.name;
  const nextDesc = (updates.description ?? server.description).trim().slice(0, 300);
  const nextStatus: ServerStatus = updates.status ?? server.status;
  const nextTime = Math.max(5, Math.min(120, Math.round(updates.timeLimitMinutes ?? server.timeLimitMinutes)));
  const nextActiveCases = (updates.activeCaseIds ?? server.activeCaseIds).slice(0, 15);
  const nextCustomCases = (updates.customCaseIds ?? server.customCaseIds).slice(0, 10);

  if (nextActiveCases.length === 0) {
    throw new Error('최소 1개 이상의 재판 사건을 활성화해야 합니다.');
  }

  const batch = writeBatch(db);
  batch.update(serverRef, {
    name: nextName,
    description: nextDesc,
    targetGrade: updates.targetGrade ?? server.targetGrade,
    status: nextStatus,
    timeLimitMinutes: nextTime,
    activeCaseIds: nextActiveCases,
    customCaseIds: nextCustomCases,
    allowHints: updates.allowHints ?? server.allowHints,
    requireReasoning: updates.requireReasoning ?? server.requireReasoning,
    updatedAt: serverTimestamp(),
  });

  batch.update(codeRef, {
    serverName: nextName,
    status: nextStatus,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `servers/${server.serverId}`);
  }
}

export async function deleteGameServer(server: GameServer): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'serverCodes', server.joinCode));
  batch.delete(doc(db, 'servers', server.serverId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `servers/${server.serverId}`);
  }
}

export async function addCustomCaseToServer(
  server: GameServer,
  draft: {
    category: string;
    title: string;
    situation: string;
    puzzleQuestion: string;
    puzzleCode: string;
    puzzleHint: string;
    options: string[];
  }
): Promise<void> {
  if (server.customCaseIds.length >= 10) {
    throw new Error('서버당 커스텀 사건은 최대 10개까지 추가할 수 있습니다.');
  }
  const caseId = sanitizeId(`custom_${Date.now().toString(36)}`);
  const caseRef = doc(db, 'servers', server.serverId, 'cases', caseId);
  const serverRef = doc(db, 'servers', server.serverId);

  const cleanOptions = draft.options.map((o) => o.trim().slice(0, 200)).filter(Boolean).slice(0, 4);
  if (cleanOptions.length < 2) {
    throw new Error('선택지는 최소 2개 이상 입력해 주세요.');
  }

  const nextCustomIds = [...server.customCaseIds, caseId];
  const nextActiveIds = [...server.activeCaseIds, caseId].slice(0, 15);

  const batch = writeBatch(db);
  batch.set(caseRef, {
    caseId,
    serverId: server.serverId,
    serverOwnerId: server.ownerId,
    order: 5 + nextCustomIds.length,
    category: draft.category.trim().slice(0, 40) || '디지털 윤리',
    title: draft.title.trim().slice(0, 100),
    situation: draft.situation.trim().slice(0, 1000),
    puzzleQuestion: draft.puzzleQuestion.trim().slice(0, 400),
    puzzleCode: draft.puzzleCode.trim().slice(0, 20),
    puzzleHint: draft.puzzleHint.trim().slice(0, 300) || '사건 상황 속 핵심 숫자를 찾아보세요.',
    options: cleanOptions,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(serverRef, {
    customCaseIds: nextCustomIds,
    activeCaseIds: nextActiveIds,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `servers/${server.serverId}/cases/${caseId}`);
  }
}

export async function removeCustomCaseFromServer(server: GameServer, caseId: string): Promise<void> {
  const nextCustomIds = server.customCaseIds.filter((id) => id !== caseId);
  const nextActiveIds = server.activeCaseIds.filter((id) => id !== caseId);
  if (nextActiveIds.length === 0) {
    nextActiveIds.push('case-1');
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, 'servers', server.serverId, 'cases', caseId));
  batch.update(doc(db, 'servers', server.serverId), {
    customCaseIds: nextCustomIds,
    activeCaseIds: nextActiveIds,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `servers/${server.serverId}/cases/${caseId}`);
  }
}

export function subscribeOwnedServers(
  uid: string,
  userEmail: string | null | undefined,
  onData: (servers: GameServer[]) => void
) {
  const serversCol = collection(db, 'servers');
  const q = isSuperAdminEmail(userEmail)
    ? query(serversCol, orderBy('createdAt', 'desc'))
    : query(serversCol, where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as GameServer);
      items.sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'servers');
    }
  );
}

export function subscribeServerParticipants(
  serverId: string,
  onData: (participants: ServerParticipant[]) => void
) {
  const path = `servers/${serverId}/participants`;
  return onSnapshot(
    collection(db, 'servers', serverId, 'participants'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as ServerParticipant);
      list.sort((a, b) => b.totalScore - a.totalScore);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeServerSubmissions(
  serverId: string,
  onData: (submissions: CaseSubmission[]) => void
) {
  const path = `servers/${serverId}/submissions`;
  return onSnapshot(
    collection(db, 'servers', serverId, 'submissions'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CaseSubmission);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeServerCustomCases(
  serverId: string,
  onData: (customCases: CustomCaseDoc[]) => void
) {
  const path = `servers/${serverId}/cases`;
  return onSnapshot(
    collection(db, 'servers', serverId, 'cases'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as CustomCaseDoc);
      list.sort((a, b) => a.order - b.order);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function customDocToGameCase(docData: CustomCaseDoc): GameCase {
  return {
    caseId: docData.caseId,
    order: docData.order,
    category: docData.category,
    title: docData.title,
    subtitle: `커스텀 법정 · ${docData.category}`,
    imageUrl: '/src/assets/images/hero_ai_courtroom_1795510378476.jpg',
    situation: docData.situation,
    evidenceItems: [
      {
        id: `${docData.caseId}-ev1`,
        label: '사건 단서 파일',
        source: '관리자 출제 증거',
        content: docData.puzzleQuestion,
        clueNote: '사건 상황과 단서를 꼼꼼히 읽고 보안 코드를 찾아보세요.',
      },
    ],
    puzzleQuestion: docData.puzzleQuestion,
    puzzleCode: docData.puzzleCode,
    puzzlePlaceholder: '해제 코드 입력',
    puzzleHint: docData.puzzleHint,
    options: docData.options,
    isCustom: true,
  };
}

export async function joinServerWithCode(
  rawCode: string,
  studentUid: string,
  nickname: string,
  grade: GradeLevel
): Promise<{
  server: GameServer;
  cases: GameCase[];
  participant: ServerParticipant;
  existingSubmissions: CaseSubmission[];
}> {
  const code = sanitizeJoinCode(rawCode);
  if (code.length < 4) {
    throw new Error('서버 참여 코드 4~12자를 정확히 입력해 주세요.');
  }

  let codeSnap;
  try {
    codeSnap = await getDoc(doc(db, 'serverCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `serverCodes/${code}`);
  }

  if (!codeSnap.exists()) {
    throw new Error(`참여 코드 "${code}"에 해당하는 서버를 찾을 수 없습니다.`);
  }

  const codeData = codeSnap.data() as { serverId: string; status: ServerStatus };
  if (codeData.status === 'waiting') {
    throw new Error('아직 관리자가 서버를 오픈하지 않았습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (codeData.status === 'closed') {
    throw new Error('이미 종료된 서버입니다. 선생님께 새 코드를 문의해 주세요.');
  }

  let serverSnap;
  try {
    serverSnap = await getDoc(doc(db, 'servers', codeData.serverId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `servers/${codeData.serverId}`);
  }

  if (!serverSnap.exists()) {
    throw new Error('서버 정보를 불러올 수 없습니다.');
  }

  const server = serverSnap.data() as GameServer;
  if (server.status !== 'open') {
    throw new Error('현재 입장 가능한 상태가 아닌 서버입니다.');
  }

  const cleanNickname = nickname.trim().slice(0, 24) || '학생참가자';
  const participantRef = doc(db, 'servers', server.serverId, 'participants', studentUid);

  let participantSnap;
  try {
    participantSnap = await getDoc(participantRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `servers/${server.serverId}/participants/${studentUid}`);
  }

  let participant: ServerParticipant;
  if (!participantSnap.exists()) {
    participant = {
      studentUid,
      serverId: server.serverId,
      serverOwnerId: server.ownerId,
      nickname: cleanNickname,
      grade,
      currentStage: 0,
      completedCaseIds: [],
      totalScore: 0,
      status: 'active',
    };
    try {
      const batch = writeBatch(db);
      batch.set(participantRef, {
        ...participant,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `servers/${server.serverId}/participants/${studentUid}`);
    }
  } else {
    participant = participantSnap.data() as ServerParticipant;
    if (participant.status !== 'escaped' && (participant.nickname !== cleanNickname || participant.grade !== grade)) {
      try {
        await updateDoc(participantRef, {
          nickname: cleanNickname,
          grade,
          updatedAt: serverTimestamp(),
        });
        participant = { ...participant, nickname: cleanNickname, grade };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `servers/${server.serverId}/participants/${studentUid}`);
      }
    }
  }

  // Load custom cases by ID via getDoc (no list needed)
  const customCasesMap = new Map<string, GameCase>();
  for (const cid of server.customCaseIds || []) {
    try {
      const cSnap = await getDoc(doc(db, 'servers', server.serverId, 'cases', cid));
      if (cSnap.exists()) {
        customCasesMap.set(cid, customDocToGameCase(cSnap.data() as CustomCaseDoc));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `servers/${server.serverId}/cases/${cid}`);
    }
  }

  const defaultMap = new Map(DEFAULT_CASES.map((c) => [c.caseId, c]));
  const orderedCases: GameCase[] = [];
  server.activeCaseIds.forEach((cid, idx) => {
    const found = defaultMap.get(cid) ?? customCasesMap.get(cid);
    if (found) {
      orderedCases.push({ ...found, order: idx + 1 });
    }
  });

  // Load student's existing submissions via deterministic doc IDs
  const existingSubmissions: CaseSubmission[] = [];
  for (const caseId of participant.completedCaseIds) {
    const subId = `${studentUid}_${caseId}`;
    try {
      const subSnap = await getDoc(doc(db, 'servers', server.serverId, 'submissions', subId));
      if (subSnap.exists()) {
        existingSubmissions.push(subSnap.data() as CaseSubmission);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `servers/${server.serverId}/submissions/${subId}`);
    }
  }

  return { server, cases: orderedCases, participant, existingSubmissions };
}

export async function recordCaseSubmission(params: {
  server: GameServer;
  participant: ServerParticipant;
  gameCase: GameCase;
  selectedOptionIndex: number;
  selectedOptionLabel: string;
  reasoning: string;
  verdict: JudgeVerdict;
  totalCasesInServer: number;
}): Promise<{ updatedParticipant: ServerParticipant; submission: CaseSubmission }> {
  const {
    server,
    participant,
    gameCase,
    selectedOptionIndex,
    selectedOptionLabel,
    reasoning,
    verdict,
    totalCasesInServer,
  } = params;

  const submissionId = `${participant.studentUid}_${gameCase.caseId}`;
  const submissionRef = doc(db, 'servers', server.serverId, 'submissions', submissionId);
  const participantRef = doc(db, 'servers', server.serverId, 'participants', participant.studentUid);

  const nextCompleted = participant.completedCaseIds.includes(gameCase.caseId)
    ? participant.completedCaseIds
    : [...participant.completedCaseIds, gameCase.caseId];
  const nextStage = Math.min(totalCasesInServer, nextCompleted.length);
  const isEscaped = nextCompleted.length >= totalCasesInServer;
  const nextTotalScore = Math.min(2000, participant.totalScore + verdict.score);

  const submission: CaseSubmission = {
    submissionId,
    serverId: server.serverId,
    serverOwnerId: server.ownerId,
    studentUid: participant.studentUid,
    nickname: participant.nickname,
    grade: participant.grade,
    caseId: gameCase.caseId,
    caseTitle: gameCase.title.slice(0, 100),
    puzzleSolved: true,
    selectedOptionIndex,
    selectedOptionLabel: selectedOptionLabel.slice(0, 200),
    reasoning: reasoning.trim().slice(0, 800) || '선택지 중심 판결 제출',
    aiVerdictTitle: verdict.verdictTitle.slice(0, 100),
    aiFeedback: verdict.feedback.slice(0, 1500),
    aiTakeaway: verdict.takeaway.slice(0, 400),
    score: Math.max(0, Math.min(100, Math.round(verdict.score))),
  };

  const updatedParticipant: ServerParticipant = {
    ...participant,
    currentStage: nextStage,
    completedCaseIds: nextCompleted,
    totalScore: nextTotalScore,
    status: isEscaped ? 'escaped' : 'active',
  };

  const batch = writeBatch(db);
  batch.set(submissionRef, {
    ...submission,
    createdAt: serverTimestamp(),
  });
  batch.update(participantRef, {
    currentStage: nextStage,
    completedCaseIds: nextCompleted,
    totalScore: nextTotalScore,
    status: updatedParticipant.status,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { updatedParticipant, submission };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `servers/${server.serverId}/submissions/${submissionId}`);
  }
}

export async function deleteSubmissionRecord(serverId: string, submissionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'servers', serverId, 'submissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `servers/${serverId}/submissions/${submissionId}`);
  }
}
