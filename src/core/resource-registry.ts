import type {
  DisposableResource,
  ResourceInspectionReport,
  ResourceKind,
  ResourceSnapshotEntry,
} from './types';

const ALL_RESOURCE_KINDS: ReadonlyArray<ResourceKind> = [
  'shader',
  'program',
  'vertex-buffer',
  'index-buffer',
  'vertex-array',
  'texture',
  'cube-texture',
  'framebuffer',
  'renderbuffer',
];

let nextResourceCounter = 0;

export function allocateResourceId(kind: ResourceKind): string {
  nextResourceCounter += 1;
  return `${kind}-${nextResourceCounter}`;
}

/**
 * Tracks all allocated GPU resources for leak inspection and deterministic batch disposal.
 */
export class ResourceRegistry {
  private readonly items = new Map<string, DisposableResource>();

  register<T extends DisposableResource>(resource: T): T {
    this.items.set(resource.id, resource);
    return resource;
  }

  unregister(id: string): void {
    this.items.delete(id);
  }

  get activeCount(): number {
    return this.items.size;
  }

  inspect(): ResourceInspectionReport {
    const byKind = Object.fromEntries(ALL_RESOURCE_KINDS.map((k) => [k, 0])) as Record<
      ResourceKind,
      number
    >;
    const resources: ResourceSnapshotEntry[] = [];
    let totalEstimatedBytes = 0;

    for (const item of this.items.values()) {
      if (item.isDisposed()) continue;
      byKind[item.kind] += 1;
      const bytes = item.byteSize ?? 0;
      totalEstimatedBytes += bytes;
      resources.push({
        id: item.id,
        kind: item.kind,
        label: item.label ?? null,
        byteSize: bytes,
        createdAt: item.createdAt,
      });
    }

    return {
      totalActive: resources.length,
      totalEstimatedBytes,
      byKind,
      resources,
    };
  }

  disposeKind(kind: ResourceKind): number {
    let count = 0;
    for (const item of Array.from(this.items.values())) {
      if (item.kind === kind && !item.isDisposed()) {
        item.dispose();
        count += 1;
      }
      if (item.isDisposed()) {
        this.items.delete(item.id);
      }
    }
    return count;
  }

  disposeAll(): number {
    let count = 0;
    for (const item of Array.from(this.items.values())) {
      if (!item.isDisposed()) {
        item.dispose();
        count += 1;
      }
    }
    this.items.clear();
    return count;
  }
}
