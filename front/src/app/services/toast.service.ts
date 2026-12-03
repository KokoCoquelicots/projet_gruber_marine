import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'added' | 'removed' | 'neutral';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  readonly toasts = signal<readonly ToastMessage[]>([]);

  show(text: string, tone: ToastMessage['tone'] = 'neutral', durationMs = 3000): void {
    const id = this.nextId++;
    this.toasts.update((current) => [...current.slice(-2), { id, text, tone }]);

    const timer = setTimeout(() => this.dismiss(id), durationMs);
    this.timers.set(id, timer);
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.toasts.update((current) => current.filter((item) => item.id !== id));
  }
}
