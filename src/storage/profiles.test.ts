import { describe, expect, it } from 'vitest';

import { mergeProfiles } from './profiles';
import type { UserProfile } from './types';

const connected: UserProfile = {
    webId: 'https://alice.example/card#me',
    name: 'My storage',
    cloaked: false,
    storageUrls: ['https://alice.example/chosen/'],
    writableProfileUrl: null,
};
const known: UserProfile = {
    webId: 'https://alice.example/card#me',
    name: 'Alice',
    cloaked: false,
    storageUrls: ['https://alice.example/', 'https://alice.example/chosen/'],
    writableProfileUrl: 'https://alice.example/card',
    privateTypeIndexUrl: 'https://alice.example/settings/privateTypeIndex',
};

describe('Storage profiles', () => {

    it('keeps the chosen Pod and the known type index', () => {
        expect(mergeProfiles(connected, known)).toEqual({ ...known, storageUrls: connected.storageUrls });
    });

    it('ignores the profile of someone else', () => {
        const other = { ...known, webId: 'https://bob.example/card#me' };

        expect(mergeProfiles(connected, other)).toEqual(connected);
        expect(mergeProfiles(connected)).toEqual(connected);
    });

});
