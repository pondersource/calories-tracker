// Calories Tracker on the stand-in for rs.js, so without a storage server. remotestorage.spec.cjs uses the real one.
const { createHash } = require('node:crypto');
const { test: base, expect } = require('@playwright/test');
const { fixtures } = require('./rs-stub/playwright.cjs');
const { blockOutside, editMeal, logMeal, mealTitle, synced } = require('./app.cjs');

const root = 'https://calories-tracker.storage.pondersource.invalid/';
const schema = 'https://schema.org/';

const test = base.extend(fixtures).extend({
    context: async ({ context }, use) => {
        await blockOutside(context);
        await use(context);
    },
    newDevice: async ({ newDevice }, use) => {
        await use(async (options) => {
            const page = await newDevice(options);
            await blockOutside(page.context());
            return page;
        });
    },
});

test.use({ rsScript: '**/storage/remotestorage-all.js' });

/** The data module names each file after the address of the document in it. */
const pathOf = (url) => '/calories-tracker/_rs/resources/url-' + createHash('sha256').update(url).digest('hex');

/** The statements in the saved documents of a folder that have this name in them. */
function saved(storage, folder, name) {
    return storage
        .paths('/calories-tracker/_rs/resources/')
        .map((path) => ({ path, ...storage.json(path) }))
        .filter(({ url }) => url.startsWith(root + folder) && url !== root + folder)
        .map(({ path, url, resource }) => ({ path, url, text: resource.triples.join('\n') }))
        .filter(({ text }) => text.includes(`<${schema}name> ${JSON.stringify(name)}`));
}

const savedMeals = (storage, name) => saved(storage, 'meals/', name);
const savedIngredients = (storage, name) => saved(storage, 'ingredients/', name);

async function connect(page, storage) {
    await page.locator('button.rs-choose-rs').click();
    await page.getByPlaceholder('user@provider.com').fill(storage.userAddress);
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
}

test('a meal is saved, and its changes follow', async ({ page, storage }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto('/');
    await logMeal(page, 'Pisto', ['Eggplant', 'Onion']);
    await expect.poll(() => savedMeals(storage, 'Pisto')).toHaveLength(1);
    const [{ path, url, text }] = savedMeals(storage, 'Pisto');
    expect(path).toBe(pathOf(url));
    expect(storage.contentType(path)).toMatch(/^application\/json/);
    expect(text).toContain(`<${schema}ConsumeAction>`);
    expect(text).toContain(`<${schema}recipeIngredient> "100g Eggplant"`);
    expect(text).toContain(`<${schema}recipeIngredient> "100g Onion"`);
    await expect.poll(() => savedIngredients(storage, 'Eggplant')).toHaveLength(1);
    await expect.poll(() => savedIngredients(storage, 'Onion')).toHaveLength(1);
    await synced(page);

    await editMeal(page, { 'Name': 'Ratatouille', 'Calories (kcal)': '450', 'Protein (g)': '18' });
    await expect(page.getByText('450 kcal · 18g protein')).toBeVisible();
    await expect.poll(() => savedMeals(storage, 'Ratatouille')[0]?.text).toContain(`<${schema}calories> "450 calories"`);
    expect(savedMeals(storage, 'Ratatouille')[0].path).toBe(path);
    await synced(page);

    await page.getByRole('button', { name: 'Delete meal', exact: true }).click();
    await expect(mealTitle(page, 'Ratatouille')).toHaveCount(0);
    // A mark stays behind, so that other devices delete the meal too.
    await expect.poll(() => storage.json(path).resource.triples.join('\n')).toContain('crdt/Tombstone>');
    expect(savedMeals(storage, 'Ratatouille')).toEqual([]);
});

