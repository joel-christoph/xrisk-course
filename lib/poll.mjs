/* Times from which the students choose for a meeting without a time. A session can have its own list in "options". */
export const pollTimes = s => s.options || (new Date(`${s.start}T12:00Z`).getUTCDay() % 6 === 0 ? ['16:00', '18:00', '20:00'] : ['18:00', '19:00', '20:00', '21:00']);
