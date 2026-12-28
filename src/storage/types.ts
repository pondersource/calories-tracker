import type { AuthSession } from '@aerogel/plugin-solid';

export type UserProfile = AuthSession['user'];

interface StorageModule {
    root: string;
    onChange?(callback: (change: { origin: string }) => unknown): () => void;
}

/** What connectApp() of the data modules returns. */
export interface StorageConnection {
    api: StorageModule & {
        nativeSolidDocuments?: boolean;
        adapter?: StorageModule;
    };
    rs: {
        setBackend(name: string): void;
        solid: { setAuthURL(url: string): void; connect(): Promise<void> };
    };
    fetch: typeof fetch;
    restore(): Promise<UserProfile | null>;
    onUser(listener: (user: UserProfile | null) => void): () => void;
    open(): void;
    disconnect(): void;
}
