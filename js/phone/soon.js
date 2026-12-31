// Small jobs done between frames, a few milliseconds' worth at a time, so painting a screen
// full of marbles never makes the phone stutter.
const jobs = []; let busy = false;
function work() { const t = performance.now(); while (jobs.length && performance.now() - t < 9) jobs.shift()(); if (jobs.length) setTimeout(work, 12); else busy = false; }
export function soon(job) { jobs.push(job); if (!busy) { busy = true; setTimeout(work, 0); } }
