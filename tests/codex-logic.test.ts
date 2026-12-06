import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const htmlPath = path.resolve(process.cwd(), 'index.html');
const htmlContent = fs.readFileSync(htmlPath, 'utf8');

function loadEngineFromIndexHtml(extra: Record<string, unknown> = {}) {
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
  Object.assign(sandbox, extra);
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


/* ---------- Helpers de simulation OpenRouter ---------- */
type Plan = Record<string, 'ok' | 404 | 402 | 429 | 'network' | 'timeout'>;

function makeSynthesisJson(nbActions: number) {
  const actions = Array.from({ length: nbActions }, (_, i) => ({ priority: i + 1, action: 'Action distincte numéro ' + (i + 1), budget: '0 €', risk: 'Risque ' + (i + 1), firstStep: 'Geste ' + (i + 1) }));
  return JSON.stringify({
    consensusScore: 64,
    agreements: ['Valider auprès de 5 clients'],
    divergences: ['Rythme de lancement'],
    blindSpots: ['Administratif : statut'],
    actions,
    matrixPoints: actions.map((a, i) => ({ num: i + 1, title: a.action, effort: 20 + i * 10, impact: 85 - i * 8, detail: 'd' })),
    roadmap: [{ horizon: '7 jours', text: 'P1 — Geste 1' }]
  });
}

function makeFetch(plan: Plan, calls: string[], synthesis: () => string) {
  return async (url: string, opts: { body?: string }) => {
    if (String(url).indexOf('openrouter.ai/api/v1/chat/completions') === -1) throw new Error('Unexpected URL ' + url);
    const body = JSON.parse(opts.body || '{}');
    const model: string = body.model;
    calls.push(model);
    const isSynthesis = JSON.stringify(body.messages).includes('TRANSCRIPTION DU CONSEIL');
    const outcome = isSynthesis ? 'ok' : plan[model] ?? 'ok';
    if (outcome === 'network') throw new TypeError('Failed to fetch');
    if (outcome === 'timeout') { const e: any = new Error('aborted'); e.name = 'AbortError'; throw e; }
    if (outcome === 404) return { ok: false, status: 404, text: async () => JSON.stringify({ error: { message: 'No endpoints found for ' + model, code: 404 } }), json: async () => ({}) };
    if (outcome === 402) return { ok: false, status: 402, text: async () => JSON.stringify({ error: { message: 'Insufficient credits', code: 402 } }), json: async () => ({}) };
    if (outcome === 429) return { ok: false, status: 429, text: async () => 'Rate limited', json: async () => ({}) };
    const content = isSynthesis ? synthesis() : '### Avis de ' + model + '\n\n- **Point** 1\n- Point 2';
    return { ok: true, status: 200, text: async () => '', json: async () => ({ model, choices: [{ message: { content } }] }) };
  };
}

function setupProject(engine: any, selected: string[]) {
  const st = engine.getState();
  st.apiKeys.openrouter = 'sk-or-v1-test';
  const p = engine.createEmptyProject('Projet Test');
  p.brief = 'Un projet de test pour le conseil.';
  p.selectedAIs = selected;
  st.projects = [p];
  st.activeProjectId = p.id;
  return { st, p };
}

test('OpenRouter model slugs are the active ones and each AI keeps its own model', () => {
  const engine = loadEngineFromIndexHtml();
  const catalog = engine.getAIs();
  const slugs = catalog.map((a: any) => a.openRouterModel);
  assert.deepEqual([...slugs].sort(), [
    'anthropic/claude-sonnet-5.5', 'deepseek/deepseek-chat', 'google/gemini-3-flash-preview',
    'meta-llama/llama-3.3-70b-instruct', 'mistralai/mistral-large-2512', 'openai/gpt-4o-mini', 'x-ai/grok-4.3'
  ]);
  assert.equal(new Set(slugs).size, 7, 'No two AIs may share a model slug');
  for (const retired of ['claude-sonnet-4', 'gemini-2.5', 'grok-3', 'mistral-large-latest']) {
    assert.equal(slugs.some((s: string) => s.includes(retired)), false, retired + ' is retired on OpenRouter');
  }
});

test('multi-AI council: every selected AI is queried with its own slug; failures are never silent', async () => {
  const calls: string[] = [];
  const plan: Plan = { 'anthropic/claude-sonnet-5.5': 404, 'x-ai/grok-4.3': 402, 'google/gemini-3-flash-preview': 'network', 'mistralai/mistral-large-2512': 'timeout' };
  const engine = loadEngineFromIndexHtml({ fetch: makeFetch(plan, calls, () => makeSynthesisJson(4)) });
  const ids = ['mistral', 'claude', 'gemini', 'openai', 'deepseek', 'grok', 'opensource'];
  const { p } = setupProject(engine, ids);

  const s = await engine.runLiveCouncilSession(p, 'express', '');
  const councilCalls = calls.slice(0, 7);
  assert.equal(new Set(councilCalls).size, 7, 'all 7 AIs were queried in parallel with 7 distinct models');
  assert.ok(councilCalls.includes('anthropic/claude-sonnet-5.5') && councilCalls.includes('x-ai/grok-4.3'));

  assert.equal(engine.getRealResponderCount(s), 3);
  assert.equal(s.failures.length, 4);
  const byId = Object.fromEntries(s.failures.map((f: any) => [f.aiId, f]));
  assert.equal(byId.claude.status, 404);
  assert.match(byId.claude.message, /HTTP 404 — No endpoints found for anthropic\/claude-sonnet-5\.5/);
  assert.equal(byId.grok.status, 402);
  assert.match(byId.grok.message, /Insufficient credits/);
  assert.match(byId.gemini.message, /Erreur réseau/);
  assert.match(byId.mistral.message, /Délai dépassé/);

  const banner = engine.getTransparencyText(s);
  assert.match(banner, /3 IA sur 7 ont répondu/);
  assert.match(banner, /Claude \(HTTP 404\)/);

  // Synthèse : 4 actions P1..P4 alimentent tableau, matrice et feuille de route
  assert.equal(s.actions.length, 4);
  assert.deepEqual([...s.actions.map((a: any) => a.priority)], [1, 2, 3, 4]);
  assert.equal(s.matrixPoints.length, 4);
  for (const a of s.actions) {
    assert.ok(s.roadmap.some((r: any) => new RegExp('P' + a.priority + '(\\D|$)').test(r.text)), 'P' + a.priority + ' is on the roadmap');
  }
  for (const h of ['7 jours', '30 jours', '90 jours']) assert.ok(s.roadmap.some((r: any) => r.horizon === h), h + ' covered');
  assert.equal(typeof s.consensusScore, 'number');
  assert.equal(engine.isConsensusPossible(s), true);
});

test('fewer than 2 responders: no invented consensus, renamed sections, honest execution prompt', async () => {
  const calls: string[] = [];
  const plan: Plan = { 'anthropic/claude-sonnet-5.5': 404, 'google/gemini-3-flash-preview': 429 };
  const engine = loadEngineFromIndexHtml({ fetch: makeFetch(plan, calls, () => makeSynthesisJson(3)) });
  const { p } = setupProject(engine, ['claude', 'gemini', 'openai']);

  const s = await engine.runLiveCouncilSession(p, 'express', '');
  assert.equal(engine.getRealResponderCount(s), 1);
  assert.equal(s.consensusScore, null, 'no percentage when a single AI answered');
  assert.equal(engine.getConsensusLabel(s), 'Consensus impossible : 1 seule IA a répondu');
  const titles = engine.getSectionTitles(s);
  assert.equal(titles.agreements, 'Points clés proposés');
  assert.equal(titles.divergences, 'Arbitrages à trancher');
  assert.match(engine.getTransparencyText(s), /1 IA sur 3 a répondu/);

  const giant = engine.buildGiantExecutionPrompt(p, s);
  assert.equal(/CONSENSUS/i.test(giant), false);
  assert.ok(giant.includes('une seule IA (ChatGPT (OpenAI)) a participé'));
  const md = engine.buildMarkdownExport(p, s);
  assert.ok(md.includes('## Points clés proposés') && md.includes('## Arbitrages à trancher'));
  assert.equal(/\d+\s?%\s—/.test(md), false);
  const sms = engine.buildShortSmsSummary(p, s);
  assert.ok(sms.includes('Consensus impossible : 1 seule IA a répondu'));
});

test('retry only relaunches failed AIs, then refreshes the synthesis with a real consensus', async () => {
  const calls: string[] = [];
  const plan: Plan = { 'anthropic/claude-sonnet-5.5': 404 };
  const engine = loadEngineFromIndexHtml({ fetch: makeFetch(plan, calls, () => makeSynthesisJson(3)) });
  const { p } = setupProject(engine, ['claude', 'openai']);
  const s = await engine.runLiveCouncilSession(p, 'express', '');
  p.sessions = [s];
  p.activeSessionId = s.id;
  assert.equal(engine.isConsensusPossible(s), false);
  assert.equal(s.failures.length, 1);

  delete plan['anthropic/claude-sonnet-5.5'];
  calls.length = 0;
  await engine.retryFailedAIs(['claude|1']);
  assert.equal(calls.filter(m => m === 'openai/gpt-4o-mini').length, 1, 'only the synthesis call touches the working AI');
  assert.ok(calls[0] === 'anthropic/claude-sonnet-5.5', 'the failed AI was relaunched first');
  assert.equal(s.failures.length, 0);
  assert.equal(engine.getRealResponderCount(s), 2);
  assert.equal(engine.isConsensusPossible(s), true);
  assert.equal(typeof s.consensusScore, 'number');
  assert.match(engine.getTransparencyText(s), /2 IA sur 2 ont répondu/);
});

test('all AIs failing keeps every error and falls back to the honest local workshop', async () => {
  const plan: Plan = { 'anthropic/claude-sonnet-5.5': 404, 'openai/gpt-4o-mini': 429 };
  const engine = loadEngineFromIndexHtml({ fetch: makeFetch(plan, [], () => makeSynthesisJson(3)) });
  const { p } = setupProject(engine, ['claude', 'openai']);
  const s = await engine.runLiveCouncilSession(p, 'express', '');
  assert.equal(s.isLocalOnly, true);
  assert.equal(s.failures.length, 2);
  assert.equal(s.consensusScore, null);
  assert.match(engine.getTransparencyText(s), /0 IA sur 2 n'a répondu/);
  assert.match(engine.getConsensusLabel(s), /Consensus impossible : aucune IA/);
});

test('synthesis density: 3 to 5 distinct actions feed table, matrix and roadmap; failed synthesis is flagged', async () => {
  const engine = loadEngineFromIndexHtml();
  const thin = engine.ensureActionDensity({ actions: [{ priority: 1, action: 'Seule action' }, { priority: 1, action: 'seule action' }] }, [
    { priority: 1, action: 'G1', budget: '0 €', risk: 'r', firstStep: 'f' }, { priority: 2, action: 'G2', budget: '0 €', risk: 'r', firstStep: 'f' }, { priority: 3, action: 'G3', budget: '0 €', risk: 'r', firstStep: 'f' }
  ]);
  assert.equal(thin.actions.length, 3);
  assert.equal(thin.padded, 2);
  assert.equal(thin.matrixPoints.length, 3);
  assert.deepEqual([...thin.actions.map((a: any) => a.priority)], [1, 2, 3]);
  assert.ok(thin.roadmap.length >= 3);

  const calls: string[] = [];
  const bad = loadEngineFromIndexHtml({ fetch: makeFetch({}, calls, () => 'Désolé, pas de JSON ici') });
  const { p } = setupProject(bad, ['openai', 'deepseek']);
  const s = await bad.runLiveCouncilSession(p, 'express', '');
  assert.equal(s.synthesisFailed, true);
  assert.equal(s.consensusScore, null);
  assert.match(bad.getTransparencyText(s), /synthèse automatique n'a pas abouti/);
  assert.match(bad.getConsensusLabel(s), /Consensus indisponible/);
});

test('markdown renders to structured, escaped HTML (no raw ### or ** left for the PDF)', () => {
  const engine = loadEngineFromIndexHtml();
  const html = engine.renderMarkdownToHtml('### Diagnostic\n#### Détail\nTexte avec **gras** et *italique*.\n\n- un\n- deux\n  - sous-point\n\n1. premier\n2. second\n\n| A | B |\n| --- | --- |\n| 1 | 2 |');
  assert.ok(html.includes('<h4>Diagnostic</h4>'));
  assert.ok(html.includes('<h5>Détail</h5>'));
  assert.ok(html.includes('<strong>gras</strong>') && html.includes('<em>italique</em>'));
  assert.ok(html.includes('<ul><li>un</li><li>deux<ul><li>sous-point</li></ul></li></ul>'));
  assert.ok(html.includes('<ol><li>premier</li><li>second</li></ol>'));
  assert.ok(html.includes('<table>') && html.includes('<th>A</th>') && html.includes('<td>2</td>'));
  assert.equal(/###|\*\*/.test(html), false);

  const evil = engine.renderMarkdownToHtml('<script>alert(1)</script> [x](javascript:alert(1)) [ok](https://alphabette.fr)');
  assert.equal(evil.includes('<script'), false);
  assert.equal(evil.includes('href="javascript'), false);
  assert.ok(evil.includes('href="https://alphabette.fr" target="_blank" rel="noopener noreferrer"'));
});


test('roadmap follows the new session actions without losing ticked items', () => {
  const engine = loadEngineFromIndexHtml();
  const p = engine.createEmptyProject('R');
  p.roadmap = [{ id: 'old1', horizon: '7 jours', text: 'Ancienne étape', done: false }];
  engine.syncProjectRoadmap(p, { roadmap: [{ id: 'n1', horizon: '7 jours', text: 'P1 — Nouveau', done: false }] });
  assert.deepEqual([...p.roadmap.map((r: any) => r.text)], ['P1 — Nouveau'], 'untouched old roadmap is replaced');
  p.roadmap[0].done = true;
  engine.syncProjectRoadmap(p, { roadmap: [{ id: 'n2', horizon: '30 jours', text: 'P2 — Suite', done: false }] });
  assert.deepEqual([...p.roadmap.map((r: any) => r.text)], ['P1 — Nouveau', 'P2 — Suite'], 'ticked items are kept');
});

test('OpenRouter empty, array and truncated replies are handled and never silent', async () => {
  const mk = (choice: any, extra: any = {}) => async () => ({ ok: true, status: 200, text: async () => '', json: async () => ({ model: 'm', choices: [choice], ...extra }) });
  const run = async (fetchImpl: any) => {
    const engine = loadEngineFromIndexHtml({ fetch: fetchImpl });
    const { p } = setupProject(engine, ['claude']);
    return engine.runLiveCouncilSession(p, 'express', '');
  };
  let s = await run(mk({ message: { content: '' }, finish_reason: 'length' }));
  assert.match(s.failures[0].message, /finish_reason : length/);
  s = await run(mk({ message: { content: [{ type: 'text', text: 'Bloc A' }, { type: 'text', text: ' et B' }] }, finish_reason: 'stop' }));
  assert.ok(s.entries[0].text.startsWith('Bloc A et B'));
  s = await run(mk({ message: { content: 'Texte coupé' }, finish_reason: 'length' }));
  assert.match(s.entries[0].text, /Réponse tronquée/);
  s = await run(async () => ({ ok: true, status: 200, text: async () => '', json: async () => ({ error: { code: 402, message: 'Insufficient credits' } }) }));
  assert.equal(s.failures[0].status, 402);
});
