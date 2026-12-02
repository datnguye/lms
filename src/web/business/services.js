import { createRepository } from '../data/repository.js';
import { createStorage } from '../data/storage.js';
import { advance, buildPlan, guideCard, poseAt, startRun, turnsText, wheelDeg } from './autopilot.js';
import { buildCatalog, voiceCatalogue } from './catalog.js';
import { createConsent } from './consent.js';
import { corners, createRoad, heightAt, lightPhase, roadOutline, samplePath, stopGap, wheelGaps, wheelPaths } from './course.js';
import { currentRuleSet } from './exam.js';
import { createProgress } from './progress.js';

/** Sa hình for the page: the simulator rule set in use, the auto-driven exam, the guide card, the voice files, course geometry. */
function createSim({ repository, progress }) {
  const plans = new Map();
  const roads = new Map();
  const simRule = (module, ruleId) => module.simulator.rules.find((r) => r.id === ruleId);
  const road = (module) => {
    if (!roads.has(module.id)) roads.set(module.id, createRoad(module.course));
    return roads.get(module.id);
  };
  return {
    /** The simulator rule set sharing **Luyện theo** with the theory exam, else the one in force. */
    rule(module) {
      return simRule(module, progress.selectedRule(module).id) ?? currentRuleSet(module.simulator.rules, progress.today());
    },
    gearbox: progress.gearbox,
    /** The auto-driven exam for a gearbox under a rule set id: `{ path, steps }`, built once per module, gearbox and rule set. */
    plan(module, gearbox, ruleId) {
      const key = `${module.id}:${gearbox}:${ruleId}`;
      if (!plans.has(key)) plans.set(key, buildPlan(module.course, gearbox, simRule(module, ruleId)));
      return plans.get(key);
    },
    start: startRun,
    advance,
    poseAt: (plan, f) => poseAt(plan.path, f),
    guide: (module, ruleId, no) => guideCard(module.course, simRule(module, ruleId), no),
    /** Every line the examiner reads, with the URL of its recorded file. */
    voice: (base, module) => voiceCatalogue(module.simulator, module.course.car).map((clip) => ({ ...clip, url: repository.voiceUrl(base, module.id, clip.id) })),
    turns: (module, steer) => ({ deg: wheelDeg(module.course.car, steer), text: turnsText(module.course.car, steer) }),
    corners: (module, pose) => corners(module.course.car, pose),
    gaps: (module, pose) => wheelGaps(module.course, road(module), pose),
    /** Lateral metres from the nearest right-lane centreline (`createRoad`). */
    side: (module, x, y) => road(module).side(x, y),
    stopGap: (module, pose) => stopGap(module.course, pose),
    wheelPaths: (module, pose, steer, reverse) => wheelPaths(module.course.car, pose, steer, reverse),
    height: (module, x, y) => heightAt(module.course, x, y),
    light: (module, t) => lightPhase(module.course, t),
    /** Route and branches every `step` metres (default 1) with the extra left lane width, for drawing the course. */
    roads: (module, step = 1) => roadOutline(module.course, step),
    samplePath,
  };
}

/** Wire the business layer to its data sources; the page passes the browser's fetch, localStorage, clock and random. */
export function createServices({ fetch, storage, now, random }) {
  const repository = createRepository(fetch);
  const store = createStorage(storage);
  const progress = createProgress({ storage: store, now, random });
  return {
    progress,
    consent: createConsent({ storage: store, now }),
    sim: createSim({ repository, progress }),
    imageUrl: repository.imageUrl,
    async loadCatalog() {
      try {
        const dataset = await repository.load();
        return { base: dataset.base, site: dataset.site, ads: dataset.ads, ...buildCatalog(dataset) };
      } catch (error) {
        if (!repository.isReadError(error)) throw error;
        return { base: '', site: null, ads: null, modules: [], refused: [{ id: 'index.json', problems: [error.message] }] };
      }
    },
  };
}
