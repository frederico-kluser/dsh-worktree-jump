/**
 * Scoped stylesheet for dsh-worktree-jump, mounted once while the browser
 * plugin is active and removed on disposal. Every color, radius, border, focus
 * ring, and font token comes straight from the DeepSeek Harness design system
 * (`--dsw-*` / `--ds-*`), mirroring `HeroShell`, `AgentPresetSeat`,
 * `WorktreeToggle`, `OpenTargetButton`, and `WorktreeNameDialog`.
 * @module worktree-jump/client/styles
 */
/**
 * Mount the plugin's stylesheet once into `document.head` and return a
 * disposer that removes it when the plugin unloads or reloads.
 * @returns disposer removing the injected `<style>` element.
 */
export declare function mountWorktreeStyles(): () => void;
