---
label: DeckOS
kind: project
order: 1
meta: "2026"
eyebrow: Homelab management, April 2026
pos: { x: 0.853, y: 0.156 }
posMobile: { x: 0.833, y: 0.098 }
wiredTo: [frontend, backend, platform]
screenshot: ../../assets/projects/deckos.png
tags: [TS, React, Hono, Docker]
links:
  - { label: GitHub, href: "https://github.com/benpaulsen4/deck-os" }
seo:
  title: "DeckOS | Ben Paulsen"
  description: "DeckOS manages a homelab with plain Docker Compose files, templates and remote management, on a stock Ubuntu Server install."
---

I've used homelab management apps like CasaOS in the past, but I wanted something with all the power of raw Docker Compose files and the convenience of templates and remote management. The ideal juncture of convenience, simplicity, and flexibility is something that every developer has their own opinion on - there just wasn't a homelab management tool that fit mine yet.

I don't need anything as all-encompassing (not to mention controlling) as TrueNAS, or with nearly as many dials as Portainer. DeckOS is a clean, well-rounded solution that skips the proprietary configuration and plugs right into a stock Ubuntu Server install.
