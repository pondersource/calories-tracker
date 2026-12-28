import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEngine, setEngine } from 'soukai';
import { SolidTypeIndex, bootSolidModels } from 'soukai-solid';

describe('Type indexes', () => {

    beforeEach(() => {
        bootSolidModels();
        setEngine(new InMemoryEngine());
    });

    // See patches/soukai-solid@*.patch. Without it, a storage with meals and ingredients
    // only registers the first of both, and the other can't be found in another browser.
    it('save registrations one after another', async () => {
        const typeIndex = await SolidTypeIndex.create({ url: 'https://alice.example/settings/privateTypeIndex' });

        await typeIndex.loadRelationIfUnloaded('registrations');

        const register = (instanceContainer: string, forClass: string) =>
            typeIndex.relatedRegistrations.create({ forClass: [forClass], instanceContainer });

        await register('https://alice.example/ingredients/', 'https://schema.org/MenuItem');
        await register('https://alice.example/meals/', 'https://schema.org/ConsumeAction');

        expect(typeIndex.isDirty()).toBe(false);
        expect(typeIndex.registrations.map((registration) => registration.exists())).toEqual([true, true]);
    });

});
