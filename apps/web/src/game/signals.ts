export class NearDeskSignal {
  private value = false;
  private readonly listeners = new Set<() => void>();

  get isNear() {
    return this.value;
  }

  set(next: boolean) {
    if (next === this.value) return;
    this.value = next;
    for (const l of this.listeners) l();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const nearDesk = new NearDeskSignal();
