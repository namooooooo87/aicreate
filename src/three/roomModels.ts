import * as THREE from 'three';

function markShadows(group: THREE.Object3D, cast = true, receive = true) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
}

export function tagInteractive(
  group: THREE.Object3D,
  targetId: string,
  label: string,
  category: 'device' | 'clue' | 'door'
) {
  group.userData.targetId = targetId;
  group.userData.label = label;
  group.userData.category = category;
  group.traverse((child) => {
    child.userData.targetId = targetId;
    child.userData.label = label;
    child.userData.category = category;
  });
}

export function createDeskGroup(
  topColor = 0xd6b084,
  legColor = 0x334155
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: 0.62,
    metalness: 0.04,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: legColor,
    roughness: 0.35,
    metalness: 0.72,
  });
  const drawerMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.55,
    metalness: 0.05,
  });

  // Tabletop (y = 0.76)
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 1.05), woodMat);
  top.position.set(0, 0.76, 0);
  group.add(top);

  // 4 metallic legs grounded at y=0
  const legGeo = new THREE.CylinderGeometry(0.032, 0.028, 0.73, 12);
  const legPositions: [number, number][] = [
    [-1.04, -0.42],
    [1.04, -0.42],
    [-1.04, 0.42],
    [1.04, 0.42],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lx, 0.365, lz);
    group.add(leg);
  }

  // Right-side drawer cabinet
  const drawerBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.86), drawerMat);
  drawerBox.position.set(0.72, 0.53, 0);
  group.add(drawerBox);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.03), metalMat);
  handle.position.set(0.72, 0.58, 0.44);
  group.add(handle);

  markShadows(group);
  return group;
}

export function createChairGroup(seatColor = 0x2563eb): THREE.Group {
  const group = new THREE.Group();
  const cushionMat = new THREE.MeshStandardMaterial({
    color: seatColor,
    roughness: 0.75,
    metalness: 0.05,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.85,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 16), chromeMat);
  base.position.y = 0.025;
  group.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 12), chromeMat);
  stem.position.y = 0.24;
  group.add(stem);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.52), cushionMat);
  seat.position.y = 0.46;
  group.add(seat);

  const backPost = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.05), chromeMat);
  backPost.position.set(0, 0.66, 0.25);
  group.add(backPost);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.07), cushionMat);
  backrest.position.set(0, 0.84, 0.23);
  group.add(backrest);

  markShadows(group);
  return group;
}

export function createSmartphoneGroup(
  screenTex: THREE.CanvasTexture,
  bodyColor = 0x1e293b
): THREE.Group {
  const group = new THREE.Group();

  // Stand dock
  const standMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.65,
  });
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.22), standMat);
  standBase.position.y = 0.0125;
  group.add(standBase);

  const standArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), standMat);
  standArm.position.set(0, 0.08, -0.04);
  standArm.rotation.x = -0.35;
  group.add(standArm);

  // Phone chassis tilted on stand
  const phoneHolder = new THREE.Group();
  phoneHolder.position.set(0, 0.22, 0.01);
  phoneHolder.rotation.x = -0.38;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.28,
    metalness: 0.78,
  });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.028), bodyMat);
  phoneHolder.add(chassis);

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.1,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.39), screenMat);
  screen.position.z = 0.015;
  phoneHolder.add(screen);

  // Camera bump & indicator ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.5,
  });
  const indicator = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 20), ringMat);
  indicator.position.set(0, 0.25, 0);
  phoneHolder.add(indicator);

  group.add(phoneHolder);
  markShadows(group);
  return group;
}

export function createMonitorGroup(screenTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.32,
    metalness: 0.55,
  });
  const standMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.25,
    metalness: 0.8,
  });

  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.24), standMat);
  foot.position.y = 0.0125;
  group.add(foot);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.05), standMat);
  neck.position.set(0, 0.15, -0.05);
  group.add(neck);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.045), bezelMat);
  frame.position.set(0, 0.42, 0);
  group.add(frame);

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.05,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), screenMat);
  screen.position.set(0, 0.42, 0.024);
  group.add(screen);

  markShadows(group);
  return group;
}

export function createTabletGroup(
  screenTex: THREE.CanvasTexture,
  withMagnifier = false
): THREE.Group {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.3,
    metalness: 0.7,
  });

  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.4), frameMat);
  tablet.position.y = 0.02;
  tablet.rotation.x = 0.12;
  group.add(tablet);

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.1,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), screenMat);
  screen.position.set(0, 0.036, 0);
  screen.rotation.x = -Math.PI / 2 + 0.12;
  group.add(screen);

  if (withMagnifier) {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.22,
      metalness: 0.88,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 10, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.24, 0.05, 0.18);
    group.add(ring);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 10), frameMat);
    handle.rotation.z = Math.PI / 2;
    handle.rotation.y = -0.6;
    handle.position.set(0.38, 0.045, 0.28);
    group.add(handle);
  }

  markShadows(group);
  return group;
}

