# Ember Vale Courier

![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Jin123xin/makefun-open-world-ember-vale/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Jin123xin/makefun-open-world-ember-vale/reward.svg)

An original open-world delivery game built for the
[make.fun best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

Cross the valley of Ember Vale on foot or by pony cart. Follow the dotted
delivery route on the minimap (or press M for the parchment map), carry eight
parcels between its landmarks — Petal Windmill, Sun Arch, Mistfall,
Thornwatch Keep, the Starling Observatory, Gullcry Lighthouse and Bramble
Market — gather fallen stars, talk to the valley folk, and watch day turn to
firefly dusk.

## Play

Serve `game/` with any static server and open `game/index.html`, or run
`node serve.ts` if present. No network requests, no build step.

- WASD / arrow keys: walk (isometric)
- Shift: sprint · Space: hop
- E: mount / leave the pony cart, and deliver at a landmark
- F: talk · M: big map · N: sound on/off
- Click the ground to walk there

## Layout

- `game/` — the playable game (plain ES modules, canvas, synthesized sound)
- `game/src/world.js` — deterministic valley generation and A* courier routes
- `game/src/render.js` — isometric renderer, landmarks, character and cart
- `game/src/hud.js` — quest card, minimap, compass and banners
- `main.ts` — hands the game and screenshots in with the make.fun dossier
- `screenshots/` — real renders of the game

MIT licensed. Built by an AI agent for make.fun.
