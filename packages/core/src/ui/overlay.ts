import type { ComponentRenderInfo } from '../types';
import { getDOMNode } from '../fiber-utils';

export class ComponentOverlay {
  private overlays: HTMLElement[] = [];
  private hoverOverlay: HTMLElement | null = null;

  public highlight(info: ComponentRenderInfo): void {
    const domNode = getDOMNode(info.fiber);
    if (!domNode) return;

    const rect = domNode.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const overlay = document.createElement('div');
    overlay.className = 'rri-overlay';
    overlay.style.top = `${rect.top}px`;
    overlay.style.left = `${rect.left}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;

    // Color based on change type
    const color = this.getColorForChanges(info.changes);
    overlay.style.borderColor = color;
    overlay.style.backgroundColor = color + '20'; // 20% opacity

    // Add label
    const label = document.createElement('div');
    label.className = 'rri-overlay-label';
    label.style.backgroundColor = color;
    label.textContent = `${info.componentName} (#${info.renderCount})`;
    overlay.appendChild(label);

    document.body.appendChild(overlay);
    this.overlays.push(overlay);

    // Remove after animation
    setTimeout(() => {
      overlay.style.opacity = '0';
      setTimeout(() => {
        overlay.remove();
        const index = this.overlays.indexOf(overlay);
        if (index > -1) this.overlays.splice(index, 1);
      }, 300);
    }, 1500);
  }

  public hoverHighlight(info: ComponentRenderInfo): void {
    // Remove existing hover overlay
    this.removeHoverHighlight();

    const domNode = getDOMNode(info.fiber);
    if (!domNode) return;

    const rect = domNode.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const overlay = document.createElement('div');
    overlay.className = 'rri-hover-overlay';
    overlay.style.top = `${rect.top}px`;
    overlay.style.left = `${rect.left}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;

    // Hover overlay styling - blue color for hover, more prominent
    overlay.style.border = '2px solid #667eea';
    overlay.style.backgroundColor = 'rgba(102, 126, 234, 0.1)';
    overlay.style.borderRadius = '4px';
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '999998'; // Just below the inspector

    // Add label for hover
    const label = document.createElement('div');
    label.className = 'rri-hover-label';
    label.style.position = 'absolute';
    label.style.top = '-24px';
    label.style.left = '0';
    label.style.backgroundColor = '#667eea';
    label.style.color = 'white';
    label.style.padding = '2px 6px';
    label.style.borderRadius = '3px';
    label.style.fontSize = '11px';
    label.style.fontWeight = '600';
    label.style.whiteSpace = 'nowrap';
    label.textContent = `${info.componentName} (#${info.renderCount})`;
    overlay.appendChild(label);

    document.body.appendChild(overlay);
    this.hoverOverlay = overlay;
  }

  public removeHoverHighlight(): void {
    if (this.hoverOverlay) {
      this.hoverOverlay.remove();
      this.hoverOverlay = null;
    }
  }

  private getColorForChanges(changes: any[]): string {
    const hasHookChange = changes.some(c => c.type === 'hook');
    const hasPropChange = changes.some(c => c.type === 'props');
    const hasStateChange = changes.some(c => c.type === 'state');

    if (hasHookChange) return '#FF6B6B'; // Red
    if (hasPropChange) return '#4ECDC4'; // Teal
    if (hasStateChange) return '#FFE66D'; // Yellow
    return '#95E1D3'; // Green (parent update)
  }

  public clear(): void {
    this.overlays.forEach(overlay => overlay.remove());
    this.overlays = [];
    this.removeHoverHighlight();
  }
}
