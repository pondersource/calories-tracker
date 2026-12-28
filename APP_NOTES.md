# Notes on Calories Tracker

What is specific to this app. The rules that all our forks share are in
[AGENTS.md](AGENTS.md).

- **Upstream:** [NoelDeMartin/calories-tracker](https://github.com/NoelDeMartin/calories-tracker),
  which its author calls a personal app, without guarantees

## Checks

Use the Node.js version in `.nvmrc`, pnpm 10 and `pnpm install`.

- `pnpm build`
- `pnpm lint`
- `pnpm test`
- `pnpm cy:test` for the browser tests

On `main`, the `deploy` job in `.github/workflows/ci.yml` publishes the site
with the upstream author's settings. Change that job before you turn on GitHub
Actions in this fork.
