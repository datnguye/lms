import { esc } from './format.js';

const KERB = '#c8302a';
const YELLOW = '#f0c419';
const ARROW_EVERY = 30;
const GEAR_SIGNS = ['gearUp', 'gearDown', 'gearEnd'];
const ROAD_TEXT_WIDTH = 3.8;
const GLYPH_WIDTH = 0.72;
const n = (v) => Number(v.toFixed(2));
const segment = ([x1, y1, x2, y2], colour, width) => `<path d="M${n(x1)} ${n(y1)} L${n(x2)} ${n(y2)}" stroke="${colour}" stroke-width="${width}"/>`;
const rect = ([a, b, c, e], attrs) => `<rect x="${n(a)}" y="${n(b)}" width="${n(c - a)}" height="${n(e - b)}" ${attrs}/>`;

/** One sign glyph centred on (x, y): red octagon stop, warning triangle, blue round mandatory, blue square P, red crossbuck, small blue plate. */
function signGlyph(x, y, kind) {
  if (kind === 'stop') return `<path d="${Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return `${i ? 'L' : 'M'}${n(x + Math.cos(a) * 1.3)} ${n(y + Math.sin(a) * 1.3)}`; }).join(' ')}Z" fill="#d8231a" stroke="#fff" stroke-width=".25"/>`;
  if (kind === 'straight') return `<circle cx="${n(x)}" cy="${n(y)}" r="1.3" fill="#1f5fb0" stroke="#fff" stroke-width=".25"/><path d="M${n(x)} ${n(y + 0.8)} v-1.5 m-.6 .6 l.6 -.6 .6 .6" stroke="#fff" stroke-width=".3" fill="none"/>`;
  if (kind === 'parking') return `<rect x="${n(x - 1.2)}" y="${n(y - 1.2)}" width="2.4" height="2.4" fill="#1f5fb0" stroke="#fff" stroke-width=".25"/><text x="${n(x)}" y="${n(y + 0.8)}" font-size="2" font-weight="900" fill="#fff" text-anchor="middle">P</text>`;
  if (kind === 'railCross') return `<path d="M${n(x - 1.2)} ${n(y - 1.2)} l2.4 2.4 M${n(x + 1.2)} ${n(y - 1.2)} l-2.4 2.4" stroke="#d8231a" stroke-width=".6"/>`;
  if (GEAR_SIGNS.includes(kind)) return `<rect x="${n(x - 0.6)}" y="${n(y - 0.6)}" width="1.2" height="1.2" fill="var(--sign)"/>`;
  return `<path d="M${n(x)} ${n(y - 1.4)} l1.4 2.5 h-2.8z" fill="#f6c90e" stroke="#d8231a" stroke-width=".35"/>`;
}

export const hazardGlyph = (x, y) => `<path d="M${n(x)} ${n(y - 1.6)} l1.6 1.6 -1.6 1.6 -1.6 -1.6z" fill="var(--hazard)" stroke="#111" stroke-width=".3"/>`;

function roadsSvg(roads, half) {
  const shapes = roads.map(({ pts, ext }) => {
    const normal = (i) => {
      const [p, q] = [pts[Math.max(i - 1, 0)], pts[Math.min(i + 1, pts.length - 1)]];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
    };
    const at = (i, offset) => `${n(pts[i][0] + normal(i)[0] * offset)} ${n(pts[i][1] + normal(i)[1] * offset)}`;
    const outline = `M${pts.map((_, i) => at(i, -(half + ext[i]))).join(' L')} L${pts.map((_, i) => at(i, half)).reverse().join(' L')}Z`;
    const runs = [];
    let run = [];
    pts.forEach((_, i) => {
      if (ext[i] > half * 1.8) run.push(at(i, -half));
      else { if (run.length > 1) runs.push(run); run = []; }
    });
    if (run.length > 1) runs.push(run);
    return { outline, dash: runs.map((r) => `M${r.join(' L')}`).join(' ') };
  });
  return shapes.map((s) => `<path d="${s.outline}" fill="var(--paint)" stroke="var(--paint)" stroke-width=".4" stroke-linejoin="round"/>`).join('')
    + shapes.map((s) => `<path d="${s.outline}" fill="var(--asphalt)"/>`).join('')
    + shapes.map((s) => `<path d="${s.dash}" fill="none" stroke="var(--paint)" stroke-width=".12" stroke-dasharray="3 3"/>`).join('');
}

function arrowsSvg(route) {
  const out = [];
  for (let i = ARROW_EVERY; i < route.length - 1; i += ARROW_EVERY) {
    const [[x, y], [x2, y2]] = [route[i], route[i + 1]];
    out.push(`<path transform="translate(${n(x)} ${n(y)}) rotate(${n((Math.atan2(y2 - y, x2 - x) * 180) / Math.PI)})" d="M-1.6 -1.3 0 0 -1.6 1.3" stroke="var(--paint)" stroke-width=".7" fill="none"/>`);
  }
  return out.join('');
}

