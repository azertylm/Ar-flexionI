import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const htmlPath = path.resolve(process.cwd(), 'index.html');
const htmlContent = fs.readFileSync(htmlPath, 'utf8');

function loadEngineFromIndexHtml() {
  const blocks = [...htmlContent.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length);
  assert.ok(blocks.length > 0, 'Expected inline <script> block inside index.html');
  const scriptCode = blocks[0];

  const storage = new Map<string, string>();
  const noop = () => {};
  const fakeEl = () => ({
    hidden: false,
    value: '',
    textContent: '',
    innerHTML: '',
    className: '',
    dataset: {},
    style: {},
    classList: { toggle: noop, add: noop, remove: noop, contains: () => false },
    setAttribute: noop,
    getAttribute: () => '',
    addEventListener: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: noop,
    scrollIntoView: noop,
    contains: () => false
  });

  const sandbox: Record<string, unknown> = {
    window: {} as Record<string, unknown>,
    document: {
      documentElement: fakeEl(),
      body: Object.assign(fakeEl(), { appendChild: noop, removeChild: noop }),
      activeElement: null,
      getElementById: () => fakeEl(),
      querySelector: () => fakeEl(),
      querySelectorAll: () => [],
      createElement: () => fakeEl(),
      addEventListener: noop
    },
    localStorage: {
      getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
      setItem: (k: string, v: string) => storage.set(k, String(v)),
      removeItem: (k: string) => storage.delete(k)
    },
    navigator: {},
    addEventListener: noop,
    MutationObserver: class { observe() {} disconnect() {} },
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: noop },
    Blob,
    AbortController,
    setTimeout,
    clearTimeout,
    console
  };
  sandbox.window = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(scriptCode, sandbox);
  return (sandbox as { AReflexionEngine: Record<string, (...args: any[]) => any> }).AReflexionEngine;
}

test('mandatory Alphabette hooks and subscription policy invariants exist in index.html', () => {
  assert.ok(htmlContent.includes('ALPHABETTE_HOOK: DOUBLE_BARRE_START'));
  assert.ok(htmlContent.includes('ALPHABETTE_HOOK: DOUBLE_BARRE_END'));
  assert.ok(htmlContent.includes('ALPHABETTE_HOOK: AI_PROXY_URL'));
  assert.ok(htmlContent.includes('ALPHABETTE_HOOK: TTS_URL'));
  assert.ok(htmlContent.includes('ALPHABETTE_HOOK: RIB_DON'));
  assert.ok(htmlContent.includes('ALPHABETTE_HOOK: STRIPE_CHECKOUT'));
  // La Double Barre, la modale Abonnement (15 € TTC/an, gratuit jusqu'au 7 mai 2027) et le Don sont fournis par la barre officielle.
  assert.match(htmlContent, /<script src="https:\/\/alphabette\.fr\/assets\/alphabette-barre\.js"[^>]*data-cle="a-reflexion-i"/);
  assert.equal(htmlContent.includes('id="modal-subscription"'), false, 'No hard-coded subscription modal');
  assert.equal(htmlContent.includes('id="btn-subscription"'), false, 'No hard-coded subscription button');
  assert.equal(/40\s*€/.test(htmlContent), false, 'Must NEVER mention the discontinued 40 € / year pack');
  assert.equal(/bouquet/i.test(htmlContent), false, 'No multi-app bundle');
  assert.equal(/speechSynthesis/.test(htmlContent), false, 'Voice goes through the single alphabetteAudio player');
});

test('pure engine functions: escaping, consensus scoring, quadrants, and Explorer codes', () => {
  const engine = loadEngineFromIndexHtml();

  assert.equal(engine.escapeHtml('<script>"x" & \'y\'</script>'), '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;');
  assert.equal(engine.stripMarkdownForCleanText('## **Titre** avec *emphase*'), 'Titre avec emphase');

  assert.equal(engine.computeConsensusScore(['a', 'b', 'c'], [], null), 98);
  assert.equal(engine.computeConsensusScore([], ['d1', 'd2'], null), 8);
  assert.equal(engine.computeConsensusScore([], [], { 'Option A': 3, 'Option B': 1 }), 75);

  assert.equal(engine.classifyQuadrant(20, 80), 'Gains rapides');
  assert.equal(engine.classifyQuadrant(75, 80), 'Grands chantiers');
  assert.equal(engine.classifyQuadrant(25, 30), 'Bonus');
  assert.equal(engine.classifyQuadrant(80, 20), 'À éviter');

  const code = engine.generateOctetExplorerCode();
  assert.match(code, /^OCTET-[A-Z0-9]{4}-2027$/);
  assert.equal(engine.validateExplorerOrInviteCode(code).valid, true);
  assert.equal(engine.validateExplorerOrInviteCode('INVALID-123').valid, false);
});

test('offline guided methodology analysis is strictly honest and builds all 5 exports cleanly', () => {
  const engine = loadEngineFromIndexHtml();
  const project = engine.createEmptyProject('Boulangerie Test');
  project.brief = 'Je veux attirer plus de clients locaux le mardi et le mercredi sans pub payante.';
  project.sliders = { budget: '0 € (Système D)', time: '5–10 h / sem', tech: 'Débutant total (pas de code)' };

  const session = engine.buildLocalMethodologyAnalysis(project, 'express', '');
  assert.equal(session.isLocalOnly, true);
  assert.ok(session.sourceBannerText.includes('aucune IA distante connectée'));
  assert.ok(session.agreements.length >= 2);
  assert.ok(session.divergences.length >= 1);
  assert.ok(session.blindSpots.length >= 3);
  assert.ok(session.actions.length >= 4);
  assert.ok(session.matrixPoints.length >= 4);
  assert.ok(session.roadmap.length >= 4);

  const cleanText = engine.buildCleanTextExport(project, session);
  assert.ok(cleanText.includes('Boulangerie Test'));
  assert.equal(cleanText.includes('**'), false);

  const md = engine.buildMarkdownExport(project, session);
  assert.ok(md.includes('# A réflexion I — Boulangerie Test'));
  assert.ok(md.includes('| Priorité | Action concrète |'));

  const giant = engine.buildGiantExecutionPrompt(project, session);
  assert.ok(giant.includes('0 € (Système D)'));
  assert.ok(giant.includes('5–10 h / sem'));

  const sms = engine.buildShortSmsSummary(project, session);
  const lineCount = sms.split('\n').length;
  assert.ok(lineCount >= 6 && lineCount <= 12, 'Short summary should stay concise (8-10 lines)');
});
