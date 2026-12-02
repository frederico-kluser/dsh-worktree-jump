/**
 * Scoped stylesheet for dsh-worktree-jump, mounted once while the browser
 * plugin is active and removed on disposal. Every color, radius, border, focus
 * ring, and font token comes straight from the DeepSeek Harness design system
 * (`--dsw-*` / `--ds-*`), mirroring `HeroShell`, `AgentPresetSeat`,
 * `WorktreeToggle`, `OpenTargetButton`, and `WorktreeNameDialog`.
 * @module worktree-jump/client/styles
 */
const STYLE_ATTR = 'data-dsh-worktree-jump-styles';
const CSS_TEXT = `
.dsh-wj-anchor {
  display: inline-flex;
  flex: none;
  min-width: 0;
  max-width: 100%;
  align-items: center;
}

/* Hero trigger: matches WorkspaceChip / AgentPresetSeat / WorktreeToggle (28px, radius-sm). */
.dsh-wj-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 240px;
  height: 28px;
  padding: 0 8px;
  border: none;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.dsh-wj-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
}

@media (hover: hover) {
  .dsh-wj-trigger:not(:disabled):hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.dsh-wj-trigger:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

.dsh-wj-trigger:disabled {
  cursor: progress;
  opacity: 0.72;
}

/* Header trigger (active conversations): compact 24px framed utility matching OpenTargetButton. */
.dsh-wj-trigger-header {
  height: 24px;
  max-width: 200px;
  padding: 0 6px;
  gap: 4px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  font-size: 12px;
  line-height: 18px;
}

.dsh-wj-trigger-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-secondary);
}

.dsh-wj-trigger-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-wj-count {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.dsh-wj-count-running {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}

.dsh-wj-chevron {
  flex: none;
  color: var(--dsw-alias-label-caption);
  transition: transform 120ms ease;
}

.dsh-wj-chevron-open {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .dsh-wj-chevron {
    transition: none;
  }
}

/* Switcher popover menu card (portaled to document.body). */
.dsh-wj-menu {
  width: min(352px, calc(100vw - 24px));
}

.dsh-wj-menu-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
}

.dsh-wj-menu-note {
  padding: 4px 8px 6px;
  margin-bottom: 2px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 15px;
  white-space: normal;
}

.dsh-wj-menu-rows {
  max-height: 312px;
  overflow-y: auto;
  padding: 0 0 2px;
}

.dsh-wj-group + .dsh-wj-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}

.dsh-wj-group-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px 3px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 15px;
  font-weight: 500;
}

.dsh-wj-group-count {
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-caption);
}

/* Two-line scannable worktree row inside MenuItemButton. */
.dsh-wj-row {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  width: 100%;
  padding: 1px 0;
}

.dsh-wj-row-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  width: 100%;
}

.dsh-wj-row-branch {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ds-font-family-code);
  font-size: 12.5px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dsh-wj-tag {
  flex: none;
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  font-weight: 500;
}

.dsh-wj-tag-accent {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}

.dsh-wj-row-trail {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.dsh-wj-age {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}

.dsh-wj-check {
  flex: none;
  color: var(--dsw-alias-state-business-primary);
}

.dsh-wj-row-sub {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 11px;
  line-height: 15px;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-wj-row-path {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ds-font-family-code);
}

.dsh-wj-row-sep {
  flex: none;
  color: var(--dsw-alias-label-caption);
}

.dsh-wj-row-meta {
  flex: 0 2 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-wj-empty {
  padding: 10px 8px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  white-space: normal;
}

.dsh-wj-footer-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.dsh-wj-footer-hint {
  margin-left: auto;
  font-family: var(--ds-font-family-code);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Create-worktree modal form: mirrors DSH WorktreeNameDialog. */
.dsh-wj-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.dsh-wj-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 500;
}

.dsh-wj-field {
  box-sizing: border-box;
  width: 100%;
}

.dsh-wj-field input {
  font-family: var(--ds-font-family-code);
  font-size: 13px;
}

.dsh-wj-field-invalid {
  border-color: var(--dsw-alias-state-error-primary) !important;
}

.dsh-wj-message {
  min-height: 18px;
  margin: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.dsh-wj-message-error {
  color: var(--dsw-alias-state-error-primary);
}

.dsh-wj-exists-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  margin-top: 2px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
}

.dsh-wj-exists-copy {
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  font-family: var(--ds-font-family-code);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-wj-exists-action {
  flex: none;
  white-space: nowrap;
}

.dsh-wj-context {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  min-width: 0;
}

.dsh-wj-context-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  font-size: 12px;
  line-height: 18px;
}

.dsh-wj-context-key {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-wj-context-val {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ds-font-family-code);
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
}

.dsh-wj-modal-action {
  min-width: 72px;
}

.dsh-wj-error-body {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .dsh-wj-trigger {
    max-width: 150px;
  }
  .dsh-wj-trigger-header {
    max-width: 120px;
  }
}

@media (pointer: coarse) {
  .dsh-wj-field input {
    font-size: 16px;
  }
}
`;
/**
 * Mount the plugin's stylesheet once into `document.head` and return a
 * disposer that removes it when the plugin unloads or reloads.
 * @returns disposer removing the injected `<style>` element.
 */
export function mountWorktreeStyles() {
    if (typeof document === 'undefined' || document.head === null)
        return () => { };
    let element = document.head.querySelector(`style[${STYLE_ATTR}]`);
    if (element === null) {
        element = document.createElement('style');
        element.setAttribute(STYLE_ATTR, '');
        document.head.appendChild(element);
    }
    element.textContent = CSS_TEXT;
    return () => {
        element.remove();
    };
}
//# sourceMappingURL=styles.js.map