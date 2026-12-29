// Undo / redo over snapshots of the effect stack. Live slider dragging mutates state without committing;
// commit() runs on release so one drag == one undo step.
import { state, emit, bumpIds } from './state.js';

const snap = () => JSON.stringify({ stack: state.stack, selectedId: state.selectedId });
const sameStack = (a, b) => JSON.stringify(JSON.parse(a).stack) === JSON.stringify(JSON.parse(b).stack);
let past = [];
let future = [];
let last = snap();

const restore = (s) => {
  const o = JSON.parse(s);
  state.stack = o.stack;
  state.selectedId = o.selectedId;
  bumpIds(state.stack);
  last = s;
  emit('structure');
  emit('history');
};

export const history = {
  commit() {
    const now = snap();
    if (now === last) return;
    if (sameStack(now, last)) { last = now; return; } // selecting something is not an edit
    past.push(last);
    if (past.length > 200) past.shift();
    future = [];
    last = now;
    emit('history');
  },
  undo() {
    // include uncommitted live edits
    this.commit();
    if (!past.length) return;
    future.push(last);
    restore(past.pop());
  },
  redo() {
    if (!future.length) return;
    past.push(last);
    restore(future.pop());
  },
  canUndo: () => past.length > 0 || !sameStack(snap(), last),
  canRedo: () => future.length > 0,
  clear() { past = []; future = []; last = snap(); emit('history'); },
};