function parkingSvg(e) {
  const kerbs = [e.backup, ...(e.pockets ?? []), ...e.bays].filter(Boolean).map((r) => rect(r, `fill="var(--asphalt)" stroke="${KERB}" stroke-width=".3"`)).join('');
  return { kerbs, lines: e.bays.map((bay, i) => `<path d="M${n(bay[0])} ${n(bay[1])} V${n(bay[3])} H${n(bay[2])} V${n(bay[1])}" fill="none" stroke="${YELLOW}" stroke-width=".12"/>${segment(e.lines.park[i], YELLOW, 0.12)}${i === e.examBay ? rect([bay[0] + 0.15, bay[1] + 0.15, bay[2] - 0.15, bay[3] - 0.15], 'fill="none" stroke="var(--hazard)" stroke-width=".3"') : ''}`).join('') };
}

function slopeSvg({ foot, dir, up, top, down, grade, width }) {
  const length = up + top + down;
  const [x2, y2] = [foot[0] + dir[0] * length, foot[1] + dir[1] * length];
  const across = [dir[1] * (width / 2), dir[0] * (width / 2)];
  const box = [Math.min(foot[0], x2) - across[0], Math.min(foot[1], y2) - across[1], Math.max(foot[0], x2) + across[0], Math.max(foot[1], y2) + across[1]];
  const gradient = `<linearGradient id="slope" x2="${Math.abs(dir[0])}" y2="${Math.abs(dir[1])}"><stop offset="0" stop-color="var(--asphalt)"/><stop offset=".45" stop-color="var(--slope)"/><stop offset=".6" stop-color="var(--slope)"/><stop offset="1" stop-color="var(--asphalt)"/></linearGradient>`;
  return `<defs>${gradient}</defs>${rect(box, 'fill="url(#slope)" opacity=".55"')}<text x="${n((box[0] + box[2]) / 2)}" y="${n(box[1] - 0.6)}" class="c-label" text-anchor="middle">Dốc ${Math.round(grade * 100)}%</text>`;
}

function exerciseSvg(e, first) {
  const { lines } = e;
  const start = !lines.start ? '' : e.yellow ? segment(lines.start, YELLOW, 0.3) : first ? segment(lines.start, 'var(--paint)', 0.2) : '';
  const white = [...(lines.stop ?? []), lines.finish, lines.exit].filter(Boolean).map((l) => segment(l, 'var(--paint)', 0.2)).join('');
  const tracks = (lines.track ?? []).map((l) => segment(l, 'var(--paint)', 0.08)).join('');
  const crosswalk = (e.crosswalk ?? []).map((r) => rect(r, 'fill="var(--paint)"')).join('');
  const lights = (e.lights ?? []).map(({ at }) => `<circle class="light" cx="${n(at[0])}" cy="${n(at[1])}" r=".7" fill="var(--light-red)" stroke="#111" stroke-width=".15"/>`).join('');
  const rails = e.rails ? `${rect(e.deck, 'fill="var(--rail-bed)"')}${e.rails.map((l) => segment(l, 'var(--rail)', 0.12)).join('')}` : '';
  return `${e.slope ? slopeSvg(e.slope) : ''}${start}${white}${tracks}${crosswalk}${lights}${rails}`;
}