export function createNotebookGroup(coverColor = 0xf59e0b): THREE.Group {
  const group = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({
    color: coverColor,
    roughness: 0.65,
    metalness: 0.05,
  });
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    metalness: 0.0,
  });
  const inkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
  });

  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.32), coverMat);
  cover.position.y = 0.009;
  group.add(cover);

  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.015, 0.29), pageMat);
  leftPage.position.set(-0.1, 0.022, 0);
  group.add(leftPage);

  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.015, 0.29), pageMat);
  rightPage.position.set(0.1, 0.022, 0);
  group.add(rightPage);

  // Sticky note + pen
  const sticky = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.006, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.7 })
  );
  sticky.position.set(0.11, 0.033, 0.04);
  sticky.rotation.y = 0.14;
  group.add(sticky);

  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8), inkMat);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.35;
  pen.position.set(-0.08, 0.038, 0.14);
  group.add(pen);

  markShadows(group);
  return group;
}

export function createBedGroup(blanketColor = 0x3b82f6): THREE.Group {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xc29b70, roughness: 0.65 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: blanketColor, roughness: 0.82 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 2.2), frameMat);
  frame.position.y = 0.14;
  group.add(frame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.9, 0.1), frameMat);
  headboard.position.set(0, 0.45, -1.05);
  group.add(headboard);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.22, 2.05), mattressMat);
  mattress.position.set(0, 0.38, 0.02);
  group.add(mattress);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 1.38), blanketMat);
  blanket.position.set(0, 0.44, 0.35);
  group.add(blanket);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.36), mattressMat);
  pillow.position.set(0, 0.54, -0.76);
  group.add(pillow);

  markShadows(group);
  return group;
}

export function createDeskLampGroup(): THREE.Group {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.75,
  });
  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.25,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 16), metalMat);
  base.position.y = 0.015;
  group.add(base);

  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), metalMat);
  arm1.position.set(-0.04, 0.18, 0);
  arm1.rotation.z = 0.22;
  group.add(arm1);

  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.15, 16), shadeMat);
  shade.position.set(0.04, 0.34, 0);
  shade.rotation.z = -0.35;
  group.add(shade);

  markShadows(group);
  return group;
}

export function createLockerGroup(): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.38,
    metalness: 0.65,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.65), steelMat);
  body.position.y = 0.95;
  group.add(body);

  // Door seam + vents
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.82, 0.02), darkMat);
  seam.position.set(0, 0.95, 0.33);
  group.add(seam);

  const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), darkMat);
  handleL.position.set(-0.12, 1.02, 0.34);
  group.add(handleL);

  const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), darkMat);
  handleR.position.set(0.12, 1.02, 0.34);
  group.add(handleR);

  markShadows(group);
  return group;
}

export function createEaselGroup(canvasTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb48455, roughness: 0.7 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.75, 0.05), woodMat);
  leftLeg.position.set(-0.34, 0.86, 0.08);
  leftLeg.rotation.z = -0.1;
  leftLeg.rotation.x = -0.14;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.75, 0.05), woodMat);
  rightLeg.position.set(0.34, 0.86, 0.08);
  rightLeg.rotation.z = 0.1;
  rightLeg.rotation.x = -0.14;
  group.add(rightLeg);

  const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.65, 0.05), woodMat);
  backLeg.position.set(0, 0.8, -0.32);
  backLeg.rotation.x = 0.3;
  group.add(backLeg);

  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.12), woodMat);
  ledge.position.set(0, 0.82, 0.14);
  group.add(ledge);

  const canvasBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.96, 0.04),
    new THREE.MeshStandardMaterial({ map: canvasTex, roughness: 0.55 })
  );
  canvasBoard.position.set(0, 1.32, 0.04);
  canvasBoard.rotation.x = -0.14;
  group.add(canvasBoard);

  markShadows(group);
  return group;
}

export function createPosterFrameGroup(posterTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.4,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.18, 0.05), frameMat);
  group.add(frame);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.06),
    new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.55 })
  );
  face.position.z = 0.028;
  group.add(face);

  markShadows(group);
  return group;
}

export function createDoorGroup(): {
  doorGroup: THREE.Group;
  doorLeafPivot: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
} {
  const doorGroup = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.5,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.88,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  // Outer door frame (grounded y=0)
  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.16), frameMat);
  leftPost.position.set(-0.62, 1.175, 0);
  doorGroup.add(leftPost);

  const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.16), frameMat);
  rightPost.position.set(0.62, 1.175, 0);
  doorGroup.add(rightPost);

  const header = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.16), frameMat);
  header.position.set(0, 2.28, 0);
  doorGroup.add(header);

  // Door leaf hinged on left post (-0.56)
  const doorLeafPivot = new THREE.Group();
  doorLeafPivot.position.set(-0.56, 0, 0);

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.2, 0.08), leafMat);
  leaf.position.set(0.56, 1.1, 0);
  doorLeafPivot.add(leaf);

  // Courtroom scales emblem plaque on door
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.03), brassMat);
  plaque.position.set(0.56, 1.55, 0.05);
  doorLeafPivot.add(plaque);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), brassMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0.96, 1.04, 0.06);
  doorLeafPivot.add(handle);

  doorGroup.add(doorLeafPivot);

  // Wall-mounted digital keypad next to door
  const keypadBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.06), frameMat);
  keypadBox.position.set(0.84, 1.24, 0.06);
  doorGroup.add(keypadBox);

  const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.02), ledMat);
  led.position.set(0.84, 1.33, 0.092);
  doorGroup.add(led);

  markShadows(doorGroup);
  return { doorGroup, doorLeafPivot, ledMat };
}
