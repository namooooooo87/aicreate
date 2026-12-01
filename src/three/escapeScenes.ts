import * as THREE from 'three';
import { GameCase } from '../types/game';
import {
  createContactShadowTexture,
  createPosterTexture,
  createRugTexture,
  createScreenTexture,
  createTileFloorTexture,
  createWoodFloorTexture,
} from './proceduralTextures';
import {
  createBedGroup,
  createChairGroup,
  createDeskGroup,
  createDeskLampGroup,
  createDoorGroup,
  createEaselGroup,
  createLockerGroup,
  createMonitorGroup,
  createNotebookGroup,
  createPosterFrameGroup,
  createSmartphoneGroup,
  createTabletGroup,
  tagInteractive,
} from './roomModels';

export interface InteractiveTarget {
  targetId: string;
  label: string;
  category: 'device' | 'clue' | 'door';
  object: THREE.Object3D;
  pinWorldPos: THREE.Vector3;
  focusPos: THREE.Vector3;
  focusTarget: THREE.Vector3;
}

export interface CameraPreset {
  id: string;
  label: string;
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

export interface BuiltEscapeScene {
  root: THREE.Group;
  targets: InteractiveTarget[];
  cameraPresets: CameraPreset[];
  doorLeafPivot: THREE.Group;
  doorLedMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function addRoomShell(
  root: THREE.Group,
  floorTex: THREE.CanvasTexture,
  wallColor: number,
  trimColor: number
) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 7.4),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.04 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.85,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.65,
  });

  // Back wall (-Z)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.2, 0.16), wallMat);
  backWall.position.set(0, 1.6, -3.7);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Left wall (-X)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 7.4), wallMat);
  leftWall.position.set(-4.2, 1.6, 0);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // Right wall (+X)
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 7.4), wallMat);
  rightWall.position.set(4.2, 1.6, 0);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Baseboard trims
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.12, 0.04), trimMat);
  backTrim.position.set(0, 0.06, -3.6);
  root.add(backTrim);

  const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 7.3), trimMat);
  leftTrim.position.set(-4.1, 0.06, 0);
  root.add(leftTrim);

  const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 7.3), trimMat);
  rightTrim.position.set(4.1, 0.06, 0);
  root.add(rightTrim);
}

function addContactShadow(root: THREE.Group, tex: THREE.Texture, x: number, z: number, w: number, d: number) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, 0.015, z);
  root.add(shadow);
}

