import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createWoodFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c89d72';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = ((row * 7 + col * 13) % 18) - 9;
      ctx.fillStyle = `rgb(${198 + shade}, ${152 + shade}, ${106 + shade})`;
      ctx.fillRect(x, y, 254, plankH - 2);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(110, 70, 35, 0.14)';
      ctx.lineWidth = 1.5;
      for (let g = 8; g < plankH - 6; g += 11) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y + g);
        ctx.bezierCurveTo(
          x + 80,
          y + g + ((row % 2) * 2 - 1) * 3,
          x + 170,
          y + g - ((row % 2) * 2 - 1) * 2,
          x + 250,
          y + g
        );
        ctx.stroke();
      }
    }
  }
  return finalizeColorTexture(canvas, maxAnisotropy, 3, 3);
}

export function createTileFloorTexture(
  maxAnisotropy: number,
  baseHex = '#dde4ee',
  lineHex = '#b7c2d2'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  return finalizeColorTexture(canvas, maxAnisotropy, 4, 4);
}

export function createRugTexture(
  maxAnisotropy: number,
  primaryHex: string,
  stripeHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = stripeHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(30, 30, 452, 452);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let y = 70; y < 440; y += 54) {
    ctx.fillRect(58, y, 396, 12);
  }
  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createScreenTexture(
  maxAnisotropy: number,
  options: {
    bg: string;
    headerBg: string;
    title: string;
    lines: string[];
    accent: string;
    badge?: string;
  }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = options.bg;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = options.headerBg;
  ctx.fillRect(0, 0, 512, 96);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(options.title, 28, 58);

  if (options.badge) {
    ctx.fillStyle = options.accent;
    ctx.fillRect(28, 122, 180, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(options.badge, 44, 150);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '24px sans-serif';
  options.lines.forEach((line, idx) => {
    const y = 212 + idx * 54;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(28, y - 34, 456, 44);
    ctx.fillStyle = idx === 0 ? '#93c5fd' : '#f8fafc';
    ctx.fillText(line, 40, y - 4);
  });

  // Bottom bar indicator
  ctx.fillStyle = options.accent;
  ctx.fillRect(156, 476, 200, 10);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createPosterTexture(
  maxAnisotropy: number,
  options: {
    bg: string;
    border: string;
    heading: string;
    subLines: string[];
  }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = options.bg;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = options.border;
  ctx.lineWidth = 18;
  ctx.strokeRect(20, 20, 472, 472);

  ctx.fillStyle = options.border;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(options.heading, 48, 98);

  ctx.fillStyle = '#1e293b';
  ctx.font = '24px sans-serif';
  options.subLines.forEach((line, i) => {
    ctx.fillText(line, 48, 175 + i * 58);
  });

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
