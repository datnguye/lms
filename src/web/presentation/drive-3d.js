import * as THREE from '../vendor/three/three.module.js';
import { register3d } from './drive-page.js';

/** The 3D course and car for Thi sa hình tự động (decision 0012): built from course.json once per visit, drawn every frame, disposed on leaving. */

const PAINT = 0xf4efe6;
const YELLOW = 0xf0c419;
const ASPHALT = 0x4a4542;
const TUBE = 0x161616;
const KERB_RED = 0xd2211e;
const KERB_WHITE = 0xf2f2ee;
const KERB_STEP = 1.5;
const KERB_OFFSET = 0.195;
const RUN_BRIDGE = 9;
const CORNER = 0.3;
const PATCH = 6;
const BEND = 0.02;
const WARNING = { pedestrian: 'ped', slopeUp: 'up', slopeDown: 'down', junction: 'cross', signals: 'lights', railNoBarrier: 'rail' };
const KIND = { stop: 'stop', straight: 'straight', parking: 'parking', railCross: 'crossbuck', gearUp: 'aux', gearDown: 'aux', gearEnd: 'aux' };
const PLATE = { gearUp: ['Bắt đầu tăng số', 'tăng tốc độ'], gearDown: ['Bắt đầu giảm số', 'giảm tốc độ'], gearEnd: ['Kết thúc giảm số', 'giảm tốc độ'] };
const LIGHT_ON = { red: 0xff3b2f, amber: 0xf0b43c, green: 0x3cc46b };
const LIGHT_OFF = { red: 0x331111, amber: 0x332611, green: 0x113319 };

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stdMat = (color, roughness = 0.9, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const inRect = ([x, y], [a, b, c, e], pad = 0) => x >= a - pad && x <= c + pad && y >= b - pad && y <= e + pad;

/** The view, or null when the browser gives no WebGL 2 context now (the page then draws 2D). */
function createView({ course, roads, height, side }) {
  const surface = document.createElement('canvas');
  const context = surface.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas: surface, context });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
  const mirrorCam = new THREE.PerspectiveCamera(40, 2, 0.1, 300);
  const scene = new THREE.Scene();
  const flat = new Set();
  const textures = new Map();
  const half = course.lanes.width / 2;

  const canvasTex = (w, h, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = aniso;
    return texture;
  };
  const speckleTex = (size, base, spots, seed) => {
    const rnd = seeded(seed);
    const texture = canvasTex(size, size, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, size, size);
      for (const [color, n, rmax, alpha] of spots) {
        g.fillStyle = color;
        for (let i = 0; i < n; i += 1) {
          const x = rnd() * size;
          const y = rnd() * size;
          const r = rnd() * rmax + 0.5;
          g.globalAlpha = alpha * (0.4 + rnd() * 0.6);
          for (const [ox, oy] of [[0, 0], [-size, 0], [0, -size], [-size, -size]]) {
            g.beginPath();
            g.arc(x + ox, y + oy, r, 0, 7);
            g.fill();
          }
        }
      }
      g.globalAlpha = 1;
    });
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const asphaltTex = () => {
    if (!textures.has('asphalt')) textures.set('asphalt', speckleTex(512, '#4d4a47', [['#3c3937', 90, 60, 0.18], ['#5b5753', 70, 50, 0.14], ['#36332f', 5200, 1.4, 0.55], ['#67625d', 4200, 1.3, 0.5], ['#7d7872', 700, 0.9, 0.6]], 11));
    return textures.get('asphalt');
  };
  const asphaltMat = (w = 4, d = 4) => {
    const texture = asphaltTex().clone();
    texture.needsUpdate = true;
    texture.repeat.set(w / 4, d / 4);
    return stdMat(0xffffff, 0.92, 0, { map: texture });
  };
  const box = (w, h, d, color, x, y, z, ry = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), color === ASPHALT ? asphaltMat(w, d) : stdMat(color, color === PAINT ? 0.6 : 0.85));
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    return mesh;
  };
  const paintLine = ([x1, y1, x2, y2], width, color = PAINT) => {
    const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2];
    return box(Math.max(width, Math.abs(x2 - x1)), 0.02, Math.max(width, Math.abs(y2 - y1)), color, x, height(x, y) + 0.03, y);
  };
  const paintRect = ([a, b, c, e]) => paintLine([a, b, c, e], 0);
  const strip = (x1, y1, x2, y2, color, h) => {
    const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2];
    return box(Math.max(0.1, Math.abs(x2 - x1)), h, Math.max(0.1, Math.abs(y2 - y1)), color, x, height(x, y) + h / 2 + 0.02, y);
  };
  const ribbon = (pts, offset, width, lift, color, material) => {
    const pos = [];
    const idx = [];
    const uv = [];
    let dist = 0;
    const at = (v, i) => (Array.isArray(v) ? v[i] : v);
    const norm = (p, q) => {
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l];
    };
    pts.forEach((p, i) => {
      const n1 = norm(pts[Math.max(0, i - 1)], pts[Math.max(1, i)]);
      const n2 = norm(pts[Math.min(pts.length - 2, i)], pts[Math.min(pts.length - 1, i + 1)]);
      let mx = n1[0] + n2[0];
      let my = n1[1] + n2[1];
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      const k = Math.min(3, 1 / Math.max(0.33, mx * n1[0] + my * n1[1]));
      if (i) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      for (const s of [-1, 1]) {
        const o = (at(offset, i) + (s * at(width, i)) / 2) * k;
        const x = p[0] + mx * o;
        const y = p[1] + my * o;
        pos.push(x, height(x, y) + lift, y);
        uv.push((((s + 1) / 2) * at(width, i)) / 4, dist / 4);
      }
      if (i) {
        const j = i * 2;
        idx.push(j - 2, j - 1, j, j - 1, j + 1, j);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();
    const normals = geometry.attributes.normal;
    for (let i = 0; i < normals.count; i += 1) if (Math.abs(normals.getY(i)) < 0.9) normals.setXYZ(i, 0, 1, 0);
    return new THREE.Mesh(geometry, material ?? stdMat(color, 0.7, 0, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  };
  const lengthUv = (mesh, pts, every) => {
    const uv = [];
    let dist = 0;
    pts.forEach((p, i) => {
      if (i) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      uv.push(dist / every, 0, dist / every, 1);
    });
    mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  };
  const pixelTex = (draw) => {
    const texture = canvasTex(2, 1, draw);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.generateMipmaps = false;
    return texture;
  };
  const stripeRibbon = (mesh, pts) => {
    lengthUv(mesh, pts, 3);
    mesh.material.map = pixelTex((g) => {
      g.fillStyle = '#d2211e';
      g.fillRect(0, 0, 1, 1);
      g.fillStyle = '#f2f2ee';
      g.fillRect(1, 0, 1, 1);
    });
    mesh.material.needsUpdate = true;
    return mesh;
  };
  const dashRibbon = (mesh, pts) => {
    lengthUv(mesh, pts, 6);
    Object.assign(mesh.material, { map: pixelTex((g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1, 1); }), alphaTest: 0.5, needsUpdate: true });
    return mesh;
  };
  const sprite = (texture, w, h, x, y, z) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    s.scale.set(w, h, 1);
    s.position.set(x, y, z);
    return s;
  };
  const label = (text, x, y, h = 3.2) => {
    const texture = canvasTex(128, 128, (g) => {
      g.fillStyle = '#1d1917';
      g.beginPath();
      g.arc(64, 64, 60, 0, 7);
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = '#e08a7a';
      g.stroke();
      g.fillStyle = '#f1e8dc';
      g.font = '800 64px Montserrat, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 64, 68);
    });
    const group = new THREE.Group();
    group.add(sprite(texture, 1.6, 1.6, x, h, y), box(0.08, h - 0.8, 0.08, 0x8a8a8a, x, (h - 0.8) / 2, y));
    return group;
  };
  const roadText = (text, [x, y], size, deg) => {
    const texture = canvasTex(512, 128, (g) => {
      g.fillStyle = '#f4efe6';
      g.font = '900 96px Montserrat, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 256, 68, 496);
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 4, size), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = (deg * Math.PI) / 180;
    mesh.position.set(x, height(x, y) + 0.04, y);
    return mesh;
  };

  function drawSign(g, kind, text) {
    const tri = (inner) => {
      g.fillStyle = '#d8231a';
      g.beginPath();
      g.moveTo(64, 6);
      g.lineTo(124, 116);
      g.lineTo(4, 116);
      g.closePath();
      g.fill();
      g.fillStyle = '#f6c90e';
      g.beginPath();
      g.moveTo(64, 26);
      g.lineTo(108, 106);
      g.lineTo(20, 106);
      g.closePath();
      g.fill();
      g.fillStyle = '#111';
      g.strokeStyle = '#111';
      g.lineWidth = 5;
      inner();
    };
    if (kind === 'stop') {
      g.fillStyle = '#d8231a';
      g.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60);
      }
      g.fill();
      g.fillStyle = '#fff';
      g.font = '900 34px sans-serif';
      g.textAlign = 'center';
      g.fillText('STOP', 64, 76);
    }
    if (kind === 'ped') tri(() => { g.beginPath(); g.arc(64, 52, 6, 0, 7); g.fill(); g.beginPath(); g.moveTo(64, 60); g.lineTo(62, 82); g.lineTo(52, 100); g.moveTo(62, 82); g.lineTo(74, 100); g.moveTo(52, 70); g.lineTo(76, 72); g.stroke(); });
    if (kind === 'up' || kind === 'down') tri(() => { g.beginPath(); g.moveTo(30, 100); g.lineTo(98, kind === 'up' ? 60 : 100); g.lineTo(98, 100); g.closePath(); g.fill(); g.font = '800 20px sans-serif'; g.textAlign = 'center'; g.fillText('10%', 64, 72); });
    if (kind === 'cross') tri(() => { g.fillRect(58, 46, 12, 56); g.fillRect(36, 68, 56, 12); });
    if (kind === 'lights') tri(() => { g.fillRect(52, 44, 24, 58); ['#d8231a', '#f6c90e', '#2c9a4a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(64, 54 + i * 18, 6, 0, 7); g.fill(); }); });
    if (kind === 'rail') tri(() => { g.fillRect(36, 92, 56, 6); g.fillRect(46, 60, 40, 30); g.fillRect(40, 70, 10, 20); g.beginPath(); g.arc(54, 94, 5, 0, 7); g.arc(78, 94, 5, 0, 7); g.fill(); });
    if (kind === 'straight') { g.fillStyle = '#1f5fb0'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 20); g.lineTo(92, 56); g.lineTo(74, 56); g.lineTo(74, 104); g.lineTo(54, 104); g.lineTo(54, 56); g.lineTo(36, 56); g.closePath(); g.fill(); }
    if (kind === 'parking') { g.fillStyle = '#1f5fb0'; g.fillRect(6, 6, 116, 116); g.fillStyle = '#fff'; g.font = '900 90px sans-serif'; g.textAlign = 'center'; g.fillText('P', 64, 98); }
    if (kind === 'crossbuck') { g.translate(64, 64); for (const r of [0.6, -0.6]) { g.save(); g.rotate(r); g.fillStyle = '#d8231a'; g.fillRect(-62, -11, 124, 22); g.fillStyle = '#fff'; for (let i = -3; i <= 3; i += 2) g.fillRect(i * 16 - 8, -11, 16, 22); g.restore(); } }
    if (kind === 'aux') { g.fillStyle = '#1f5fb0'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.font = '800 30px Montserrat, sans-serif'; g.textAlign = 'center'; g.fillText(text[0], 128, 54); g.fillText(text[1], 128, 94); }
  }
  const signPost = ({ x, y, kind }) => {
    const drawn = WARNING[kind] ?? KIND[kind];
    const wide = drawn === 'aux';
    const texture = canvasTex(wide ? 256 : 128, 128, (g) => drawSign(g, drawn, PLATE[kind]));
    const group = new THREE.Group();
    group.add(sprite(texture, wide ? 1.8 : 0.9, 0.9, x, height(x, y) + 2.2, y), box(0.07, 1.8, 0.07, 0x8a8a8a, x, height(x, y) + 0.9, y));
    return group;
  };

  function sky() {
    const texture = canvasTex(1024, 512, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 512);
      [[0, '#3f78c4'], [0.32, '#7fb0e6'], [0.49, '#d6e6f2'], [0.5, '#a9b6a4'], [0.56, '#6c7f5c'], [1, '#3c4a33']].forEach(([at, c]) => gr.addColorStop(at, c));
      g.fillStyle = gr;
      g.fillRect(0, 0, 1024, 512);
      const sun = g.createRadialGradient(330, 120, 0, 330, 120, 90);
      sun.addColorStop(0, 'rgba(255,252,236,1)');
      sun.addColorStop(0.15, 'rgba(255,246,214,.9)');
      sun.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = sun;
      g.fillRect(200, 0, 260, 260);
      const rnd = seeded(3);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 26; i += 1) {
        const x = rnd() * 1024;
        const y = 120 + rnd() * 110;
        for (let k = 0; k < 7; k += 1) {
          g.beginPath();
          g.ellipse(x + k * 14 - 40, y + Math.sin(k) * 5, 26 + rnd() * 24, 9 + rnd() * 7, 0, 0, 7);
          g.fill();
        }
      }
    });
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  }

  const smoothShape = (pts) => {
    const shape = new THREE.Shape();
    shape.moveTo(...pts[0]);
    for (const p of pts.slice(1)) {
      if (p.length === 4) shape.quadraticCurveTo(...p);
      else shape.lineTo(...p);
    }
    return shape;
  };
  const shell = (pts, depth, bevel, mat) => {
    const geometry = new THREE.ExtrudeGeometry(smoothShape(pts), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 18 });
    geometry.translate(0, 0, -depth / 2);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, mat);
  };

  const car = new THREE.Group();
  const parts = {};
  function buildCar() {
    const { number, wheelbase, track } = course.car;
    const silver = new THREE.MeshPhysicalMaterial({ color: 0xb4b9bf, metalness: 0.6, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 1 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x101a22, metalness: 0.2, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
    const black = stdMat(0x161616, 0.55);
    const body = shell([[-2.0, 0.36], [-1.62, 0.36], [-1.6, 0.62, -1.3, 0.64], [-1.0, 0.62, -0.98, 0.36], [0.98, 0.36], [1.0, 0.62, 1.3, 0.64], [1.6, 0.62, 1.62, 0.36], [2.04, 0.36], [2.12, 0.4, 2.13, 0.52], [2.13, 0.64], [2.1, 0.76, 1.9, 0.8], [1.1, 0.92], [-1.6, 0.96], [-2.02, 0.94, -2.08, 0.84], [-2.12, 0.6], [-2.11, 0.4, -2.0, 0.36]], 1.58, 0.06, silver);
    const glass = shell([[-1.55, 0.97], [0.95, 0.95], [0.55, 1.18, 0.28, 1.36], [-0.85, 1.4], [-1.25, 1.3, -1.55, 0.97]], 1.34, 0.06, glassMat);
    const roof = shell([[0.26, 1.37], [-0.84, 1.41], [-0.84, 1.45], [0.26, 1.42]], 1.26, 0.06, silver);
    const add = (geometry, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      car.add(mesh);
      return mesh;
    };
    add(new THREE.BoxGeometry(0.06, 0.2, 1.1), black, 2.18, 0.48, 0);
    add(new THREE.BoxGeometry(0.05, 0.07, 0.6), black, 2.18, 0.68, 0);
    for (const z of [-0.84, 0.84]) add(new THREE.BoxGeometry(2.0, 0.08, 0.04), black, 0, 0.37, z);
    parts.outside = [];
    for (const z of [-0.62, 0.62]) {
      const s = Math.sign(z);
      add(new THREE.BoxGeometry(0.08, 0.1, 0.36), stdMat(0xfff6d8, 0.1, 0, { emissive: 0xfff2cc, emissiveIntensity: 0.6 }), 2.1, 0.72, z, 0, s * 0.35, -0.25);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }), 2.18, 0.44, z * 1.1, 0, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.05, 0.1, 0.34), stdMat(0xb01818, 0.2, 0, { emissive: 0x7a0c0c, emissiveIntensity: 0.5 }), -2.16, 0.78, z);
      const mirror = add(new THREE.SphereGeometry(0.11, 14, 10), silver, 0.92, 1.0, s * 0.9);
      mirror.scale.set(1, 0.75, 1.3);
      parts.outside.push(mirror);
      add(new THREE.BoxGeometry(0.02, 0.5, 0.01), black, 0.15, 0.68, s * 0.86);
      add(new THREE.BoxGeometry(0.02, 0.5, 0.01), black, -0.9, 0.68, s * 0.86);
      add(new THREE.BoxGeometry(0.15, 0.03, 0.02), stdMat(0x9aa0a6, 0.3, 0.8), 0.32, 0.86, s * 0.87);
      add(new THREE.BoxGeometry(0.15, 0.03, 0.02), stdMat(0x9aa0a6, 0.3, 0.8), -0.72, 0.86, s * 0.87);
    }
    const plate = canvasTex(256, 64, (g) => { g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60); g.fillStyle = '#111'; g.font = '800 40px sans-serif'; g.textAlign = 'center'; g.fillText(`SH-${number}`, 128, 46); });
    for (const x of [2.215, -2.19]) add(new THREE.PlaneGeometry(0.46, 0.12), new THREE.MeshBasicMaterial({ map: plate }), x, 0.5, 0, 0, x > 0 ? Math.PI / 2 : -Math.PI / 2);
    const hood = canvasTex(256, 256, (g) => { g.strokeStyle = '#2b55c9'; g.lineWidth = 16; g.beginPath(); g.ellipse(128, 128, 112, 80, 0, 0, 7); g.stroke(); g.fillStyle = '#2b55c9'; g.font = '900 120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(number), 128, 136); });
    add(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: hood, transparent: true }), 1.5, 0.94, 0).rotation.set(-Math.PI / 2, 0.13, -Math.PI / 2, 'YXZ');
    const signTex = canvasTex(512, 128, (g) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, 512, 128); [['#d8231a', 0], ['#f0c419', 1], ['#1f5fb0', 2]].forEach(([c, i]) => { g.fillStyle = c; g.fillRect(0, 22 + i * 30, 60, 26); g.fillRect(452, 22 + i * 30, 60, 26); }); g.fillStyle = '#1f3f9a'; g.font = '900 60px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('XE SÁT HẠCH', 256, 68, 370); });
    const signMat = stdMat(0xfafafa, 0.4);
    const roofSign = add(new THREE.BoxGeometry(0.16, 0.24, 1.15), [new THREE.MeshBasicMaterial({ map: signTex }), new THREE.MeshBasicMaterial({ map: signTex }), signMat, signMat, signMat, signMat], -0.3, 1.6, 0);
    const caps = [];
    const beacons = [0x2f6cf0, 0xf2a41c, 0xe0281c].map((c, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: c });
      caps.push(add(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat, -0.3, 1.855, -0.35 + i * 0.35));
      return add(new THREE.CylinderGeometry(0.07, 0.08, 0.13, 16), mat, -0.3, 1.79, -0.35 + i * 0.35);
    });
    car.add(body, glass, roof);
    Object.assign(parts, { see: [body, roof], upper: [glass, roof, roofSign, ...beacons, ...caps], red: beacons[2].material, yellow: beacons[1].material });
    parts.wheels = [[wheelbase / 2, -track / 2], [wheelbase / 2, track / 2], [-wheelbase / 2, -track / 2], [-wheelbase / 2, track / 2]].map(([x, z]) => {
      const holder = new THREE.Group();
      holder.position.set(x, 0.31, z);
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.09, 16, 40), stdMat(0x1b1b1b, 0.88));
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.17, 32), stdMat(0xcfd3d7, 0.25, 0.9));
      rim.rotation.x = Math.PI / 2;
      const spokes = new THREE.Group();
      for (let i = 0; i < 5; i += 1) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.02), black);
        spoke.position.set(0, 0, Math.sign(z) * 0.09);
        spoke.rotation.z = (i * Math.PI * 2) / 5;
        spokes.add(spoke);
      }
      holder.add(tyre, rim, spokes);
      car.add(holder);
      return holder;
    });
    parts.tyres = parts.wheels.map((holder) => holder.children[0]);
    parts.outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[2.2, -0.85], [2.2, 0.85], [-2.2, 0.85], [-2.2, -0.85]].map(([x, z]) => new THREE.Vector3(x, 1.05, z))), new THREE.LineBasicMaterial({ color: 0xffffff }));
    car.add(parts.outline);
  }

  const kerb = (x1, y1, x2, y2) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / KERB_STEP));
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      scene.add(box(Math.abs(x2 - x1) / n || 0.3, 0.15, Math.abs(y2 - y1) / n || 0.3, i % 2 ? KERB_WHITE : KERB_RED, x1 + (x2 - x1) * t, 0.075, y1 + (y2 - y1) * t));
    }
  };
  const runs = (n, state, bridges = () => true) => {
    const out = [];
    let cur = [];
    let miss = 0;
    for (let i = 0; i < n; i += 1) {
      const st = state(i);
      if (st === 'keep') {
        if (miss > RUN_BRIDGE || (miss && !bridges(cur.at(-1), i))) {
          if (cur.length > 1) out.push(cur);
          cur = [];
        }
        cur.push(i);
        miss = 0;
      } else miss = st === 'hard' ? 99 : miss + 1;
    }
    if (cur.length > 1) out.push(cur);
    return out;
  };
  const inOpen = (q, pad) => course.open.some((r) => inRect(q, r, pad));

  function buildRoads(asphalt) {
    roads.forEach(({ pts, ext }, road) => {
      const branch = road > 0;
      const normal = (i) => {
        const q = pts[Math.min(i + 1, pts.length - 1)];
        const r = pts[Math.max(i - 1, 0)];
        const l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1;
        return [-(q[1] - r[1]) / l, (q[0] - r[0]) / l];
      };
      const heading = (i) => Math.atan2(pts[Math.min(i + 1, pts.length - 1)][1] - pts[Math.max(i - 1, 0)][1], pts[Math.min(i + 1, pts.length - 1)][0] - pts[Math.max(i - 1, 0)][0]);
      const turnAt = (i) => {
        const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
        const b = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
        return { a, b, turn: Math.atan2(Math.sin(b - a), Math.cos(b - a)) };
      };
      const folds = (i, o) => {
        const n = normal(i);
        const q = [pts[i][0] + n[0] * o, pts[i][1] + n[1] * o];
        for (let k = Math.max(1, i - 24); k < Math.min(pts.length, i + 24); k += 1) {
          const [a, b] = [pts[k - 1], pts[k]];
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
          if (Math.hypot(a[0] + dx * t - q[0], a[1] + dy * t - q[1]) < Math.abs(o) - 0.15) return true;
        }
        return false;
      };
      for (let i = PATCH; i < pts.length - PATCH; i += 1) {
        const { a, b, turn } = turnAt(i);
        if (Math.abs(turn) < CORNER) continue;
        const o = turn < 0 ? -(half + ext[i]) : half;
        const at = (k, dir) => [pts[k][0] - Math.sin(dir) * o, pts[k][1] + Math.cos(dir) * o];
        const k = 1 / (1 + Math.cos(turn));
        const m = [pts[i][0] + (at(i, a)[0] + at(i, b)[0] - 2 * pts[i][0]) * k, pts[i][1] + (at(i, a)[1] + at(i, b)[1] - 2 * pts[i][1]) * k];
        const ring = [pts[i - PATCH], at(i - PATCH, a), m, at(i + PATCH, b), pts[i + PATCH], pts[i]];
        const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, -y))));
        const p = geometry.attributes.position;
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, j) => [p.getX(j) / 4, -p.getY(j) / 4]).flat(), 2));
        const patch = new THREE.Mesh(geometry, asphalt);
        patch.rotation.x = -Math.PI / 2;
        patch.position.y = 0.003;
        flat.add(patch);
        scene.add(patch);
      }
      for (const s of [-1, 1]) {
        for (const run of runs(pts.length, (i) => (folds(i, s < 0 ? -(half + ext[i]) : half) ? 'soft' : 'keep'))) {
          const surface = ribbon(run.map((i) => pts[i]), run.map((i) => (s < 0 ? -(half + ext[i]) / 2 : half / 2)), run.map((i) => (s < 0 ? half + ext[i] : half)), branch ? -0.004 : 0, ASPHALT, asphalt);
          const sp = surface.geometry.attributes.position;
          surface.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: sp.count }, (_, k) => [sp.getX(k) / 4, sp.getZ(k) / 4]).flat(), 2));
          flat.add(surface);
          scene.add(surface);
        }
      }
      const bends = pts.map((_, i) => i > 0 && i < pts.length - 1 && Math.abs(turnAt(i).turn) > BEND);
      const firstEnd = bends.findIndex((bend, i) => bend && !bends[i + 1]);
      const lastEnd = bends.findLastIndex((bend) => bend);
      const gore = (i) => branch && (i <= firstEnd || i > lastEnd);
      for (const [s, w] of [[-1, half], [-1, half + KERB_OFFSET], [1, half], [1, half + KERB_OFFSET]]) {
        const off = pts.map((_, i) => (s < 0 ? -(w + ext[i]) : w));
        const state = (i) => {
          const n = normal(i);
          const q = [pts[i][0] + n[0] * off[i], pts[i][1] + n[1] * off[i]];
          if (inOpen(q, 0.3) || (s > 0 && gore(i))) return 'hard';
          return side(...q) < half - 0.07 ? 'soft' : 'keep';
        };
        const straight = (a, b) => Math.abs(Math.atan2(Math.sin(heading(b) - heading(a)), Math.cos(heading(b) - heading(a)))) < CORNER;
        for (const run of runs(pts.length, state, straight)) {
          const rp = run.map((i) => pts[i]);
          const ro = run.map((i) => off[i]);
          scene.add(w === half ? ribbon(rp, ro, course.lanes.line, 0.02, PAINT) : stripeRibbon(ribbon(rp, ro, 0.3, 0.15, 0xffffff), rp));
        }
      }
      for (const run of runs(pts.length, (i) => (ext[i] > course.lanes.width * 0.9 && !inOpen(pts[i], 0) ? 'keep' : 'hard'))) {
        const rp = run.map((i) => pts[i]);
        scene.add(dashRibbon(ribbon(rp, -half, 0.12, 0.02, PAINT), rp));
      }
    });
  }

  function buildParking() {
    const bayMarks = (e, i) => {
      const [p, q, r, t] = e.bays[i];
      scene.add(strip(p, q, p, t, YELLOW, 0.02), strip(r, q, r, t, YELLOW, 0.02), strip(p, t, r, t, YELLOW, 0.02), strip(...e.lines.park[i], YELLOW, 0.02));
    };
    for (const e of course.exercises.filter((x) => x.bays)) {
      if (e.backup) {
        const [a, b, c, d] = e.backup;
        scene.add(box(c - a, 0.01, d - b, ASPHALT, (a + c) / 2, 0.008, (b + d) / 2));
        kerb(a, b - 0.2, c, b - 0.2);
        kerb(a - 0.2, b, a - 0.2, d - course.lanes.width);
        kerb(c + 0.2, b, c + 0.2, d - course.lanes.width);
        let edge = a;
        e.bays.forEach(([p, , r, t], i) => {
          scene.add(box(r - p, 0.01, t - d, ASPHALT, (p + r) / 2, 0.009, (d + t) / 2));
          bayMarks(e, i);
          kerb(edge, d + 0.2, p - 0.2, d + 0.2);
          edge = r + 0.2;
          kerb(p - 0.2, d, p - 0.2, t + 0.2);
          kerb(r + 0.2, d, r + 0.2, t + 0.2);
          kerb(p - 0.2, t + 0.2, r + 0.2, t + 0.2);
        });
        kerb(edge, d + 0.2, c + 0.2, d + 0.2);
      } else {
        e.pockets.forEach(([a, b, c, d], i) => {
          scene.add(box(c - a, 0.01, d - b, ASPHALT, (a + c) / 2, 0.008, (b + d) / 2));
          bayMarks(e, i);
          kerb(a - 0.2, b, a - 0.2, d + 0.2);
          kerb(c + 0.2, b, c + 0.2, d + 0.2);
          kerb(a - 0.2, d + 0.2, c + 0.2, d + 0.2);
        });
      }
      for (const [x1, y1, x2, y2] of e.tubes) scene.add(strip(x1, y1, x2, y2, TUBE, 0.08));
    }
  }

  function buildMarkings() {
    for (const e of course.exercises) {
      const { lines } = e;
      if (lines.start && e.yellow) scene.add(paintLine(lines.start, 0.3, YELLOW));
      if (lines.start && e.no === course.order[0]) scene.add(paintLine(lines.start, 0.2));
      for (const line of [...(lines.stop ?? []), lines.finish, lines.exit].filter(Boolean)) scene.add(paintLine(line, 0.2));
      for (const line of lines.track ?? []) scene.add(paintLine(line, 0.08));
      for (const r of e.crosswalk ?? []) scene.add(paintRect(r));
      if (e.box) {
        const [a, b, c, d] = e.box;
        scene.add(box(course.lanes.width + 0.5, 0.01, course.lanes.width + 0.5, ASPHALT, (a + c) / 2, 0.012, (b + d) / 2));
      }
      if (e.rails) {
        const [[x1, y1, x2], [, y2]] = e.rails;
        const [da, db, dc, dd] = e.deck;
        for (let x = x1; x <= x2; x += 0.6) if (x < da || x > dc) scene.add(box(0.24, 0.08, Math.abs(y2 - y1) + 1, 0x5e4a38, x, 0.04, (y1 + y2) / 2));
        scene.add(box(dc - da, 0.012, dd - db, 0x9d968c, (da + dc) / 2, 0.012, (db + dd) / 2));
        for (const [rx1, ry, rx2] of e.rails) scene.add(box(rx2 - rx1, 0.06, 0.07, 0xb9b3ab, (rx1 + rx2) / 2, 0.05, ry));
      }
    }
    for (const { text, at, size, deg } of course.texts) scene.add(roadText(text, at, size, deg));
    for (const sign of course.signs) scene.add(signPost(sign));
  }

  const lights = [];
  function buildScenery() {
    for (const { at: [x, y], face: [fx, fy] } of course.exercises.flatMap((e) => e.lights ?? [])) {
      scene.add(box(0.15, 3.2, 0.15, 0x333333, x, 1.6, y), box(0.4, 1.4, 0.4, 0x222222, x, 3.4, y));
      lights.push(['red', 'amber', 'green'].map((colour, i) => {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15), new THREE.MeshBasicMaterial({ color: LIGHT_OFF[colour] }));
        bulb.position.set(x + fx * 0.22, 3.85 - i * 0.42, y + fy * 0.22);
        scene.add(bulb);
        return [colour, bulb];
      }));
    }
    const facade = canvasTex(512, 128, (g) => { g.fillStyle = '#ddd2c2'; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 12; i += 1) { g.fillStyle = '#2c3a46'; g.fillRect(14 + i * 42, 30, 26, 34); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(14 + i * 42, 30, 26, 6); } g.fillStyle = '#b9ab98'; g.fillRect(0, 100, 512, 28); g.fillStyle = '#8c2a22'; g.fillRect(230, 72, 52, 56); g.fillStyle = '#1f3f9a'; g.fillRect(150, 6, 212, 18); g.fillStyle = '#fff'; g.font = '800 13px Montserrat, sans-serif'; g.textAlign = 'center'; g.fillText('TRUNG TÂM SÁT HẠCH', 256, 20); });
    const wall = stdMat(0xffffff, 0.85, 0, { map: facade });
    const plain = stdMat(0xd8ccbb, 0.9);
    for (const { at: [x, y], size: [w, d, h] } of course.scenery.buildings) {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [plain, plain, plain, plain, wall, wall]);
      hall.position.set(x, h / 2, y);
      scene.add(hall, box(w + 1, 0.4, d + 1, 0x8c2a22, x, h + 0.2, y));
    }
    const leaf = [0x3d6b2f, 0x4a7a36, 0x335d29].map((c) => stdMat(c, 0.95, 0, { flatShading: true }));
    const bark = stdMat(0x5c4128, 0.95);
    course.scenery.trees.forEach(([x, y], n) => {
      const rnd = seeded(n + 1);
      const k = 0.85 + rnd() * 0.4;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * k, 0.26 * k, 2.4 * k, 8), bark);
      trunk.position.set(x, 1.2 * k, y);
      scene.add(trunk);
      for (let i = 0; i < 4; i += 1) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry((1.3 + rnd() * 0.8) * k, 1), leaf[i % 3]);
        crown.position.set(x + (rnd() - 0.5) * 1.6 * k, (2.9 + rnd() * 1.3) * k, y + (rnd() - 0.5) * 1.6 * k);
        crown.rotation.set(rnd() * 3, rnd() * 3, 0);
        scene.add(crown);
      }
    });
    for (const e of course.exercises) scene.add(label(String(e.no), e.mark[0], e.mark[1]));
  }

  const skyTexture = sky();
  scene.background = skyTexture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(skyTexture).texture;
  scene.environment = environment;
  pmrem.dispose();
  const [W, H] = course.size;
  scene.fog = new THREE.Fog(0xc9dbe8, 110, 330);
  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x4a5a3a, 0.55));
  const sun = new THREE.DirectionalLight(0xfff3df, 2.6);
  sun.castShadow = true;
  const shadow = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
  sun.shadow.mapSize.set(shadow, shadow);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 200 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const grass = speckleTex(512, '#537c3d', [['#4c7438', 160, 46, 0.25], ['#6f9a52', 140, 40, 0.22], ['#3f6530', 6000, 1.6, 0.5], ['#7aa65a', 5000, 1.4, 0.45], ['#8aa860', 600, 2.2, 0.35]], 5);
  grass.repeat.set(75, 62.5);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 500), stdMat(0xffffff, 1, 0, { map: grass }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(W / 2, -0.02, H / 2);
  scene.add(ground);
  buildRoads(stdMat(0xffffff, 0.92, 0, { map: asphaltTex(), side: THREE.DoubleSide }));
  buildParking();
  buildMarkings();
  buildScenery();
  buildCar();
  scene.add(car);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (!Array.isArray(o.material)) o.material.side = THREE.DoubleSide;
    const thin = o.geometry.type === 'PlaneGeometry' || (o.geometry.parameters?.height ?? 1) < 0.05;
    o.receiveShadow = true;
    o.castShadow = !thin && !flat.has(o);
  });
  const guides = ['#f0c419', '#f0c419', '#4cc3e8', '#4cc3e8'].map((color, i) => {
    const line = new THREE.Line(new THREE.BufferGeometry(), i < 2 ? new THREE.LineBasicMaterial({ color }) : new THREE.LineDashedMaterial({ color, dashSize: 0.4, gapSize: 0.3 }));
    scene.add(line);
    return line;
  });
  const mark = new THREE.Group();
  const markMat = new THREE.MeshBasicMaterial({ color: 0xffd21f });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.7, 40), new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthTest: false }));
  ring.rotation.x = -Math.PI / 2;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), markMat);
  pin.position.y = 0.8;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), markMat);
  head.position.y = 1.7;
  mark.add(ring, pin, head);
  mark.renderOrder = 5;
  scene.add(mark);

  let seeMode = null;
  const size = { w: 0, h: 0 };

  function renderMirrors(at, w, h) {
    const box2d = renderer.domElement.getBoundingClientRect();
    const spots = [['m-rear', [0.2, 0, 1.3], [-12, 0, 0.2], 38, true], ['m-left', [0.9, -1.0, 1.05], [-10, -3.0, -1.2], 34, false], ['m-right', [0.9, 1.0, 1.05], [-10, 3.0, -1.2], 34, false]];
    renderer.setScissorTest(true);
    for (const [id, pos, look, fov, hideCar] of spots) {
      const el = document.getElementById(id);
      if (!el?.offsetWidth) continue;
      const b = el.getBoundingClientRect();
      const vx = b.left - box2d.left;
      const vy = box2d.bottom - b.bottom;
      mirrorCam.fov = fov;
      mirrorCam.aspect = b.width / b.height;
      mirrorCam.position.set(...at(pos));
      mirrorCam.up.set(0, 1, 0);
      mirrorCam.lookAt(...at(look));
      mirrorCam.updateProjectionMatrix();
      mirrorCam.projectionMatrix.elements[0] *= -1;
      mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
      renderer.setViewport(vx, vy, b.width, b.height);
      renderer.setScissor(vx, vy, b.width, b.height);
      car.visible = !hideCar;
      parts.upper.forEach((m) => { m.visible = !hideCar; });
      renderer.clear();
      renderer.render(scene, mirrorCam);
    }
    car.visible = true;
    parts.upper.forEach((m) => { m.visible = false; });
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  }

  /** One frame: car at its pose, the camera for the view, lights, beacons, the điểm chuẩn mark, the wheel tracks in Trên cao. */
  function draw({ pose, steer, cam, hazard, mark: spot, light, paths, still }) {
    const host = renderer.domElement.parentElement;
    if (!host) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    if (w !== size.w || h !== size.h) {
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      Object.assign(size, { w, h });
    }
    const now = performance.now();
    mark.visible = Boolean(spot);
    if (spot) {
      const k = still ? 1 : 1 + 0.25 * Math.sin(now / 180);
      mark.position.set(spot[0], height(spot[0], spot[1]) + 0.05, spot[1]);
      ring.scale.set(k, k, k);
    }
    const { x, y, h: heading } = pose;
    const z = height(x, y);
    const axle = course.car.wheelbase / 2;
    const zf = height(x + Math.cos(heading) * axle, y + Math.sin(heading) * axle);
    const zr = height(x - Math.cos(heading) * axle, y - Math.sin(heading) * axle);
    car.position.set(x, (zf + zr) / 2, y);
    car.rotation.set(0, -heading, Math.atan2(zf - zr, course.car.wheelbase));
    sun.position.set(x - 45, 42, y + 28);
    sun.target.position.set(x, 0, y);
    sun.target.updateMatrixWorld();
    parts.wheels.slice(0, 2).forEach((wheel) => { wheel.rotation.y = -steer; });
    const f = [Math.cos(heading), Math.sin(heading)];
    const r = [-Math.sin(heading), Math.cos(heading)];
    const at = ([lx, ly, lz]) => [x + f[0] * lx + r[0] * ly, z + lz, y + f[1] * lx + r[1] * ly];
    camera.fov = cam === 'cabin' ? 72 : 60;
    camera.updateProjectionMatrix();
    if (cam === 'top') {
      const k = matchMedia('(pointer: coarse)').matches && innerWidth > innerHeight ? 0 : 1.5;
      camera.up.set(f[0], 0, f[1]);
      camera.position.set(x + f[0] * k, z + 15, y + f[1] * k);
      camera.lookAt(x + f[0] * k, z, y + f[1] * k);
    } else if (cam === 'cabin') {
      camera.up.set(0, 1, 0);
      camera.position.set(...at([-0.45, -0.37, 1.32]));
      camera.lookAt(...at([12, -0.37, 0.95]));
    } else {
      camera.up.set(0, 1, 0);
      camera.position.set(...at([-8, 0, 3.8]));
      camera.lookAt(...at([5, 0, 0.6]));
    }
    parts.upper.forEach((m) => { m.visible = cam === 'chase'; });
    parts.outside.forEach((m) => { m.visible = cam !== 'cabin'; });
    for (const bulbs of lights) for (const [colour, bulb] of bulbs) bulb.material.color.setHex(colour === light ? LIGHT_ON[colour] : LIGHT_OFF[colour]);
    const flash = hazard && (still || Math.floor(now / 300) % 2 === 1);
    parts.red.color.setHex(flash ? 0xff5040 : 0x6a1a14);
    parts.yellow.color.setHex(flash ? 0xffc23a : 0x7a5a10);
    if (seeMode !== cam) {
      seeMode = cam;
      parts.see.forEach((m) => Object.assign(m.material, { transparent: cam === 'top', opacity: cam === 'top' ? 0.35 : 1, needsUpdate: true }));
      parts.tyres.forEach((t) => t.material.color.setHex(cam === 'top' ? 0xff8a1f : 0x151515));
      parts.outline.visible = cam === 'top';
    }
    guides.forEach((line, i) => {
      line.visible = Boolean(paths);
      if (!paths) return;
      line.geometry.setFromPoints(paths[i].map(([gx, gy]) => new THREE.Vector3(gx, height(gx, gy) + 0.06, gy)));
      line.geometry.computeBoundingSphere();
      line.computeLineDistances();
    });
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, camera);
    if (cam === 'cabin') renderMirrors(at, w, h);
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const material of [o.material ?? []].flat()) {
        material.map?.dispose();
        material.dispose();
      }
    });
    textures.forEach((texture) => texture.dispose());
    skyTexture.dispose();
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }

  return { canvas: renderer.domElement, draw, dispose };
}

register3d({ createView });