export function buildEscapeScene(gameCase: GameCase, maxAnisotropy: number): BuiltEscapeScene {
  const root = new THREE.Group();
  const targets: InteractiveTarget[] = [];
  const shadowTex = createContactShadowTexture();

  const ev0 = gameCase.evidenceItems[0]?.id ?? 'ev-1';
  const ev1 = gameCase.evidenceItems[1]?.id ?? 'ev-2';
  const ev2 = gameCase.evidenceItems[2]?.id ?? 'ev-3';

  // Common Door placed on Right Wall (+X = 4.08, z = 0.5)
  const { doorGroup, doorLeafPivot, ledMat: doorLedMat } = createDoorGroup();
  doorGroup.position.set(4.06, 0, 0.45);
  doorGroup.rotation.y = -Math.PI / 2;
  tagInteractive(doorGroup, 'escape-door', '잠긴 법정 문', 'door');
  root.add(doorGroup);

  const doorTarget: InteractiveTarget = {
    targetId: 'escape-door',
    label: '잠긴 법정 문',
    category: 'door',
    object: doorGroup,
    pinWorldPos: new THREE.Vector3(3.85, 2.05, 0.45),
    focusPos: new THREE.Vector3(1.6, 1.55, 0.45),
    focusTarget: new THREE.Vector3(4.05, 1.3, 0.45),
  };

  if (gameCase.caseId === 'case-1') {
    // 민수의 방 (Minsu's Bedroom)
    const floorTex = createWoodFloorTexture(maxAnisotropy);
    addRoomShell(root, floorTex, 0xe8edf5, 0xcbd5e1);

    const rugTex = createRugTexture(maxAnisotropy, '#1e3a8a', '#93c5fd');
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.2),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.2, 0.012, 0.25);
    rug.receiveShadow = true;
    root.add(rug);

    // Bed on left
    const bed = createBedGroup(0x2563eb);
    bed.position.set(-2.95, 0, -1.9);
    root.add(bed);
    addContactShadow(root, shadowTex, -2.95, -1.9, 1.9, 2.5);

    // Night window on back wall above bed
    const windowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.15, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    windowFrame.position.set(-2.7, 1.95, -3.58);
    root.add(windowFrame);
    const windowGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.34, 1.0),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.35,
        roughness: 0.15,
      })
    );
    windowGlass.position.set(-2.7, 1.95, -3.53);
    root.add(windowGlass);

    // Main Desk & Chair
    const desk = createDeskGroup(0xd8b48a, 0x334155);
    desk.position.set(0.35, 0, -2.45);
    root.add(desk);
    addContactShadow(root, shadowTex, 0.35, -2.45, 2.6, 1.4);

    const chair = createChairGroup(0x1d4ed8);
    chair.position.set(0.35, 0, -1.45);
    chair.rotation.y = Math.PI + 0.18;
    root.add(chair);

    const lamp = createDeskLampGroup();
    lamp.position.set(-0.62, 0.795, -2.68);
    root.add(lamp);

    // Target 1: 민수의 스마트폰 (on desk left-front)
    const phoneTex = createScreenTexture(maxAnisotropy, {
      bg: '#0f172a',
      headerBg: '#dc2626',
      title: '숏폼 추천 피드',
      badge: '가중치 x7',
      accent: '#f59e0b',
      lines: ['자극적 루머 영상 #1', '체류시간 42분 기록', '반대 관점 노출: 0회'],
    });
    const phone = createSmartphoneGroup(phoneTex, 0x0f172a);
    phone.position.set(-0.22, 0.795, -2.2);
    phone.rotation.y = 0.25;
    tagInteractive(phone, ev0, '민수의 스마트폰', 'device');
    root.add(phone);
    targets.push({
      targetId: ev0,
      label: '민수의 스마트폰',
      category: 'device',
      object: phone,
      pinWorldPos: new THREE.Vector3(-0.22, 1.34, -2.2),
      focusPos: new THREE.Vector3(-0.15, 1.25, -1.35),
      focusTarget: new THREE.Vector3(-0.22, 1.0, -2.2),
    });

    // Target 2: 알고리즘 분석 모니터 (center desk)
    const monitorTex = createScreenTexture(maxAnisotropy, {
      bg: '#090f1d',
      headerBg: '#1d4ed8',
      title: '추천 알고리즘 분석기',
      badge: '단계 코드 3',
      accent: '#2563eb',
      lines: ['1) 충격 키워드 우선 노출', '2) 같은 의견 묶기', '3) 다양성 필터 꺼짐'],
    });
    const monitor = createMonitorGroup(monitorTex);
    monitor.position.set(0.45, 0.795, -2.62);
    tagInteractive(monitor, ev1, '알고리즘 분석 모니터', 'device');
    root.add(monitor);
    targets.push({
      targetId: ev1,
      label: '알고리즘 모니터',
      category: 'device',
      object: monitor,
      pinWorldPos: new THREE.Vector3(0.45, 1.62, -2.62),
      focusPos: new THREE.Vector3(0.45, 1.32, -1.42),
      focusTarget: new THREE.Vector3(0.45, 1.22, -2.62),
    });

    // Target 3: 정보윤리 동아리 수첩 (desk right)
    const notebook = createNotebookGroup(0xf59e0b);
    notebook.position.set(1.05, 0.795, -2.22);
    notebook.rotation.y = -0.2;
    tagInteractive(notebook, ev2, '정보윤리 수첩', 'clue');
    root.add(notebook);
    targets.push({
      targetId: ev2,
      label: '정보윤리 수첩',
      category: 'clue',
      object: notebook,
      pinWorldPos: new THREE.Vector3(1.05, 1.15, -2.22),
      focusPos: new THREE.Vector3(1.05, 1.45, -1.35),
      focusTarget: new THREE.Vector3(1.05, 0.82, -2.22),
    });
  } else if (gameCase.caseId === 'case-2') {
    // 디지털 포렌식 감정실 (Digital Forensic Studio)
    const floorTex = createTileFloorTexture(maxAnisotropy, '#e2e8f0', '#cbd5e1');
    addRoomShell(root, floorTex, 0xf1f5f9, 0x94a3b8);

    const rugTex = createRugTexture(maxAnisotropy, '#334155', '#64748b');
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.1),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.88 })
    );
    mat.rotation.x = -Math.PI / 2;
    mat.position.set(0, 0.012, -0.3);
    root.add(mat);

    // Central Forensic Desk
    const desk = createDeskGroup(0xe2e8f0, 0x1e293b);
    desk.position.set(-0.2, 0, -1.8);
    root.add(desk);
    addContactShadow(root, shadowTex, -0.2, -1.8, 2.6, 1.4);

    const chair = createChairGroup(0x0f172a);
    chair.position.set(-0.2, 0, -0.8);
    chair.rotation.y = Math.PI;
    root.add(chair);

    // Target 1: 포렌식 태블릿 & 돋보기
    const tabletTex = createScreenTexture(maxAnisotropy, {
      bg: '#0f172a',
      headerBg: '#d97706',
      title: '이미지 포렌식 감정',
      badge: '불일치 48%',
      accent: '#2563eb',
      lines: ['원본 촬영 14:20', 'AI 얼굴 합성 21:05', '사전 동의 기록: 없음'],
    });
    const tablet = createTabletGroup(tabletTex, true);
    tablet.position.set(-0.72, 0.795, -1.65);
    tagInteractive(tablet, ev0, '포렌식 태블릿', 'device');
    root.add(tablet);
    targets.push({
      targetId: ev0,
      label: '포렌식 태블릿',
      category: 'device',
      object: tablet,
      pinWorldPos: new THREE.Vector3(-0.72, 1.18, -1.65),
      focusPos: new THREE.Vector3(-0.72, 1.48, -0.85),
      focusTarget: new THREE.Vector3(-0.72, 0.84, -1.65),
    });

    // Target 2: 단톡방 스마트폰
    const phoneTex = createScreenTexture(maxAnisotropy, {
      bg: '#1e293b',
      headerBg: '#2563eb',
      title: '학급 단톡방 기록',
      badge: '2차 유포',
      accent: '#ef4444',
      lines: ['웃음 이모티콘 12명', '다른 반으로 2차 전달', '피해 학생 결석 확인'],
    });
    const phone = createSmartphoneGroup(phoneTex, 0x334155);
    phone.position.set(0.1, 0.795, -1.88);
    phone.rotation.y = -0.15;
    tagInteractive(phone, ev1, '단톡방 스마트폰', 'device');
    root.add(phone);
    targets.push({
      targetId: ev1,
      label: '단톡방 스마트폰',
      category: 'device',
      object: phone,
      pinWorldPos: new THREE.Vector3(0.1, 1.34, -1.88),
      focusPos: new THREE.Vector3(0.1, 1.25, -1.0),
      focusTarget: new THREE.Vector3(0.1, 1.0, -1.88),
    });

    // Target 3: 디지털 권리 헌장 포스터 프레임 (back wall)
    const charterTex = createPosterTexture(maxAnisotropy, {
      bg: '#ffffff',
      border: '#1d4ed8',
      heading: '디지털 권리 헌장',
      subLines: ['제8조 초상권 보호', 'AI 합성 시 반드시', '본인 사전 동의 필수'],
    });
    const charter = createPosterFrameGroup(charterTex);
    charter.position.set(-0.2, 1.85, -3.56);
    tagInteractive(charter, ev2, '디지털 권리 헌장', 'clue');
    root.add(charter);
    targets.push({
      targetId: ev2,
      label: '디지털 권리 헌장',
      category: 'clue',
      object: charter,
      pinWorldPos: new THREE.Vector3(-0.2, 2.58, -3.5),
      focusPos: new THREE.Vector3(-0.2, 1.85, -1.85),
      focusTarget: new THREE.Vector3(-0.2, 1.85, -3.56),
    });
  } else if (gameCase.caseId === 'case-3') {
    // 방과 후 교실 & 사물함 (After-School Classroom)
    const floorTex = createWoodFloorTexture(maxAnisotropy);
    addRoomShell(root, floorTex, 0xf8fafc, 0x94a3b8);

    // Chalkboard on back wall
    const chalkTex = createPosterTexture(maxAnisotropy, {
      bg: '#14532d',
      border: '#b48455',
      heading: '1학년 A반 알림판',
      subLines: ['사이버 폭력 예방', '[5] 화면 캡처', '[3] 보호 → [9] 신고'],
    });
    const board = createPosterFrameGroup(chalkTex);
    board.scale.set(1.5, 1.0, 1);
    board.position.set(-0.2, 1.82, -3.56);
    tagInteractive(board, ev1, '117 대응 칠판 포스터', 'clue');
    root.add(board);
    targets.push({
      targetId: ev1,
      label: '117 대응 포스터',
      category: 'clue',
      object: board,
      pinWorldPos: new THREE.Vector3(-0.2, 2.58, -3.5),
      focusPos: new THREE.Vector3(-0.2, 1.82, -1.7),
      focusTarget: new THREE.Vector3(-0.2, 1.82, -3.56),
    });

    // Student desk & chair
    const desk = createDeskGroup(0xd9b382, 0x475569);
    desk.position.set(0.2, 0, -1.55);
    root.add(desk);
    addContactShadow(root, shadowTex, 0.2, -1.55, 2.4, 1.3);

    const chair = createChairGroup(0x0284c7);
    chair.position.set(0.2, 0, -0.65);
    chair.rotation.y = Math.PI;
    root.add(chair);

    // Target 1: 방관자 연구 모니터/태블릿 on desk
    const studyTex = createScreenTexture(maxAnisotropy, {
      bg: '#0f172a',
      headerBg: '#0284c7',
      title: '학급 단톡방 & 보고서',
      badge: '용기 있는 1명',
      accent: '#f59e0b',
      lines: ['가해 2명 · 방관 22명', '단 1명의 제지 효과', '피해자 연대 중요'],
    });
    const tablet = createTabletGroup(studyTex, false);
    tablet.position.set(-0.2, 0.795, -1.45);
    tagInteractive(tablet, ev0, '단톡방 · 방관 보고서', 'device');
    root.add(tablet);
    targets.push({
      targetId: ev0,
      label: '단톡방 · 방관 보고서',
      category: 'device',
      object: tablet,
      pinWorldPos: new THREE.Vector3(-0.2, 1.18, -1.45),
      focusPos: new THREE.Vector3(-0.2, 1.48, -0.65),
      focusTarget: new THREE.Vector3(-0.2, 0.85, -1.45),
    });

    // Classroom Lockers on left + Hajun's Diary on locker bench
    const locker = createLockerGroup();
    locker.position.set(-3.1, 0, -2.5);
    locker.rotation.y = Math.PI / 5;
    root.add(locker);
    addContactShadow(root, shadowTex, -3.1, -2.5, 1.3, 1.0);

    const diary = createNotebookGroup(0x2563eb);
    diary.position.set(0.75, 0.795, -1.48);
    diary.rotation.y = 0.22;
    tagInteractive(diary, ev2, '하준이의 일기장', 'clue');
    root.add(diary);
    targets.push({
      targetId: ev2,
      label: '하준이의 일기장',
      category: 'clue',
      object: diary,
      pinWorldPos: new THREE.Vector3(0.75, 1.15, -1.48),
      focusPos: new THREE.Vector3(0.75, 1.45, -0.68),
      focusTarget: new THREE.Vector3(0.75, 0.82, -1.48),
    });
  } else if (gameCase.caseId === 'case-4') {
    // AI 창작 & 저작권 스튜디오 (Art Contest Studio)
    const floorTex = createTileFloorTexture(maxAnisotropy, '#fafaf9', '#e7e5e4');
    addRoomShell(root, floorTex, 0xfafaf9, 0xa8a29e);

    const desk = createDeskGroup(0xe7d3b8, 0x292524);
    desk.position.set(0.25, 0, -1.9);
    root.add(desk);
    addContactShadow(root, shadowTex, 0.25, -1.9, 2.5, 1.4);

    // Target 1: 공모전 규정 게시판
    const ruleTex = createPosterTexture(maxAnisotropy, {
      bg: '#fffbeb',
      border: '#d97706',
      heading: '포스터 공모전 규정',
      subLines: ['규정 제2항:', 'AI 활용 시 도구·출처', '반드시 명시 필수'],
    });
    const ruleBoard = createPosterFrameGroup(ruleTex);
    ruleBoard.position.set(0.4, 1.85, -3.56);
    tagInteractive(ruleBoard, ev0, '공모전 규정 공고판', 'clue');
    root.add(ruleBoard);
    targets.push({
      targetId: ev0,
      label: '공모전 규정 공고판',
      category: 'clue',
      object: ruleBoard,
      pinWorldPos: new THREE.Vector3(0.4, 2.58, -3.5),
      focusPos: new THREE.Vector3(0.4, 1.85, -1.8),
      focusTarget: new THREE.Vector3(0.4, 1.85, -3.56),
    });

    // Target 2: 원작자 라이선스 이젤
    const artTex = createPosterTexture(maxAnisotropy, {
      bg: '#ecfeff',
      border: '#0284c7',
      heading: '원작 일러스트 작품',
      subLines: ['라이선스 표기:', 'CC BY-NC-ND 4.0', '변경·무단도용 금지'],
    });
    const easel = createEaselGroup(artTex);
    easel.position.set(-2.3, 0, -2.0);
    easel.rotation.y = 0.45;
    tagInteractive(easel, ev1, '원작 라이선스 이젤', 'clue');
    root.add(easel);
    addContactShadow(root, shadowTex, -2.3, -2.0, 1.3, 1.2);
    targets.push({
      targetId: ev1,
      label: '원작 라이선스 이젤',
      category: 'clue',
      object: easel,
      pinWorldPos: new THREE.Vector3(-2.3, 2.05, -2.0),
      focusPos: new THREE.Vector3(-1.3, 1.55, -0.7),
      focusTarget: new THREE.Vector3(-2.3, 1.3, -2.0),
    });

    // Target 3: AI 드로잉 태블릿
    const tabletTex = createScreenTexture(maxAnisotropy, {
      bg: '#0f172a',
      headerBg: '#7c3aed',
      title: 'AI 이미지 생성 로그',
      badge: '프롬프트 6회',
      accent: '#2563eb',
      lines: ['원작 스타일 복제 6회', '수작업 수정: 0분', '출처 미표기 제출'],
    });
    const tablet = createTabletGroup(tabletTex, false);
    tablet.position.set(0.25, 0.795, -1.78);
    tagInteractive(tablet, ev2, 'AI 드로잉 태블릿', 'device');
    root.add(tablet);
    targets.push({
      targetId: ev2,
      label: 'AI 드로잉 태블릿',
      category: 'device',
      object: tablet,
      pinWorldPos: new THREE.Vector3(0.25, 1.18, -1.78),
      focusPos: new THREE.Vector3(0.25, 1.48, -0.95),
      focusTarget: new THREE.Vector3(0.25, 0.85, -1.78),
    });
  } else {
    // 제5법정 (학교 방송실 & 팩트체크 데스크) 또는 커스텀 사건 법정
    const floorTex = createTileFloorTexture(maxAnisotropy, '#e2e8f0', '#94a3b8');
    addRoomShell(root, floorTex, 0xeef2ff, 0x475569);

    const desk = createDeskGroup(0xcbd5e1, 0x0f172a);
    desk.position.set(-0.1, 0, -1.9);
    root.add(desk);
    addContactShadow(root, shadowTex, -0.1, -1.9, 2.6, 1.4);

    const chair = createChairGroup(0x2563eb);
    chair.position.set(-0.1, 0, -0.88);
    chair.rotation.y = Math.PI;
    root.add(chair);

    // Target 1: 바이럴 속보 스마트폰
    const phoneTex = createScreenTexture(maxAnisotropy, {
      bg: '#1e1b4b',
      headerBg: '#dc2626',
      title: '긴급 바이럴 속보',
      badge: '의심 지수 9',
      accent: '#ef4444',
      lines: ['edu-news-info.xyz', '공식 .go.kr 아님!', '팔로워 19명 계정'],
    });
    const phone = createSmartphoneGroup(phoneTex, 0x0f172a);
    phone.position.set(-0.75, 0.795, -1.72);
    phone.rotation.y = 0.28;
    tagInteractive(phone, ev0, '바이럴 속보 스마트폰', 'device');
    root.add(phone);
    targets.push({
      targetId: ev0,
      label: gameCase.isCustom ? '사건 단서 단말기' : '바이럴 속보 폰',
      category: 'device',
      object: phone,
      pinWorldPos: new THREE.Vector3(-0.75, 1.34, -1.72),
      focusPos: new THREE.Vector3(-0.7, 1.25, -0.88),
      focusTarget: new THREE.Vector3(-0.75, 1.0, -1.72),
    });

    if (gameCase.evidenceItems.length > 1) {
      // Target 2: 교육청 공식 공지 모니터
      const monTex = createScreenTexture(maxAnisotropy, {
        bg: '#0f172a',
        headerBg: '#059669',
        title: '교육청 공식 홈페이지',
        badge: '문서번호 05',
        accent: '#10b981',
        lines: ['급식 운영 정상 진행', 'SNS 허위 루머 주의', '공식 도메인 확인 완료'],
      });
      const monitor = createMonitorGroup(monTex);
      monitor.position.set(0.05, 0.795, -2.1);
      tagInteractive(monitor, ev1, '공식 공지 모니터', 'device');
      root.add(monitor);
      targets.push({
        targetId: ev1,
        label: '공식 공지 모니터',
        category: 'device',
        object: monitor,
        pinWorldPos: new THREE.Vector3(0.05, 1.62, -2.1),
        focusPos: new THREE.Vector3(0.05, 1.32, -0.95),
        focusTarget: new THREE.Vector3(0.05, 1.22, -2.1),
      });
    }

    if (gameCase.evidenceItems.length > 2) {
      // Target 3: 팩트체크 3원칙 수첩
      const guide = createNotebookGroup(0x10b981);
      guide.position.set(0.75, 0.795, -1.72);
      guide.rotation.y = -0.2;
      tagInteractive(guide, ev2, '팩트체크 수첩', 'clue');
      root.add(guide);
      targets.push({
        targetId: ev2,
        label: '팩트체크 수첩',
        category: 'clue',
        object: guide,
        pinWorldPos: new THREE.Vector3(0.75, 1.15, -1.72),
        focusPos: new THREE.Vector3(0.75, 1.45, -0.88),
        focusTarget: new THREE.Vector3(0.75, 0.82, -1.72),
      });
    }
  }

  targets.push(doorTarget);

  const cameraPresets: CameraPreset[] = [
    {
      id: 'overview',
      label: '방 전체 보기',
      pos: new THREE.Vector3(0.6, 2.75, 3.25),
      target: new THREE.Vector3(0.1, 1.05, -1.3),
    },
    {
      id: 'desk',
      label: '책상 · 단서',
      pos: new THREE.Vector3(0.2, 1.65, -0.25),
      target: new THREE.Vector3(0.1, 0.95, -2.1),
    },
    {
      id: 'door',
      label: '법정 출입문',
      pos: new THREE.Vector3(1.15, 1.65, 0.85),
      target: new THREE.Vector3(4.0, 1.25, 0.45),
    },
  ];

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        if (mesh.geometry) geometries.add(mesh.geometry);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          materials.add(m);
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) textures.add(std.map);
          if (std.emissiveMap) textures.add(std.emissiveMap);
        }
      }
    });

    textures.forEach((t) => t.dispose());
    materials.forEach((m) => m.dispose());
    geometries.forEach((g) => g.dispose());
  };

  return {
    root,
    targets,
    cameraPresets,
    doorLeafPivot,
    doorLedMat,
    dispose,
  };
}
