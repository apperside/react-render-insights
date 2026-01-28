import type { ComponentRenderInfo } from '../types';
import { getDOMNode } from '../fiber-utils';
import { logger } from '../utils/logger';
import {
  OVERLAY_VISIBLE_DURATION_MS,
  OVERLAY_FADE_DURATION_MS,
  OVERLAY_BORDER_WIDTH_PX,
  LABEL_OFFSET_PX,
  LABEL_BORDER_RADIUS_PX,
  LABEL_FONT_SIZE_PX,
  LABEL_PADDING_VERTICAL_PX,
  LABEL_PADDING_HORIZONTAL_PX,
} from '../constants';
import { positionOverlay, hasZeroDimensions } from './shared-utils';

export class ComponentOverlay {
  private overlays: HTMLElement[] = [];
  private hoverOverlay: HTMLElement | null = null;

  public highlight(info: ComponentRenderInfo): void {
    const domNode = getDOMNode(info.fiber);
    if (!domNode) return;

    const rect = domNode.getBoundingClientRect();
    if (hasZeroDimensions(rect)) return;

    const overlay = document.createElement('div');
    overlay.className = 'rri-overlay';
    positionOverlay(overlay, rect);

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
      }, OVERLAY_FADE_DURATION_MS);
    }, OVERLAY_VISIBLE_DURATION_MS);
  }

  public hoverHighlight(info: ComponentRenderInfo): void {
    // Remove existing hover overlay
    this.removeHoverHighlight();

    const domNode = getDOMNode(info.fiber);
    logger.debug(`hoverHighlight: ${info.componentName}, domNode: ${!!domNode}`);

    if (!domNode) return;

    const rect = domNode.getBoundingClientRect();
    if (hasZeroDimensions(rect)) return;

    const overlay = document.createElement('div');
    overlay.className = 'rri-hover-overlay';
    positionOverlay(overlay, rect);

    // Hover overlay styling - blue color for hover, more prominent
    overlay.style.border = `${OVERLAY_BORDER_WIDTH_PX}px solid #667eea`;
    overlay.style.backgroundColor = 'rgba(102, 126, 234, 0.1)';
    overlay.style.borderRadius = `${LABEL_BORDER_RADIUS_PX}px`;
    overlay.style.zIndex = '999998'; // Just below the inspector

    // Add label for hover
    const label = document.createElement('div');
    label.className = 'rri-hover-label';
    label.style.position = 'absolute';
    label.style.top = `-${LABEL_OFFSET_PX}px`;
    label.style.left = '0';
    label.style.backgroundColor = '#667eea';
    label.style.color = 'white';
    label.style.padding = `${LABEL_PADDING_VERTICAL_PX}px ${LABEL_PADDING_HORIZONTAL_PX}px`;
    label.style.borderRadius = `${LABEL_BORDER_RADIUS_PX}px`;
    label.style.fontSize = `${LABEL_FONT_SIZE_PX}px`;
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
