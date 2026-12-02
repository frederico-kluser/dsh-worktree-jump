/**
 * HTTP surface of the plugin: three exact routes on the composition's web
 * server, each registered with the explicit `auth: 'required'` admission
 * policy. The host admits every request before this module runs (the
 * connection service answers `webserver/authorize` with the Host/Origin fence
 * against DNS rebinding + browser authentication), so the handlers own only
 * method guards, wire-level body validation, and the business logic.
 *
 * - `GET  /dsh-worktree/status?sessionId=<id>` — repository facts the button
 *   gates on (git repo? root? branch? existing worktrees? worktree root).
 * - `POST /dsh-worktree/create` — `{ sessionId, name }`: create the worktree,
 *   fork the conversation into it, and answer with the child Session id.
 * @module dsh-worktree-jump/routes
 */
import type { WebServerLike } from './host-services.ts';
import { type WorktreeErrorPayload } from './shared.ts';
/** Parse one create body: JSON object with non-empty string sessionId and a name. */
export declare function parseCreateBody(text: string): {
    sessionId: string;
    name: string;
} | null;
/** Parse one start body: JSON object with non-empty string sessionId and path. */
export declare function parseStartBody(text: string): {
    sessionId: string;
    path: string;
} | null;
/** Map one operation failure to its wire status and structured body. */
export declare function wireErrorOf(error: unknown): {
    status: number;
    body: WorktreeErrorPayload;
};
/** Dependencies the routes read through, already resolved from the context. */
export interface WorktreeRouteDeps {
    readonly host: import('./service.ts').WorktreeHost;
    readonly config: {
        worktreeRoot?: string;
        gitTimeoutMs: number;
    };
}
/**
 * Register the status, create, and start routes as effects on the
 * composition's web server. Every registration declares `auth: 'required'`,
 * so the host admits (Host/Origin fence + browser authentication) before any
 * handler runs; an unauthenticated caller never reaches this module.
 * @param webServer - the composition's web-server service.
 * @param deps - host capability set and configuration.
 * @returns a disposer that removes both routes.
 */
export declare function registerWorktreeRoutes(webServer: WebServerLike, deps: WorktreeRouteDeps): () => void;
