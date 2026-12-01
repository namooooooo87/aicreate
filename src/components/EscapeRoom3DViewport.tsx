import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Check, DoorOpen, Lock, Search, Smartphone } from 'lucide-react';
import { GameCase } from '../types/game';
import {
  buildEscapeScene,
  BuiltEscapeScene,
  CameraPreset,
  InteractiveTarget,
} from '../three/escapeScenes';

const _projVec = new THREE.Vector3();

interface PinProjection {
  targetId: string;
  label: string;
  category: 'device' | 'clue' | 'door';
  x: number;
  y: number;
  visible: boolean;
}

interface EscapeRoom3DViewportProps {
  gameCase: GameCase;
  collectedIds: Record<string, boolean>;
  isUnlocked: boolean;
  activePresetId: string;
  focusTargetId: string | null;
  onSelectTarget: (targetId: string) => void;
  onRegisterPresets: (presets: CameraPreset[]) => void;
}

export function EscapeRoom3DViewport({
  gameCase,
  collectedIds,
  isUnlocked,
  activePresetId,
  focusTargetId,
  onSelectTarget,
  onRegisterPresets,
}: EscapeRoom3DViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [pins, setPins] = useState<PinProjection[]>([]);
  const [contextLost, setContextLost] = useState(false);

  // Refs to pass latest React state/callbacks into WebGL loop without recreating renderer
  const onSelectRef = useRef(onSelectTarget);
  onSelectRef.current = onSelectTarget;
  const onPresetsRef = useRef(onRegisterPresets);
  onPresetsRef.current = onRegisterPresets;
  const isUnlockedRef = useRef(isUnlocked);
  isUnlockedRef.current = isUnlocked;

  const sceneDataRef = useRef<BuiltEscapeScene | null>(null);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const requestRenderFnRef = useRef<(() => void) | null>(null);

  // Trigger camera transition when preset or focus target changes
  useEffect(() => {
    const built = sceneDataRef.current;
    if (!built) return;

    if (focusTargetId) {
      const target = built.targets.find((t) => t.targetId === focusTargetId);
      if (target) {
        desiredCamPosRef.current = target.focusPos.clone();
        desiredTargetRef.current = target.focusTarget.clone();
        requestRenderFnRef.current?.();
        return;
      }
    }

    const preset = built.cameraPresets.find((p) => p.id === activePresetId);
    if (preset) {
      desiredCamPosRef.current = preset.pos.clone();
      desiredTargetRef.current = preset.target.clone();
      requestRenderFnRef.current?.();
    }
  }, [activePresetId, focusTargetId]);

  // Trigger door unlock visual animation when unlocked changes
  useEffect(() => {
    const built = sceneDataRef.current;
    if (!built) return;
    if (isUnlocked) {
      built.doorLedMat.color.setHex(0x10b981);
      built.doorLedMat.emissive.setHex(0x10b981);
    } else {
      built.doorLedMat.color.setHex(0xef4444);
      built.doorLedMat.emissive.setHex(0xef4444);
    }
    requestRenderFnRef.current?.();
  }, [isUnlocked]);

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);
    scene.fog = new THREE.Fog(0x0f172a, 8, 18);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 40);
    camera.position.set(0.6, 2.75, 3.25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.0;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minAzimuthAngle = -Math.PI * 0.48;
    controls.maxAzimuthAngle = Math.PI * 0.48;
    controls.target.set(0.1, 1.05, -1.3);

    // 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    keyLight.position.set(2.5, 4.8, 3.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-3.2, 2.8, -2.5);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const built = buildEscapeScene(gameCase, maxAnisotropy);
    scene.add(built.root);
    sceneDataRef.current = built;
    onPresetsRef.current(built.cameraPresets);

    if (isUnlockedRef.current) {
      built.doorLedMat.color.setHex(0x10b981);
      built.doorLedMat.emissive.setHex(0x10b981);
      built.doorLeafPivot.rotation.y = -Math.PI * 0.42;
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand render scheduler with Software-WebGL fence guard
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    const updatePinProjections = () => {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (!cw || !ch) return;

      const nextPins: PinProjection[] = built.targets.map((t: InteractiveTarget) => {
        _projVec.copy(t.pinWorldPos);
        _projVec.project(camera);
        const inFront = _projVec.z >= -1 && _projVec.z <= 1;
        const x = ((_projVec.x + 1) / 2) * cw;
        const y = ((-_projVec.y + 1) / 2) * ch;
        const inBounds = x >= 24 && x <= cw - 24 && y >= 24 && y <= ch - 24;
        return {
          targetId: t.targetId,
          label: t.label,
          category: t.category,
          x,
          y,
          visible: inFront && inBounds,
        };
      });
      setPins(nextPins);
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        const delta = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        renderDirty = false;

        let needsMoreFrames = false;

        // Smoothly damp camera preset / object focus transition
        if (desiredCamPosRef.current && desiredTargetRef.current) {
          const lambda = isSoftwareGl ? 18 : 7.5;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            desiredCamPosRef.current.x,
            lambda,
            delta
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            desiredCamPosRef.current.y,
            lambda,
            delta
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            desiredCamPosRef.current.z,
            lambda,
            delta
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            desiredTargetRef.current.x,
            lambda,
            delta
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            desiredTargetRef.current.y,
            lambda,
            delta
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            desiredTargetRef.current.z,
            lambda,
            delta
          );

          if (
            camera.position.distanceTo(desiredCamPosRef.current) < 0.02 &&
            controls.target.distanceTo(desiredTargetRef.current) < 0.02
          ) {
            camera.position.copy(desiredCamPosRef.current);
            controls.target.copy(desiredTargetRef.current);
            desiredCamPosRef.current = null;
            desiredTargetRef.current = null;
          } else {
            needsMoreFrames = true;
          }
        }

        // Smooth door swing animation when unlocked
        const targetDoorAngle = isUnlockedRef.current ? -Math.PI * 0.44 : 0;
        if (Math.abs(built.doorLeafPivot.rotation.y - targetDoorAngle) > 0.005) {
          built.doorLeafPivot.rotation.y = THREE.MathUtils.damp(
            built.doorLeafPivot.rotation.y,
            targetDoorAngle,
            6.5,
            delta
          );
          needsMoreFrames = true;
        } else {
          built.doorLeafPivot.rotation.y = targetDoorAngle;
        }

        const controlsChanged = controls.update();
        if (controlsChanged && !isSoftwareGl) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);
        updatePinProjections();

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    requestRenderFnRef.current = requestRender;

    const handleControlStart = () => {
      // Cancel scripted transition so manual dragging never fights user
      desiredCamPosRef.current = null;
      desiredTargetRef.current = null;
    };
    const handleControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Raycasting for direct 3D object click/tap (with drag threshold)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 10) return; // user dragged camera

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const objects = built.targets.map((t) => t.object);
      const hits = raycaster.intersectObjects(objects, true);
      if (hits.length > 0) {
        const targetId = hits[0].object.userData.targetId as string | undefined;
        if (targetId) {
          onSelectRef.current(targetId);
        }
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - lastHoverCheck < 60) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        built.targets.map((t) => t.object),
        true
      );
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      const cw = Math.max(300, container.clientWidth);
      const ch = Math.max(260, container.clientHeight);
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      built.dispose();
      envTex.dispose();
      renderer.dispose();
      sceneDataRef.current = null;
      requestRenderFnRef.current = null;
    };
  }, [gameCase.caseId]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[420px] sm:min-h-[500px] lg:min-h-[580px] bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 select-none"
    >
      {/* Isolated WebGL mount node */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center z-20">
          <p className="text-base font-bold mb-2">3D 그래픽 렌더링이 잠시 중단되었습니다</p>
          <p className="text-xs text-slate-300">잠시 후 자동으로 복구되거나 아래 단서 버튼을 눌러 계속 진행할 수 있습니다.</p>
        </div>
      )}

      {/* Projected Interactive 3D Object Pins (zero backdrop-filter over WebGL) */}
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        {pins.map((pin) => {
          if (!pin.visible) return null;
          const isDoor = pin.category === 'door';
          const collected = Boolean(collectedIds[pin.targetId]);

          return (
            <button
              key={pin.targetId}
              type="button"
              onClick={() => onSelectTarget(pin.targetId)}
              style={{
                transform: `translate(${Math.round(pin.x)}px, ${Math.round(pin.y)}px) translate(-50%, -100%)`,
              }}
              className={`pointer-events-auto absolute top-0 left-0 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isDoor
                  ? isUnlocked
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-amber-600 border-amber-400 text-white hover:bg-amber-500'
                  : collected
                  ? 'bg-slate-900/90 border-emerald-400 text-emerald-300'
                  : 'bg-slate-950/90 border-blue-400 text-white hover:bg-blue-700'
              }`}
            >
              {isDoor ? (
                isUnlocked ? (
                  <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                )
              ) : collected ? (
                <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              ) : pin.category === 'device' ? (
                <Smartphone className="w-3.5 h-3.5 shrink-0 text-blue-300" />
              ) : (
                <Search className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              )}
              <span>{pin.label}</span>
              {isDoor && !isUnlocked && <span className="text-amber-200">· 잠금</span>}
              {isDoor && isUnlocked && <span className="text-emerald-100">· 열림</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
