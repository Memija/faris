type Listener = () => void;

/** Minimal observable used by every store (React subscribes via useSyncExternalStore). */
export class Emitter {
  version = 0;
  private listeners = new Set<Listener>();

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = () => this.version;

  emit() {
    this.version++;
    for (const l of this.listeners) l();
  }
}

/** A tiny state container for plain objects. */
export class Store<T extends object> extends Emitter {
  private value: T;

  constructor(initial: T) {
    super();
    this.value = initial;
  }

  get = () => this.value;

  set(patch: Partial<T> | ((current: T) => Partial<T>)) {
    const next = typeof patch === 'function' ? patch(this.value) : patch;
    this.value = { ...this.value, ...next };
    this.emit();
  }
}
