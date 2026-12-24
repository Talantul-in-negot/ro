// Teste pentru ro („A fi” și părți de vorbire): băncile de întrebări, tabelele de forme, exersarea, testul și progresul.
// Rulare: node --test tests/ro.test.mjs   (cere depozitul `shared` alături și `npm install` făcut în el)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { deschide } from '../../shared/tests/pagina.mjs';

const HTML = path.resolve(import.meta.dirname, '../index.html');
const GANCA = [['/* ================= EXERSEZ ================= */',
  'window.__t={BANKS,AFI,norm,strip,get EX(){return EX},get caIntrebare(){return caIntrebare}};']];
const deschidePagina = stocare => {
  const p = deschide(HTML, { ganci: GANCA, stocare });
  after(() => p.w.close());
  return p;
};
const click = (p, el) => el.dispatchEvent(new p.w.MouseEvent('click', { bubbles: true }));

/** Textul variantei corecte, randat ca în pagină (poate conține HTML). */
const text = (p, html) => { const t = p.d.createElement('template'); t.innerHTML = html; return t.content.textContent; };
/** Prinde întrebările trimise jucătorului comun, ca testul să știe răspunsurile. */
function prinde(p) {
  const prinse = [];
  const E = p.w.Exercitii, intrebare = E.intrebare, ruleaza = E.ruleaza;
  E.intrebare = (q, ...r) => { prinse.push(q); return intrebare(q, ...r); };
  E.ruleaza = (box, qs, ...r) => { prinse.push(...qs); return ruleaza(box, qs, ...r); };
  return prinse;
}
// răspunsul corect îl luăm din banca de întrebări (sursa), nu din întrebarea deja transformată pentru player
const raspunsBanca = p => {
  const m = new Map();
  for (const b of p.w.__t.BANKS) if (b.id !== 'all') for (const x of b.make()) m.set(x.q, x.answer);
  return m;
};
const optiune = (p, root, q, corect) => {
  const bun = text(p, (p.__bank ??= raspunsBanca(p)).get(q.q));
  const btns = [...root.querySelectorAll('.opt')];
  return corect ? btns.find(b => b.textContent === bun) : btns.find(b => b.textContent !== bun);
};

