import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEngine, bootModels, setEngine } from 'soukai';
import { bootSolidModels } from 'soukai-solid';

import Meal from './Meal';
import NutritionInformation from './NutritionInformation';
import Recipe from './Recipe';

describe('Meals', () => {

    let engine: InMemoryEngine;

    beforeEach(() => {
        bootSolidModels();
        bootModels({ Meal, NutritionInformation, Recipe });
        setEngine((engine = new InMemoryEngine()));
    });

    // See patches/soukai@*.patch. Without it, a part of the document stays behind
    // in the storage and the deleted meal comes back in other browsers.
    it('are deleted with their recipe and nutrition', async () => {
        const meal = new Meal({ consumedAt: new Date() });
        const recipe = meal.relatedRecipe.attach({ name: 'Porridge' });

        recipe.relatedNutrition.attach({ calories: 380 });

        await meal.save();

        const stored = (await Meal.find(meal.url)) as Meal;

        await stored.loadRelationIfUnloaded('recipe');
        await stored.recipe?.loadRelationIfUnloaded('nutrition');
        await stored.delete();

        expect(Object.values(engine.database).flatMap((documents) => Object.values(documents))).toEqual([]);
    });

});
