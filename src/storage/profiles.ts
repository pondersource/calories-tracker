import type { UserProfile } from './types';

/** Complete the identity of a connection with what we know about the same person, but keep its storage. */
export function mergeProfiles(connected: UserProfile, known?: UserProfile | null): UserProfile {
    if (known?.webId !== connected.webId) {
        return connected;
    }

    return { ...connected, ...known, storageUrls: connected.storageUrls };
}
