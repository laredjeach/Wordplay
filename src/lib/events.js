export class EventEmitter {
  constructor() {
    this._handlers = {};
  }

  on(event, fn) {
    (this._handlers[event] ||= []).push(fn);
    return this;
  }

  off(event, fn) {
    const list = this._handlers[event];
    if (!list) return this;
    this._handlers[event] = list.filter(f => f !== fn);
    return this;
  }

  emit(event, ...args) {
    for (const fn of this._handlers[event] || []) {
      fn(...args);
    }
    return this;
  }
}