test('an ingredient is saved with its nutrition, and counts in a meal', async ({ page, storage }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto('/');
    await logMeal(page, 'Breakfast');
    await expect.poll(() => savedMeals(storage, 'Breakfast')).toHaveLength(1);
    await synced(page);

    await page.getByRole('link', { name: 'Ingredients', exact: true }).click();
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New ingredient' });
    await dialog.getByLabel('Name', { exact: true }).fill('Oats');
    await dialog.getByLabel('Serving (in grams)', { exact: true }).fill('50');
    await dialog.getByLabel('Calories', { exact: true }).fill('190');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(() => savedIngredients(storage, 'Oats')[0]?.text).toContain(`<${schema}calories> "190 calories"`);
    expect(savedIngredients(storage, 'Oats')[0].text).toContain(`<${schema}servingSize> "50 grams"`);
    await synced(page);

    await page.getByRole('link', { name: 'Today\'s meals', exact: true }).click();
    await logMeal(page, 'Porridge', ['Oats']);
    await expect(page.getByText(/^\s*380 kcal ·/)).toBeVisible();
    await expect.poll(() => savedMeals(storage, 'Porridge')[0]?.text).toContain(`<${schema}calories> "380 calories"`);
    await synced(page);

    await page.getByRole('link', { name: 'Ingredients', exact: true }).click();
    await page.getByRole('button', { name: 'Delete Oats', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Oats', exact: true })).toHaveCount(0);
    await expect.poll(() => savedIngredients(storage, 'Oats')).toEqual([]);
    expect(savedMeals(storage, 'Porridge')).toHaveLength(1);
});

test('a meal appears on another device, and changes there come back', async ({ page, storage, newDevice }) => {
    await page.goto('/');
    await logMeal(page, 'Lentil soup');
    await expect.poll(() => savedMeals(storage, 'Lentil soup')).toHaveLength(1);
    await synced(page);

    const other = await newDevice();
    await other.goto('/');
    await expect(mealTitle(other, 'Lentil soup')).toBeVisible();
    await synced(other);
    await editMeal(other, { 'Calories (kcal)': '320' });

    // Without a reload.
    await expect(page.getByText(/^\s*320 kcal ·/)).toBeVisible();
});

test('a meal that another app saved shows up', async ({ page, storage }) => {
    await page.goto('/');
    await logMeal(page, 'Made here');
    await expect.poll(() => savedMeals(storage, 'Made here')).toHaveLength(1);
    await synced(page);

    const url = root + 'meals/from-another-app';
    const type = '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>';
    await storage.write(pathOf(url), {
        '@context': 'http://remotestorage.io/spec/modules/calories-tracker/rdf-resource',
        url,
        'resource': {
            kind: 'rdf',
            etag: '"another-app"',
            triples: [
                `<${url}#it> ${type} <${schema}ConsumeAction> .`,
                `<${url}#it> <${schema}endTime> "${new Date().toISOString()}"^^<http://www.w3.org/2001/XMLSchema#dateTime> .`,
                `<${url}#it> <${schema}object> <${url}#recipe> .`,
                `<${url}#recipe> ${type} <${schema}Recipe> .`,
                `<${url}#recipe> <${schema}name> "Made elsewhere" .`,
            ],
        },
    });
    await expect(mealTitle(page, 'Made elsewhere')).toBeVisible();
    await expect(mealTitle(page, 'Made here')).toBeVisible();
});

test('meals logged right after each other are all saved', async ({ page, storage, newDevice }) => {
    await page.goto('/');
    for (const name of ['Coffee', 'Sandwich', 'Apple']) await logMeal(page, name);
    for (const name of ['Coffee', 'Sandwich', 'Apple']) {
        await expect.poll(() => savedMeals(storage, name)).toHaveLength(1);
    }

    const other = await newDevice();
    await other.goto('/');
    for (const name of ['Coffee', 'Sandwich', 'Apple']) await expect(mealTitle(other, name)).toBeVisible();
});

test('a meal logged offline is saved when the connection is back', async ({ page, storage }) => {
    await page.goto('/');
    await logMeal(page, 'Dinner at home');
    await expect.poll(() => savedMeals(storage, 'Dinner at home')).toHaveLength(1);
    await synced(page);

    storage.offline = true;
    await logMeal(page, 'Picnic');
    await page.reload();
    await expect(mealTitle(page, 'Picnic')).toBeVisible();
    expect(savedMeals(storage, 'Picnic')).toEqual([]);

    storage.offline = false;
    await storage.notify();
    await expect.poll(() => savedMeals(storage, 'Picnic')).toHaveLength(1);
    await expect(mealTitle(page, 'Dinner at home')).toBeVisible();
});

test('changes to the same meal on two devices are both kept', async ({ page, storage, newDevice }) => {
    await page.goto('/');
    await logMeal(page, 'Lentil soup');
    await expect.poll(() => savedMeals(storage, 'Lentil soup')).toHaveLength(1);
    await editMeal(page, { 'Calories (kcal)': '300', 'Protein (g)': '10' });
    await expect.poll(() => savedMeals(storage, 'Lentil soup')[0]?.text).toContain(`<${schema}calories> "300 calories"`);
    await synced(page);
    const other = await newDevice();
    await other.goto('/');
    await expect(other.getByText('300 kcal · 10g protein')).toBeVisible();
    await synced(other);

    storage.offline = true;
    await editMeal(page, { 'Calories (kcal)': '320' });
    await editMeal(other, { 'Protein (g)': '18' });
    storage.offline = false;
    await storage.notify();

    for (const device of [page, other]) await expect(device.getByText('320 kcal · 18g protein')).toBeVisible();
});

// The app logs in twice when it starts, and shows "Storage could not be opened: Authentication already in progress".
// It does the same with the real rs.js.
test.fixme('opening the app again while connected shows no error', async ({ page, storage }) => {
    await page.goto('/');
    await logMeal(page, 'Pisto');
    await expect.poll(() => savedMeals(storage, 'Pisto')).toHaveLength(1);
    await synced(page);
    await page.reload();
    await synced(page);
    await expect(mealTitle(page, 'Pisto')).toBeVisible();
    await expect(page.getByText(/Storage could not be opened/)).toHaveCount(0);
});

test.describe('without a connection', () => {
    test.use({ connected: false });

    test('meals logged before connecting are saved once', async ({ page, storage }) => {
        await page.goto('/');
        await logMeal(page, 'Before connecting', ['Rice']);

        await page.getByTitle('Configuration').click();
        await page.getByRole('menuitem', { name: 'Connect storage', exact: true }).click();
        await connect(page, storage);
        await expect.poll(() => savedMeals(storage, 'Before connecting')).toHaveLength(1);
        await expect.poll(() => savedIngredients(storage, 'Rice')).toHaveLength(1);
        await synced(page);

        await page.reload();
        await synced(page);
        await expect(mealTitle(page, 'Before connecting')).toHaveCount(1);
        await logMeal(page, 'After connecting');
        await expect.poll(() => savedMeals(storage, 'After connecting')).toHaveLength(1);
        expect(savedMeals(storage, 'Before connecting')).toHaveLength(1);
    });

    test('connecting brings the meals, and logging out leaves them in the storage', async ({
        page,
        storage,
        newDevice,
    }) => {
        const first = await newDevice({ connected: true });
        await first.goto('/');
        await logMeal(first, 'Already saved');
        await expect.poll(() => savedMeals(storage, 'Already saved')).toHaveLength(1);
        await synced(first);

        await page.goto('/');
        await page.getByRole('button', { name: 'Connect storage', exact: true }).click();
        await connect(page, storage);
        await expect(page.getByRole('button', { name: 'Open account', exact: true })).toBeVisible();
        // With rs.js, the browser comes back from the login page at this point.
        await page.reload();
        await expect(mealTitle(page, 'Already saved')).toBeVisible();
        await synced(page);

        await page.getByRole('button', { name: 'Open account', exact: true }).click();
        await page.getByRole('button', { name: 'Log out', exact: true }).click();
        await page
            .getByRole('dialog')
            .or(page.getByRole('alertdialog'))
            .filter({ hasText: 'Logging out will remove all the data from this device' })
            .getByRole('button', { name: 'Log out', exact: true })
            .click();
        await expect(page.getByRole('button', { name: 'Connect storage', exact: true })).toBeVisible();
        await expect(mealTitle(page, 'Already saved')).toHaveCount(0);
        expect(savedMeals(storage, 'Already saved')).toHaveLength(1);
    });
});
