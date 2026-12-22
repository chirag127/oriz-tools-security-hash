---
okf_version: "0.3"
title: "oriz-tools-security-hash knowledge"
description: "Repository scope, commands, and navigation for oriz-tools-security-hash within the ORIZ site family."
license: AGPL-3.0-or-later
---

# oriz-tools-security-hash knowledge

The vault — a client-side crypto & hash toolkit. SHA-1/256/384/512, HMAC, base64/hex, secure random bytes, a password generator, and UUID v4. No upload, no signup.

## Scope and ownership

- Checkout: `subs/oriz-tools/subs/oriz-tools-security-hash` inside `oriz-site`.
- This repository owns its local source, commands, architecture, decisions, and review lessons. Family policy and routing belong to the [ORIZ umbrella](../../../../../okf/index.md).
- This checkout has no checked-out child repositories declared in its root `.gitmodules`.
- Parent bundle: [oriz-tools](../../../okf/index.md).

## Commands

Commands below are taken from the checked-out package manifests. Run them in the listed directory; deploy and publishing commands are not implied by a build.

### `site`

Source: [site/package.json](../site/package.json).

`pnpm install` installs this package.

| Command | Script |
| --- | --- |
| `pnpm run dev` | `astro dev` |
| `pnpm run build` | `astro build` |
| `pnpm run preview` | `astro preview` |
| `pnpm run check` | `astro check` |
| `pnpm run test` | `vitest run` |
| `pnpm run deploy` | `astro build && wrangler pages deploy dist --project-name oriz-hash --branch main --commit-dirty=true` |

## Local sources

- [README.md](../README.md)

Package scripts and `.gitmodules` describe this checkout. Older README names and URLs may describe a retired deployment; use the umbrella route table before deploying.
