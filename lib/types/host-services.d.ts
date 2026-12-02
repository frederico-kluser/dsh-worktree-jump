/**
 * Narrowed host service contracts the plugin reads across boundaries. Types
 * only — the real declarations live in the corresponding `@deepseek-ai`
 * packages; these slices are mirrored for the narrowed-call style the plugin
 * uses (explicit local interfaces over `Reflect.get`).
 * @module dsh-worktree-jump/host-services
 */
import type { SessionId } from '@deepseek-ai/dsh-session/types';
import type { SessionEvent } from '@deepseek-ai/dsh-session/types';
import type { AgentSetup } from './host-types.ts';
/** One exact Session observation, narrowed from `SessionObservation` (Disposable). */
export interface SessionObservationLike extends Disposable {
    readonly header: {
        readonly id: SessionId;
        readonly cwd?: string;
        readonly origin?: 'subagent';
    };
    readonly inheritedEventCount: number;
    readonly events: readonly SessionEvent[];
    readonly projections?: {
        readonly values: {
            readonly agentPreset?: string;
            readonly [key: string]: unknown;
        };
    } | undefined;
}
/**
 * The session-query engine slice the plugin uses: exact observations. The
 * real service is a Cordis `Service` (`sessionQuery`), so it is injectable.
 */
export interface SessionQueryEngineLike {
    /**
     * Observe one exact immutable Session cut.
     * @param sessionId - session identity.
     * @returns the observation; rejects when the session is unknown.
     */
    observeSession(sessionId: SessionId): Promise<SessionObservationLike>;
}
/**
 * The web-server slice the plugin registers routes on. Route admission is
 * host-owned: the webserver applies the registration's `auth` policy before
 * the handler (the composition's connection service answers
 * `webserver/authorize` with the Host/Origin fence and browser
 * authentication), so the plugin declares `auth: 'required'` and never fences
 * a request itself.
 */
export interface WebServerLike {
    register(route: {
        kind: 'exact' | 'prefix';
        path: string;
        /** Admission policy: these routes are only served to an authenticated peer. */
        auth?: 'required';
        handler: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void | Promise<void>;
    }): () => void;
}
/** The agents registry slice: create with cwd override. */
export interface AgentsRegistryLike {
    create(options: {
        sessionId: SessionId;
        seed?: readonly SessionEvent[];
        inheritedEventCount?: number;
        meta?: {
            readonly cwd?: string;
            readonly parentSession?: SessionId;
            readonly isSeeded?: boolean;
            readonly agentPreset?: string;
        };
        agentOptions?: {
            readonly provider: string;
            readonly model: string;
        };
        setup?: AgentSetup;
    }): Promise<unknown>;
}
