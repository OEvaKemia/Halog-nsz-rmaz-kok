import * as THREE from 'three';

export interface BottleLabelConfig {
  title: string;
  formula: string;
  subtitle: string;
  accentColor: string;
  hazardFlame?: boolean;
  hazardExclamation?: boolean;
  hazardHealth?: boolean;
}

export function createEpoxyBenchTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  cctx.fillStyle = '#252a32';
  cctx.fillRect(0, 0, size, size);

  // Subtle mineral epoxy resin speckles
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.6 + Math.random() * 1.3;
    const v = 30 + Math.floor(Math.random() * 24);
    cctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 10}, ${0.15 + Math.random() * 0.25})`;
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2);
  map.anisotropy = maxAnisotropy;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#5a5a5a';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 4 + Math.random() * 18;
    const h = 4 + Math.random() * 18;
    const g = 75 + Math.floor(Math.random() * 45);
    rctx.fillStyle = `rgba(${g}, ${g}, ${g}, 0.12)`;
    rctx.fillRect(x, y, w, h);
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createTileWallTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cols = 4;
  const rows = 8;
  const tileW = size / cols;
  const tileH = size / rows;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? tileW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset;
      const y = r * tileH;
      const shade = 244 + Math.floor(Math.random() * 8);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
      ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);

      bctx.fillStyle = '#e5e5e5';
      bctx.fillRect(x + 3, y + 3, tileW - 6, tileH - 6);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 2.2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 2.2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWoodTexture(maxAnisotropy: number, baseHex = '#c79b6b'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const y = Math.random() * size;
    const h = 1 + Math.random() * 4;
    ctx.fillStyle = `rgba(92, 58, 28, ${0.05 + Math.random() * 0.1})`;
    ctx.fillRect(0, y, size, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawHazardDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  symbol: 'exclamation' | 'health' | 'corrosive'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#dc2626';
  ctx.strokeRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (symbol === 'exclamation') {
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('!', 0, 2);
  } else if (symbol === 'health') {
    ctx.beginPath();
    ctx.arc(0, -7, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-5, -1, 10, 12);
  } else {
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('GHS', 0, 1);
  }
  ctx.restore();
}

export function createChemicalLabelTexture(
  config: BottleLabelConfig,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Clean laboratory paper stock
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Top color accent band
  ctx.fillStyle = config.accentColor;
  ctx.fillRect(10, 10, width - 20, 24);

  // Chemical name
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(config.title, 34, 96);

  // Formula
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 38px "JetBrains Mono", monospace';
  ctx.fillText(config.formula, 34, 154);

  // Subtitle / molar mass / concentration
  ctx.fillStyle = '#475569';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(config.subtitle, 34, 206);

  // Bottom fine lab note
  ctx.fillStyle = '#64748b';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('ANALITIKAI TISZTASÁG · ZÁRT ÜVEG', 34, 276);

  if (config.hazardHealth) {
    drawHazardDiamond(ctx, 430, 118, 28, 'health');
  }
  if (config.hazardExclamation) {
    drawHazardDiamond(ctx, 430, 205, 28, 'exclamation');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBeakerGraduationTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  // Crisp white ceramic-enamel beaker markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3;

  // Vertical spine line
  ctx.beginPath();
  ctx.moveTo(220, 40);
  ctx.lineTo(220, 224);
  ctx.stroke();

  const marks = [
    { y: 60, label: '150 ml', major: true },
    { y: 95, label: '', major: false },
    { y: 130, label: '100', major: true },
    { y: 165, label: '', major: false },
    { y: 200, label: '50', major: true },
  ];

  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (const m of marks) {
    ctx.beginPath();
    ctx.moveTo(220, m.y);
    ctx.lineTo(m.major ? 255 : 238, m.y);
    ctx.stroke();
    if (m.label) {
      ctx.fillText(m.label, 265, m.y);
    }
  }

  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BORO 3.3', 130, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSamplePlateLabelTexture(
  label: string,
  sublabel: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, width - 12, height - 12);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, width / 2, 74);

  ctx.fillStyle = '#475569';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillText(sublabel, width / 2, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
