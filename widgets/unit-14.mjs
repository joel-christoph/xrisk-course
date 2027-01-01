/* Unit 14: which risks does international law cover? The student chooses first, then compares with one table of all rules. */
import { put, ref, src, think, thoughts, keep, kept } from './kit.mjs';
/* risk, rules, binding, with checks (y yes, p partly, n no), more */
const R = [
  ['Nuclear weapons', 'Non-Proliferation Treaty (NPT) and Treaty on the Prohibition of Nuclear Weapons (TPNW)', 'p', 'p', 'The TPNW binds no state with nuclear weapons. New START, the last treaty between the USA and Russia about their weapons, ended on 5 February 2026.'],
  ['Chemical weapons', 'Chemical Weapons Convention', 'y', 'y', 'An organization in The Hague inspects factories and stocks.'],
  ['Biological weapons', 'Biological Weapons Convention', 'y', 'n', 'The convention forbids the weapons, but it has no way to check whether states obey.'],
  ['Pandemics', 'International Health Regulations of the WHO', 'y', 'p', 'States have to report dangerous outbreaks. The WHO cannot force them. The Pandemic Agreement of May 2025 is not in force yet.'],
  ['Disasters', 'Sendai Framework', 'n', 'n', 'It is a political promise. States use it mostly for natural hazards.'],
  ['Dangerous chemicals', 'REACH regulation of the European Union; Stockholm, Basel and Minamata Conventions', 'p', 'y', 'REACH is strict, but it applies only in Europe. Worldwide, the three conventions cover only some substances and waste.'],
  ['Lethal autonomous weapons', '', 'n', 'n', 'States have talked about rules for years. There is still no treaty. In November 2026, they agreed to work on a text for two more years. They have not decided whether it will be binding.'],
  ['Advanced AI', 'No treaty on safety', 'n', 'n', 'Global rules on safety remain largely voluntary. In 2024, the Council of Europe opened a convention on AI for signature. It protects human rights and democracy.']
];
const W = { y: ['Yes', 'yes'], p: ['Partly', 'some'], n: ['No', 'no'] }, points = r => [r[2], r[3]].reduce((n, x) => n + { y: 2, p: 1, n: 0 }[x], 0);
export default el => {
  const old = kept('u14'), mine = new Set(Array.isArray(old) ? old : []);
  const $ = put(el, `<div class="stack" data-guess><p id="u14-q">Which of these eight risks have rules that bind states worldwide and are checked? Choose them, then compare.</p><div class="seg" role="group" aria-labelledby="u14-q">${R.map(([a], i) => `<label><input type="checkbox" value="${i}">${a}</label>`).join('')}</div><p><button type="button" class="btn small-b" data-go>Compare</button></p></div>
<div class="stack" data-t hidden><p class="say" tabindex="-1"></p><p class="small">Open a row to read more.</p><ul class="w-gaps"></ul><p><button type="button" class="quiet-b" data-again>Start again</button></p>${think(14, 'gap', 'Which gap would you close first? With which legal instrument?')}</div>
${src(`<p>Sources: the introduction to this unit and ${ref('u13-r1', 'Rhodes and Kemp (2024)').replace('#u13', '../13/#u13')} in Unit 13. Pandemic Agreement: ${ref('u10-r19', 'World Health Organization (2025)').replace('#u10', '../10/#u10')} in Unit 10. Autonomous weapons: <a href="https://www.diplomacy.edu/updates/ccw-review-conference-autonomous-weapons-mandate/" rel="noopener">report by Diplo</a>. Convention on AI: <a href="https://www.coe.int/en/web/artificial-intelligence/the-framework-convention-on-artificial-intelligence" rel="noopener">Council of Europe</a>. The table simplifies and shows the state of December 2026. “Partly” means that the rule binds only some states, that it covers only a part of the risk or that the checks are limited.</p>`)}`);
  /* The risk with the best rules comes first, so that the gaps stand together at the end */
  const show = focus => {
    const n = mine.size; $('[data-guess]').hidden = true; $('[data-t]').hidden = false;
    $('.say').innerHTML = `${n === 1 && mine.has(1) ? '<b class="good">Yes, only this one has such rules.</b>' : `<b>Only one of the eight has such rules.</b> You chose ${n}.`} Only chemical weapons have a worldwide ban with inspections. Three of the eight risks have no binding rule: disasters, autonomous weapons and the safety of advanced AI.`;
    $('.w-gaps').innerHTML = R.map((r, i) => [r, i]).sort((a, b) => points(b[0]) - points(a[0])).map(([[a, t, b, c, x], i]) => `<li><details><summary><span class="w-n"><span>${a}</span>${mine.has(i) ? ' <span class="tag">Your guess</span>' : ''}</span><span class="w-st ${W[b][1]}">Binding: <b>${W[b][0]}</b></span><span class="w-st ${W[c][1]}">Checks: <b>${W[c][0]}</b></span></summary><div class="small"><p>${t || 'No treaty'}</p><p>${x}</p></div></details></li>`).join('');
    if (focus) $('.say').focus();
  };
  $('[data-go]').addEventListener('click', () => { mine.clear(); $.all('[data-guess] :checked').forEach(c => mine.add(+c.value)); keep('u14', [...mine]); show(true); });
  $('[data-again]').addEventListener('click', () => { mine.clear(); keep('u14', undefined); $.all('[data-guess] input').forEach(c => { c.checked = false; }); $('[data-t]').hidden = true; $('[data-guess]').hidden = false; $('[data-guess] input').focus(); });
  if (Array.isArray(old)) show(); thoughts($);
};
