export type StoreListener = () => void

export class ExternalStore<T extends object> {
  private state: T
  private readonly listeners = new Set<StoreListener>()

  constructor(initialState: T) {
    this.state = initialState
  }

  getSnapshot = (): T => this.state

  subscribe = (listener: StoreListener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  set(patch: Partial<T>): void {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }

  replace(state: T): void {
    this.state = state
    for (const listener of this.listeners) listener()
  }
}
