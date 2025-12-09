const q = [];
export function enqueue(job) { q.push(job); }
export function dequeue() { return q.shift(); }
export function size() { return q.length; }
