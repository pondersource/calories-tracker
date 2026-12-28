// Steps that the tests with the stand-in and the test with the real rs.js share.
const { expect } = require('@playwright/test');

/** The app and its storage run on this computer. Nothing outside of it is reached. */
async function blockOutside(context) {
    await context.route((url) => url.hostname !== 'localhost', (route) => route.abort());
}

const mealTitle = (page, name) => page.getByRole('heading', { name, exact: true });

/** Logs a meal of today, with 100 grams of each ingredient. */
async function logMeal(page, name, ingredients = []) {
    await page.getByRole('button', { name: 'Log meal', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: 'Log meal' });
    await dialog.getByRole('combobox', { name: 'Meal', exact: true }).fill(name);
    await page.keyboard.press('Enter');

    for (const ingredient of ingredients) {
        await dialog.getByRole('button', { name: 'Add ingredient', exact: true }).click();
        await dialog.getByPlaceholder('Ingredient').last().fill(ingredient);
        await page.keyboard.press('Enter');
    }

    await dialog.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(mealTitle(page, name)).toBeVisible();
}

/** Changes the only meal on the page. */
async function editMeal(page, changes) {
    await page.getByRole('button', { name: 'Edit', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: /^Edit / });
    for (const [label, value] of Object.entries(changes)) {
        await dialog.getByLabel(label, { exact: true }).fill(value);
    }

    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog).toHaveCount(0);
}

/** Waits until the sync that is going on has ended. */
async function synced(page) {
    await expect(page.getByText('Online', { exact: true })).toBeVisible();
}

module.exports = { blockOutside, editMeal, logMeal, mealTitle, synced };
