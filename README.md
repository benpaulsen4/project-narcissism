# Project Narcissism

This is my personal site, [benpaulsen.tech](https://benpaulsen.tech). It's a map of my
skills, projects, job and degree, with lines between the ones that are related. Clicking
a node opens its details, and every node has its own URL that works without JavaScript.

It's a static [Astro](https://astro.build) site styled with Tailwind, and it's hosted on Vercel.

## Running it

You need Node 24 and pnpm 11.

```bash
pnpm install
pnpm dev
```

`pnpm build` writes the site to `dist/`, and `pnpm preview` serves that build.

## Adding a node

Each node is a markdown file in `src/content/nodes/`, and the filename becomes its URL (`ben.md` is the home page). The
easiest start is to copy a node of the same kind and change it. The fields are defined in
`src/content.config.ts`.

- `wiredTo` lists the nodes it connects to. A connection only needs listing on one side.
- `pos` places it on the map, from 0 to 1 in each direction. `posMobile` overrides that on
  the small-screen map.

Run `pnpm e2e` afterwards. It fails if any chips overlap or run off the map.

## Testing

```bash
pnpm check   # types
pnpm lint
pnpm test    # unit tests
pnpm e2e     # browser tests, against a fresh build
```

CI runs all of these on pull requests, along with a Prettier check.

## Configuration

`PUBLIC_CF_BEACON_TOKEN` turns on Cloudflare Web Analytics. It's optional, and the site
builds without it.

On Vercel, `ENABLE_EXPERIMENTAL_COREPACK=1` makes builds use the pnpm version pinned in
`package.json`.

Leave `compressHTML` set to `true` in `astro.config.mjs`. Astro's default strips some of the
spaces between inline elements.
