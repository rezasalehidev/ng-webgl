import { Injectable, signal } from '@angular/core';
import type { WebGLRenderer } from '../core/renderer';
import type { ResourceInspectionReport } from '../core/types';

@Injectable({
  providedIn: 'root',
})
export class NgWebGLService {
  private readonly registry = new Map<string, WebGLRenderer>();
  readonly rendererIds = signal<ReadonlyArray<string>>([]);

  register(id: string, renderer: WebGLRenderer): void {
    this.registry.set(id, renderer);
    this.rendererIds.set(Array.from(this.registry.keys()));
  }

  unregister(id: string): void {
    this.registry.delete(id);
    this.rendererIds.set(Array.from(this.registry.keys()));
  }

  getRenderer(id: string): WebGLRenderer | undefined {
    return this.registry.get(id);
  }

  inspectAllResources(): Readonly<Record<string, ResourceInspectionReport>> {
    const out: Record<string, ResourceInspectionReport> = {};
    for (const [id, renderer] of this.registry.entries()) {
      out[id] = renderer.inspectResources();
    }
    return out;
  }

  disposeAll(): void {
    for (const renderer of this.registry.values()) {
      renderer.dispose();
    }
    this.registry.clear();
    this.rendererIds.set([]);
  }
}
