import { Injectable, signal, effect, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private document = inject(DOCUMENT);
  private readonly storageKey = 'app-dark-mode';

  darkMode = signal<boolean>(this.getInitialTheme());

  constructor() {
    effect(() => {
      const isDark = this.darkMode();
      const htmlEl = this.document.documentElement;

      htmlEl.classList.toggle('dark-theme', isDark);
      htmlEl.style.colorScheme = isDark ? 'dark' : 'light';
      localStorage.setItem(this.storageKey, String(isDark));
    });
  }

  toggle(): void {
    this.darkMode.update((current) => !current);
  }

  private getInitialTheme(): boolean {
    const saved = localStorage.getItem(this.storageKey);
    if (saved !== null) {
      return saved === 'true';
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  }
}