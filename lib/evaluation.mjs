/* The questions of the evaluation. The page, the team area and the server use the same list. */
const A = ['I agree', 'I partly agree', 'I partly disagree', 'I disagree'];
export const FORM = [
  { id: 'aim', type: 'one', text: 'I knew what each unit wanted me to learn.', options: A }, { id: 'links', type: 'one', text: 'The course showed me how the risks are connected.', options: A }, { id: 'level', type: 'one', text: 'The level of the readings was', options: ['too easy', 'right for me', 'too difficult'] },
  { id: 'time', type: 'one', text: 'How many hours did you study in a typical week?', options: ['less than 5', '5 to 10', '11 to 15', 'more than 15'] }, { id: 'help', type: 'one', text: 'What helped you most?', options: ['Lectures', 'Readings', 'Exercises', 'Consultations', 'Simulations'] }, { id: 'sim', type: 'one', text: 'The simulations changed how I think about the subject.', options: A },
  { id: 'site', type: 'one', text: 'I found everything on this website quickly.', options: A }, { id: 'keep', type: 'text', text: 'What should stay as it is?' }, { id: 'change', type: 'text', text: 'What should we change?' }
];
/* What the server accepts from one person: only these questions, for a choice its number, for a text at most 2000 characters. Otherwise one person could spoil the results of all. */
export const accept = r => Object.fromEntries(FORM.flatMap(q => { const x = r?.[q.id]; if (q.type === 'text') return typeof x === 'string' && x.trim() ? [[q.id, x.trim().slice(0, 2000)]] : []; return Number.isInteger(x) && x >= 0 && x < q.options.length ? [[q.id, x]] : []; }));
/* The results of the group: how often each choice was taken, and all texts. The texts are in alphabetical order, so nobody can see which two texts come from the same person. */
export const results = l => Object.fromEntries(FORM.map(q => [q.id, q.type === 'text' ? l.map(r => r[q.id]).filter(Boolean).sort((a, b) => a.localeCompare(b)) : q.options.map((o, i) => l.filter(r => r[q.id] === i).length)]));
