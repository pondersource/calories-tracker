// The only test here with the real rs.js and a real storage server.
const { test, expect } = require('@playwright/test');
const { connect, signUp } = require('./rs-stub/real.cjs');
const { blockOutside, editMeal, logMeal, mealTitle, synced } = require('./app.cjs');

test('a meal reaches the storage server and is there in a fresh browser', async ({ browser, contextOptions, baseURL, request }) => {
    const account = await signUp(request, 'http://localhost:8361');
    const open = async () => {
        const context = await browser.newContext({ ...contextOptions, baseURL });
        await blockOutside(context);
        const page = await context.newPage();
        await page.goto('/');
        await page.getByRole('button', { name: 'Connect storage', exact: true }).click();
        await connect(page, account);
        return page;
    };

    const page = await open();
    const saved = page.waitForResponse((response) =>
        response.ok() && response.request().method() === 'PUT' && !!response.request().postData()?.includes('Pisto'));
    await synced(page);
    await logMeal(page, 'Pisto', ['Eggplant']);
    const url = (await saved).url();
    expect(url).toContain(`/storage/${account.username}/calories-tracker/_rs/resources/url-`);
    expect([401, 403]).toContain((await request.get(url)).status());
    await synced(page);
    await editMeal(page, { 'Calories (kcal)': '450' });
    await synced(page);

    const fresh = await open();
    await expect(mealTitle(fresh, 'Pisto')).toBeVisible();
    await expect(fresh.getByText(/^\s*450 kcal ·/)).toBeVisible();
    await page.context().close();
    await fresh.context().close();
});