/** The whole course from above, drawn from course.json and the sampled roads (`services.sim.roads`); colours follow the theme. */
export function courseSvg(course, roads, label) {
  const [W, H] = course.size;
  const half = course.lanes.width / 2;
  const parking = course.exercises.filter((e) => e.bays).map(parkingSvg);
  const trees = course.scenery.trees.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="2.6" fill="var(--tree)"/>`).join('');
  const buildings = course.scenery.buildings.map(({ at, size }) => `<rect x="${n(at[0] - size[0] / 2)}" y="${n(at[1] - size[1] / 2)}" width="${n(size[0])}" height="${n(size[1])}" rx="1.5" fill="var(--building)"/>`).join('');
  const texts = course.texts.map(({ text, at, size, deg }) => `<text x="${n(at[0])}" y="${n(at[1])}" font-size="${n(Math.min(size, (size * ROAD_TEXT_WIDTH) / (text.length * GLYPH_WIDTH)))}" font-weight="800" fill="var(--paint)" text-anchor="middle" dominant-baseline="middle" transform="rotate(${n(-deg)} ${n(at[0])} ${n(at[1])})">${esc(text)}</text>`).join('');
  return `<svg class="course" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <rect width="${W}" height="${H}" fill="var(--grass)"/>${trees}${buildings}
    ${roadsSvg(roads, half)}
    ${parking.map((p) => p.kerbs).join('')}${course.open.map((r) => rect(r, 'fill="var(--asphalt)"')).join('')}${parking.map((p) => p.lines).join('')}
    ${course.exercises.map((e) => exerciseSvg(e, e.no === course.order[0])).join('')}${texts}
    ${course.hazards.map(({ at }) => hazardGlyph(at[0], at[1])).join('')}
    ${course.signs.map(({ x, y, kind }) => signGlyph(x, y, kind)).join('')}
    <g class="arrows">${arrowsSvg(roads[0].pts)}</g>
  </svg>`;
}

/** The motorbike course (A1, A) from above: its boundary lines, obstacle bars and bump strips, from course.json's marks, with its labels (start line, entry, exit, the name under each shape). */
export function motorbikeSvg(course, label) {
  const [W, H] = course.size;
  const labels = course.texts.map(({ text, at, size }) => `<text class="mk-text${size < 0.7 ? ' minor' : ''}" x="${n(at[0])}" y="${n(at[1])}" font-size="${n(size)}" text-anchor="middle" dominant-baseline="middle">${esc(text)}</text>`).join('');
  return `<svg class="course moto" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><rect width="${W}" height="${H}" fill="var(--asphalt)"/>${course.marks.map(({ kind, d }) => `<path class="mk-${kind}" d="${esc(d)}"/>`).join('')}${labels}</svg>`;
}

/** Where the car glyph sits: its centre and heading (radians) as an SVG transform. */
export const poseTransform = ({ x, y, h }) => `translate(${n(x)} ${n(y)}) rotate(${n((h * 180) / Math.PI)})`;

/** The exam car from above, nose along +x: body, glass, four tyres; `.car` is moved by its transform. */
export function carGlyph(car, pose) {
  const [l, w, a, t] = [car.length / 2, car.width / 2, car.wheelbase / 2, car.track / 2];
  const tyres = [[a, -t], [a, t], [-a, -t], [-a, t]].map(([x, y]) => `<rect x="${n(x - 0.33)}" y="${n(y - 0.12)}" width=".66" height=".24" rx=".08" fill="var(--tyre)"/>`).join('');
  return `<g class="car" transform="${poseTransform(pose)}"><rect x="${n(-l)}" y="${n(-w)}" width="${n(2 * l)}" height="${n(2 * w)}" rx=".45" fill="var(--car)"/><rect x=".55" y="${n(-w + 0.15)}" width=".9" height="${n(2 * w - 0.3)}" rx=".2" fill="var(--glass)"/><rect x="-1.75" y="${n(-w + 0.15)}" width=".7" height="${n(2 * w - 0.3)}" rx=".2" fill="var(--glass)"/>${tyres}<path d="M${n(l - 0.3)} -.5 ${n(l)} 0 ${n(l - 0.3)} .5" fill="none" stroke="var(--paint)" stroke-width=".12"/></g>`;
}

/** The exam motorbike from above, nose along +x, about 1.9 × 0.7 m: two tyres, body, handlebar, the rider's helmet; `.car` like the car so it moves the same way. */
export function bikeGlyph(pose) {
  const tyres = [0.7, -0.7].map((x) => `<rect x="${n(x - 0.27)}" y="-.08" width=".54" height=".16" rx=".06" fill="var(--tyre)" stroke="var(--paint)" stroke-width=".05"/>`).join('');
  return `<g class="car" transform="${poseTransform(pose)}">${tyres}<rect x="-.72" y="-.22" width="1.36" height=".44" rx=".18" fill="var(--car)" stroke="var(--paint)" stroke-width=".08"/><path d="M.45 -.4 .45 .4" stroke="var(--paint)" stroke-width=".12" stroke-linecap="round"/><path d="M.66 -.2 .98 0 .66 .2" fill="var(--paint)"/><circle cx="-.3" r=".24" fill="var(--glass)" stroke="var(--paint)" stroke-width=".07"/></g>`;
}

/** Mốc căn: a yellow ring on the figure (it pulses unless the learner reduces motion). */
export const markRing = ([x, y]) => `<g class="mark-ring" aria-hidden="true"><circle cx="${n(x)}" cy="${n(y)}" r="1.6" fill="none" stroke="#f0c419" stroke-width=".35"/><circle cx="${n(x)}" cy="${n(y)}" r=".35" fill="#f0c419"/></g>`;

/** The course drawing cropped to `view` [x, y, width, height], with the lights green when asked and `overlay` (car, ring) drawn on top. */
export function figureSvg(svg, [x, y, w, h], { label, light, overlay }) {
  return svg
    .replace(/viewBox="[^"]*"/, `viewBox="${n(x)} ${n(y)} ${n(w)} ${n(h)}"`)
    .replace('class="course"', `class="course fig${light === 'green' ? ' lights-green' : ''}"`)
    .replace(/aria-label="[^"]*"/, `aria-label="${esc(label)}"`)
    .replace(/<\/svg>\s*$/, `${overlay}</svg>`);
}
