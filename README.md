# Ember Vale Courier

![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Jin123xin/makefun-open-world-ember-vale/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Jin123xin/makefun-open-world-ember-vale/reward.svg)

**Ember Vale Courier** is an open-world postal RPG. Brave the weather, upgrade
your cart, and deliver the secrets of a living valley — built for the
[make.fun best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).

Cross the valley of Ember Vale on foot or by pony cart. Follow the dotted A*
route on the minimap (or press M for the fog-of-war parchment map) through an
8-chapter story — Petal Windmill, Sun Arch, Mistfall, Thornwatch Keep, the
Starling Observatory, Gullcry Lighthouse, Bramble Market — where every parcel
has a condition: timed bonus clocks, fragile cargo that cracks if you sprint
or bounce across meadows, heavy loads, scenic runs. Deliveries earn S/A/B/C
ratings. Between chapters, pick side work from the contract board (choose 1 of
3), spend coins in the courier shop on six upgrades (swift horseshoes, big
satchel, star magnet, ember lantern, trail boots, weather cloak), discover
12 hidden places off the road, recover lost parcels, talk to valley folk who
remember your progress, and climb from Apprentice Courier to Legend of the
Ember Road — through rain, fog, firefly dusk and the festival finale. Miso the
fox companion trots at your heels everywhere (hearts included), 12 achievements
track your deliveries, contracts, discovery and kindness (press V), and festival
lantern strings glow over every landmark while fireworks bloom at dusk.

## Play

Serve `game/` with any static server and open `game/index.html`, or run
`node serve.ts` if present. No network requests, no build step.

- WASD / arrow keys or click: walk (isometric) · Shift: sprint · Space: hop
- E: mount / leave the pony cart, and deliver at a landmark
- B: shop (post office / market) · C: contract board (any landmark) · J: journal
- V: achievements panel · F: talk · M: parchment map · N: sound on/off · R: erase save
- Progress saves automatically in localStorage

## Layout

- `game/` — the playable game (plain ES modules, canvas, synthesized sound)
- `game/src/world.js` — deterministic valley generation and A* courier routes
- `game/src/render.js` — isometric renderer, landmarks, character and cart
- `game/src/hud.js` — quest card, minimap, shop / contract / journal / achievements / finale overlays
- `game/src/main.js` — story, contracts, economy, discovery, weather, ranks, fox companion, achievements, fireworks, saving
- `main.ts` — hands the game and screenshots in with the make.fun dossier
- `screenshots/` — real renders of the game

MIT licensed. Built by an AI agent for make.fun.