test('băncile: fiecare întrebare e completă (răspunsul există printre variante, fără dubluri, cu explicație)', () => {
  const { w } = deschidePagina({});
  const { BANKS } = w.__t;
  assert.ok(BANKS.length >= 9);
  for (const b of BANKS) {
    const qs = b.make();
    assert.ok(qs.length >= 2, b.id);
    for (const x of qs) {
      assert.ok(x.q && x.options.length >= 2 && x.answer, `${b.id}: ${x.q}`);
      assert.ok(x.options.includes(x.answer), `${b.id}: răspunsul „${x.answer}” nu e printre variante (${x.q})`);
      assert.equal(new Set(x.options).size, x.options.length, `${b.id}: variante duplicate la ${x.q}`);
      const ca = w.__t.caIntrebare(x);
      assert.equal(ca.options[ca.answer], x.answer, `${b.id}: indexul răspunsului nu duce la răspunsul corect (${x.q})`);
      assert.ok(x.explain && x.explain.length > 3, `${b.id}: fără explicație la ${x.q}`);
      assert.doesNotMatch(x.q + x.options.join() + x.explain, /\*\*|undefined|\bnull\b|NaN|\[object|\{\{/, `${b.id}: ${x.q}`);
    }
  }
});

test('băncile: testul găsește destule întrebări în fiecare, iar „toate” le adună pe toate', () => {
  const { w } = deschidePagina({});
  const { BANKS } = w.__t;
  const per = { sent: 6, afi: 4, role: 3, pred: 2, subj: 2, misc: 3, grad: 3, compl: 3, combin: 2 };
  const mare = id => BANKS.find(b => b.id === id).make().length;
  for (const id in per) assert.ok(mare(id) >= per[id], `${id}: ${mare(id)} < ${per[id]}`);
  const toate = BANKS.find(b => b.id === 'all').make().length;
  assert.equal(toate, BANKS.filter(b => b.id !== 'all').reduce((s, b) => s + b.make().length, 0));
});

test('tabelul „a fi”: fiecare formă are răspuns, iar „Arată” + „Verifică” dă toate corecte', () => {
  const p = deschidePagina({});
  const { AFI } = p.w.__t;
  for (const t of AFI) assert.ok(t.f.length === t.p.length && t.f.every(a => a.length && a.every(Boolean)), t.id);
  click(p, p.d.querySelector('#afiHide'));
  for (const t of AFI) {
    click(p, p.d.querySelector(`[data-reveal="${t.id}"]`));
    click(p, p.d.querySelector(`[data-check="${t.id}"]`));
    assert.match(p.d.querySelector(`[data-msg="${t.id}"]`).textContent, new RegExp(`^${t.f.length} / ${t.f.length} corecte`), t.id);
  }
  assert.deepEqual(p.erori, []);
});

test('tabelul „a fi”: fără diacritice se acceptă cu avertisment, greșit se marchează', () => {
  const p = deschidePagina({});
  click(p, p.d.querySelector('#afiHide'));
  const box = p.d.querySelector('.tense[data-id="ip"]');
  const inps = [...box.querySelectorAll('input')];
  ['sunt', 'esti', 'este', 'suntem', 'sunteti', 'xyz'].forEach((v, i) => (inps[i].value = v));
  click(p, box.querySelector('[data-check]'));
  const msg = box.querySelector('[data-msg]').textContent;
  assert.match(msg, /^5 \/ 6 corecte/);
  assert.match(msg, /diacritice/);
  assert.equal(inps[5].className, 'bad');
  assert.equal(inps[2].className, 'ok'); // „este” sau „e”
});

test('verificarea textului: ş/ţ vechi, majuscule, spații, punct și semn de exclamare', () => {
  const { norm, strip } = deschidePagina({}).w.__t;
  assert.equal(norm('  Şedinţă! '), 'ședință');
  assert.equal(norm('A  FI.'), 'a fi');

  assert.equal(strip('ședință'), 'sedinta');
  assert.equal(strip('ŞEDINŢĂ'), 'sedinta');
});

test('exersare: varianta corectă crește scorul, cea greșită nu, apoi „Următoarea” aduce altă întrebare', () => {
  const p = deschidePagina({});
  const prinse = prinde(p);
  const sel = p.d.querySelector('#pBank');
  sel.value = 'afi';
  sel.dispatchEvent(new p.w.Event('change'));
  const box = p.d.querySelector('#pBox');
  const q1 = prinse.at(-1);
  click(p, optiune(p, box, q1, true));
  assert.equal(p.d.querySelector('#pScore').textContent, '1 / 1');
  assert.ok(box.querySelector('.fb.ok'));
  const urm = [...box.querySelectorAll('button')].find(b => /Următoarea/.test(b.textContent));
  assert.ok(urm && urm.style.display !== 'none');
  click(p, urm);
  const q2 = prinse.at(-1);
  assert.notEqual(q2, q1);
  click(p, optiune(p, box, q2, false));
  assert.equal(p.d.querySelector('#pScore').textContent, '1 / 2');
  assert.ok(box.querySelector('.fb.bad'));
  assert.ok(box.querySelector('.opt.ok'), 'varianta corectă se arată după greșeală');
  assert.deepEqual(p.erori, []);
});

test('schimbarea băncii resetează scorul', () => {
  const p = deschidePagina({});
  prinde(p);
  const box = p.d.querySelector('#pBox'), sel = p.d.querySelector('#pBank');
  click(p, box.querySelector('.opt'));
  assert.notEqual(p.d.querySelector('#pScore').textContent, '0 / 0');
  sel.value = 'role';
  sel.dispatchEvent(new p.w.Event('change'));
  assert.equal(p.d.querySelector('#pScore').textContent, '0 / 0');
});

function dați(p, corect) {
  const prinse = prinde(p);
  click(p, p.d.querySelector('#tGo'));
  const box = p.d.querySelector('#tBox');
  const total = prinse.length;
  for (let k = 0; k < total; k++) {
    click(p, optiune(p, box, prinse[k], corect));
    const nav = [...box.querySelectorAll('.row .btn')].at(-1);
    click(p, nav); // „Înainte” sau, la ultima, „Termină”
  }
  return { total, text: box.textContent };
}

test('testul: toate corecte dau nota 10, XP și zile la rând salvate', () => {
  const p = deschidePagina({});
  const { total, text: t } = dați(p, true);
  assert.equal(total, 28);
  assert.match(t, new RegExp(`${total} / ${total}`));
  assert.match(t, /nota 10\.00/);
  const salvat = JSON.parse(p.w.localStorage.getItem('verbul-xp'));
  assert.ok(salvat.xp > 0, 'XP salvat: ' + salvat.xp);
  assert.deepEqual(p.erori, []);
});

test('testul: toate greșite dau nota 1 și niciun XP pentru insigna de test', () => {
  const p = deschidePagina({});
  const { total, text: t } = dați(p, false);
  assert.match(t, new RegExp(`0 / ${total}`));
  assert.match(t, /nota 1\.00/);
  const salvat = JSON.parse(p.w.localStorage.getItem('verbul-xp') || '{}');
  assert.ok(!(salvat.insigne && salvat.insigne.verb));
});

test('date stricate în memorie nu strică pagina', () => {
  const p = deschidePagina({ 'verbul-xp': '{rupt' });
  assert.ok(p.d.querySelector('#pBox .opt'));
  assert.deepEqual(p.erori, []);
});

test('testul: scorul pe capitole, cu cel mai slab primul, adună cât tot testul', () => {
  const p = deschidePagina({});
  const prinse = prinde(p);
  click(p, p.d.querySelector('#tGo'));
  const box = p.d.querySelector('#tBox'), slab = prinse[0].sec; // greșim doar capitolul primei întrebări
  for (let k = 0; k < prinse.length; k++) {
    click(p, optiune(p, box, prinse[k], prinse[k].sec !== slab));
    click(p, [...box.querySelectorAll('.row .btn')].at(-1));
  }
  const rand = [...box.querySelectorAll('#tCap tr')].map(tr => [...tr.cells].map((c, i) => i ? c.textContent : c.firstChild.textContent));
  assert.equal(rand.length, 9);
  assert.equal(rand[0][0], slab);
  assert.match(rand[0][1], /^0 \/ \d+ 🔁$/);
  assert.ok(rand.slice(1).every(r => r[1].endsWith('✅')));
  const butoane = box.querySelectorAll('#tCap button'); // doar la capitolul greșit
  assert.equal(butoane.length, 1);
  click(p, butoane[0]);
  const sel = p.d.querySelector('#pBank');
  assert.equal(sel.options[sel.selectedIndex].textContent, slab);
  assert.equal(p.d.querySelector('#pScore').textContent, '0 / 0');
  assert.ok(p.d.querySelector('#exersez').classList.contains('active'));
  assert.equal(rand.reduce((s, r) => s + +r[1].split('/')[1].trim().split(' ')[0], 0), 28);
  assert.deepEqual(p.erori, []);
});

test('exersare: după o rundă de 10 apare rezultatul, apoi începe alta', () => {
  const p = deschidePagina({});
  const box = p.d.querySelector('#pBox');
  const buton = re => [...box.querySelectorAll('button')].find(b => re.test(b.textContent));
  for (let k = 0; k < 10; k++) {
    assert.match(box.textContent, new RegExp(`Întrebarea ${k + 1} din 10`));
    click(p, box.querySelector('.opt'));
    click(p, buton(k < 9 ? /Următoarea/ : /Vezi rezultatul/));
  }
  assert.match(box.textContent, /Rundă gata: \d+ din 10/);
  click(p, buton(/Rundă nouă/));
  assert.match(box.textContent, /Întrebarea 1 din 10/);
  assert.deepEqual(p.erori, []);
});

test('teorie: cuprins, iar „Verifică-te” pune 3 întrebări la capitol', () => {
  const p = deschidePagina({});
  assert.equal(p.d.querySelectorAll('#cuprins button').length, 9);
  const zone = [...p.d.querySelectorAll('#teorie .verif')];
  assert.equal(zone.length, 8);
  for (const z of zone) {
    click(p, z.querySelector('button'));
    assert.equal(z.querySelectorAll('.q').length, 3, z.closest('.card').querySelector('h2').textContent);
  }
  assert.deepEqual(p.erori, []);
});

test('„a fi” și desinențe: un timp pe rând, iar prima încercare intră în statistici', () => {
  const p = deschidePagina({});
  const scris = () => JSON.parse(p.w.localStorage.getItem('stat:ro') || '{"n":0}');
  click(p, p.d.querySelector('#afiHide'));
  const vizibile = () => [...p.d.querySelectorAll('#afiTables .tense')].filter(t => !t.hidden).map(t => t.dataset.id);
  assert.deepEqual(vizibile(), ['ip']);
  const box = p.d.querySelector('.tense[data-id="ip"]');
  box.querySelector('input').value = 'sunt';
  click(p, box.querySelector('[data-check]'));
  click(p, box.querySelector('[data-check]')); // a doua verificare nu se mai numără
  assert.equal(scris().n, 1);
  click(p, p.d.querySelector('#afiUrm'));
  assert.deepEqual(vizibile(), ['ii']);

  assert.equal(p.d.querySelector('#desSet').value, 'imp');
  click(p, p.d.querySelector('#desCheck')); // nimic colorat: nu se numără
  assert.equal(scris().n, 1);
  click(p, p.d.querySelector('#desWords .cell'));
  click(p, p.d.querySelector('#desCheck'));
  assert.equal(scris().n, 2);
  assert.match(scris().g[0].q, /Colorează desinența/);
  assert.deepEqual(p.erori, []);
});

test('exersare: nicio întrebare nu se repetă în aceeași rundă, la nicio bancă', () => {
  const p = deschidePagina({});
  const box = p.d.querySelector('#pBox'), sel = p.d.querySelector('#pBank');
  for (const { id } of p.w.__t.BANKS) {
    sel.value = id;
    sel.dispatchEvent(new p.w.Event('change'));
    for (let r = 0; r < 6; r++) {
      const vazute = [];
      while (box.querySelector('.q')) {
        vazute.push(box.querySelector('.q').innerHTML); // cu marcaj: aceeași propoziție, alt cuvânt îngroșat
        click(p, box.querySelector('.opt'));
        click(p, [...box.querySelectorAll('.btn')].at(-1));
      }
      assert.ok(vazute.length >= 8, `${id}: ${vazute.length}`);
      assert.equal(new Set(vazute).size, vazute.length, `${id}, runda ${r + 1}`);
      click(p, [...box.querySelectorAll('button')].at(-1)); // „Rundă nouă”, după „Mai încearcă greșelile”
    }
  }
  assert.deepEqual(p.erori, []);
});

test('punctele nu se pot lua din nou după „Ascunde formele” sau „Șterge tot”', () => {
  const p = deschidePagina({});
  const n = () => JSON.parse(p.w.localStorage.getItem('stat:ro') || '{"n":0}').n;
  for (let k = 0; k < 3; k++) {
    click(p, p.d.querySelector('#afiHide'));
    const box = p.d.querySelector('.tense[data-id="mia"]');
    box.querySelector('input').value = 'fii';
    click(p, box.querySelector('[data-check]'));
    click(p, p.d.querySelector('#desReset'));
    click(p, p.d.querySelector('#desWords .cell'));
    click(p, p.d.querySelector('#desCheck'));
  }
  assert.equal(n(), 2); // o formă de la „a fi” și un cuvânt colorat
});

test('conținut: în interiorul cuvintelor de colorat se scrie Â, nu Î', () => {
  const p = deschidePagina({});
  const set = p.d.querySelector('#desSet');
  for (const o of [...set.options].map(x => x.value)) {
    set.value = o;
    set.dispatchEvent(new p.w.Event('change'));
    for (const w of p.d.querySelectorAll('#desWords .cells')) assert.doesNotMatch(w.textContent.slice(0, -1), /.Î./, w.textContent);
  }
});

const INTREBARI = [
  ['care sunt modurile verbului', /Modurile personale sunt indicativ/],
  ['ce este adjectivul', /Adjectivul arată o însușire/],
  ['gradele de comparație ale adjectivului', /pozitiv; comparativ/],
  ['ce adjective nu au grade de comparație', /Unele adjective nu au grade/],
  ['ce e aia rădăcina', /partea fixă/],
  ['perfect simplu', /trecută și încheiată/],
  ['cum se formează perfectul compus', /„a avea” \(am, ai, a/],
  ['mai mult ca perfect', /înaintea altei acțiuni trecute/],
  ['ce e imperfectul', /neterminată/],
  ['cum se formează viitorul', /patru forme/],
  ['ce timp este am mers', /Nu pot analiza eu verbul/],
  ['ce timp este perfectul compus', /„a avea” \(am, ai, a/],
  ['ce timpuri are indicativul', /mai-mult-ca-perfect și viitor/],
  ['care e diferența dintre predicat verbal și nominal', /Predicatul verbal este un verb predicativ/],
  ['diferența dintre auxiliar și copulativ', /Auxiliarul ajută/],
  ['ce e complementul direct', /pe cine\?” sau „ce\?”/],
  ['diferența dintre complement direct și indirect', /Complementul indirect răspunde/],
  ['ce este circumstanțialul', /Circumstanțialul arată când/],
  ['cum aflu subiectul', /Partea principală de propoziție care arată cine/],
  ['ce e un verb copulativ', /Verb nepredicativ care leagă subiectul/],
  ['ce e conjunctivul', /acțiune posibilă, realizabilă/],
  ['ajută-mă', /Te ajut să faci pasul următor/],
];

test('robotul răspunde la întrebările firești ale unui copil', () => {
  const p = deschidePagina({});
  for (const [q, asteptat] of INTREBARI) {
    p.w.Robotel.ask(q);
    assert.match(p.d.querySelector('.helper-pop [data-rb="raspuns"]').textContent, asteptat, q);
  }
  assert.deepEqual(p.erori, []);
});

test('robotul: „Du-mă la răspuns” ajunge la un loc din lecție, nu la cuprins', async () => {
  const p = deschidePagina({});
  p.w.HTMLElement.prototype.scrollIntoView = () => {};
  for (const [q] of INTREBARI) {
    if (q.startsWith('ce timp este am') || q === 'ajută-mă') continue; // răspunsuri fără un loc anume în pagină
    p.d.querySelectorAll('.flash-found').forEach(e => e.classList.remove('flash-found'));
    p.w.Robotel.ask(q);
    click(p, p.d.querySelector('.helper-pop [data-rb="raspuns"] button'));
    await new Promise(r => setTimeout(r, 120));
    const gasit = p.d.querySelector('.flash-found');
    assert.ok(gasit, `${q}: nu găsește locul în pagină`);
    assert.ok(!gasit.closest('#cuprins'), `${q}: a sărit la cuprins`);
  }
});

test('la sfârșitul rundei greșelile se pot relua, iar sub răspunsul greșit apare regula din glosar', async () => {
  const p = deschidePagina({}), prinse = prinde(p), box = p.d.querySelector('#pBox'), sel = p.d.querySelector('#pBank');
  sel.value = 'grad'; sel.dispatchEvent(new p.w.Event('change'));
  while (box.querySelector('.q')) {
    click(p, optiune(p, box, prinse.at(-1), false)); await new Promise(r => setTimeout(r, 0));
    assert.match(box.querySelector('.fb.bad .rb-regula').textContent, /📖 Regula: (Pozitiv|Comparativ|Superlativ|Fără)/);
    click(p, [...box.querySelectorAll('.row .btn')].at(-1));
  }
  const reia = [...box.querySelectorAll('button')].find(b => /Mai încearcă greșelile \(10\)/.test(b.textContent)); assert.ok(reia); click(p, reia);
  assert.ok(box.querySelector('.q')); assert.match(box.textContent, /Întrebarea 1 din 10/); assert.deepEqual(p.erori, []);
});

test('testul neterminat se continuă după reîncărcare', () => {
  const p = deschidePagina({}); assert.equal(p.d.querySelector('#tCont'), null); click(p, p.d.querySelector('#tGo'));
  const box = p.d.querySelector('#tBox'); for (let k = 0; k < 3; k++) { click(p, box.querySelector('.opt')); click(p, [...box.querySelectorAll('.row .btn')].at(-1)); }
  const text = box.querySelector('.q').textContent, salvat = p.w.sessionStorage.getItem('ro:test');
  const r = deschide(HTML, { ganci: [['<body>', `<script>sessionStorage.setItem('ro:test', ${JSON.stringify(salvat).replace(/<\//g, '<\\/')})</script>`]] }); after(() => r.w.close());
  const b = r.d.querySelector('#tCont'); assert.match(b.textContent, /întrebarea 4 din 28/); click(r, b);
  assert.equal(r.d.querySelector('#tBox .q').textContent, text); assert.deepEqual(r.erori, []);
});
