# Notes on Calories Tracker

What is specific to this app. The rules that all our forks share are in
[AGENTS.md](AGENTS.md).

- **Upstream:** [NoelDeMartin/calories-tracker](https://github.com/NoelDeMartin/calories-tracker),
  which its author calls a personal app, without guarantees
- **Live site:** <https://calories-tracker.pondersource.com>, published by
  `.github/workflows/pages.yml` from `main`

## Storage

- `src/storage/index.ts` connects the remoteStorage widget to Aerogel, as an
  authenticator next to the one for Solid. It uses `connectApp` and
  `dataModule('calories-tracker', ...)` of the
  [data modules](https://github.com/pondersource/data-modules).
- On a Solid Pod the app edits its original documents and type index. On other
  storages the same documents are in the `calories-tracker` folder, under the
  virtual address `https://calories-tracker.storage.pondersource.invalid/`.
- Each meal is a document in `meals/` (`schema:ConsumeAction`, with its recipe
  and nutrition). Each ingredient is one in `ingredients/`.
- The Cookbook only reads recipes, such as those of Umai, that the type index
  of the storage lists. This works on a Pod. Other storages don't share recipes
  between apps yet.
- Goals, the Nutritionix keys and the account settings are only kept in the
  browser. The keys are cleared on logout.
- Data made before connecting is uploaded. Changes made in another browser
  arrive after a reload, or within ten minutes.

## Nutritionix

The app asks `trackapi.nutritionix.com` directly, with keys that a person types
in the settings. `VITE_NUTRITIONIX_APP_ID` and `VITE_NUTRITIONIX_APP_KEY` can
set them at build time, but would publish them. Our build has none. Without
keys, nutrition is typed by hand.

## Vendored files and patches

- `src/assets/public/storage/` has the builds of remoteStorage.js, its widget
  and the data modules. [REDISTRIBUTION.md](REDISTRIBUTION.md) lists the
  versions.
- `patches/soukai-solid@*`: a second type registration was never saved, so
  another browser found the ingredients but not the meals.
- `patches/soukai@*`: deleting a meal left a part of it in the storage, and
  other browsers then failed to sync.
- Both bugs are also in the upstream packages. When you upgrade those, check if
  the patches are still needed: `src/storage/type-index.test.ts` and
  `src/models/Meal.test.ts` fail without them.

## Checks

Use the Node.js version in `.nvmrc`, pnpm 10 and `pnpm install`. Build before
you lint, because the build generates the types of the components.

- `pnpm build`
- `pnpm lint`
- `pnpm test`
- `pnpm cy:test` for the browser tests on a Solid Pod
- `npm --prefix acceptance test` for the browser tests on other storages, after
  `pnpm build`, `npm ci --prefix acceptance` and
  `npx --prefix acceptance playwright install chromium`. Most of them replace
  rs.js with [acceptance/rs-stub](acceptance/rs-stub/README.md);
  `remotestorage.spec.cjs` uses the real one with a local storage server
