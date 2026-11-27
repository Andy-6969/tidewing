# tidewing

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Andy-6969/tidewing/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Andy-6969/tidewing/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**TIDEWING: Archipelago Air Post** is a bush-pilot flight game for keyboard and mouse, built for the [make.fun](https://make.fun) "Make the best flight game" bounty. You fly the mail plane of the Saltmere Archipelago, an invented chain of five islands: ring courses, short mountain strips, cargo drops, fire bombing, photo surveys, a water rescue and an air race, in four aircraft that each fly differently. three.js, no network, every model, texture and sound made in code.

![Grand Circuit: the Swift, gear up and leaned out, ring 7 of 12, a storm cell 1.4 km off the nose, logbook open](screenshots/1-grand-circuit.jpg)

- **12 missions, 9 objective types**: take off, ring courses, land and stop, cargo drops onto target circles, scoop the sea, douse fires, photograph volcano vents below 300 ft, refuel stops and an open-water rescue. Each mission is one file in `game/src/missions/`.
- **4 aircraft** from one flight model: Kestrel trainer, Sparrow STOL with four crates, Pelican amphibian with an 800 L belly tank, Swift racer that stalls hard.
- **A real flight model** (`sim/flight-model.js`): lift from angle of attack with a stall past the critical angle, induced and parasite drag, thrust that fades with speed, control authority that grows with airflow, flaps, auto-trim and coordinated turns (a 30-degree bank turns at g·tan(bank)/V). Stepped at a fixed 120 Hz (`sim/step.js`).
- **Fuel and damage are decisions**: the Long Ferry starts with 34% fuel and needs a refuel stop; the HUD shows endurance at the present throttle and, beside the target, the ETA and FUEL OK / TIGHT / SHORT. A mixture switch trades power for range (lean: a quarter less fuel, a tenth less thrust) and the panel shows the live burn in L/min. Hard landings, overspeed and storm cells cost airframe, and damage costs lift and thrust.
- **Retractable gear on the Swift**: gear up cuts drag for the race; forget to lower it and GEAR UP lights below 300 ft, and a belly landing ends the sortie. The wind box gives the headwind and crosswind on your present heading.
- **Tower and radio talk back** (`sim/radio.js`): take-off clearance with the live wind, "ring 6 clean, 6 to go, next bears 284", landing clearance with runway and wind, low-fuel diversions to the nearest field, storm-cell warnings, the touchdown grade read back.
- **Weather radar**: turbulence level, gust spread and the storm cell's range and bearing; the Grand Circuit parks a storm inside the loop, so cutting the inner corners at race speed cracks the airframe.
- **Mission checklist and pilot logbook**: every step of the sortie ticked off on the mission card; press L for the logbook of all 12 missions with kind, stars and the one you are flying.
- **Landings graded** on sink rate, centreline and bank: BUTTER, SMOOTH, FIRM, HARD; crashes say what happened ("Stalled into the sea at 44 kt").
- **Flight recorder** on every debrief: your track over the chart and the altitude profile, coloured by airspeed, with stalls in red and the touchdown or crash pinned where it happened.
- **Instruments that are flown**: speed and altitude tapes, heading tape with a target bug, pitch ladder and flight-path marker, a lit six-gauge panel, PAPI lights on every runway, moving map, caution lights (STALL, PULL UP, SINK RATE, GEAR UP, LOW FUEL, OVERSPEED, TURBULENCE), NEAR MISS call-outs.
- **Campaign** with three stars per mission, a debrief with rating letter, and progress saved in the browser.

## Controls

| | |
|---|---|
| W / S or ↑ / ↓ | pitch (S pulls back) |
| A / D or ← / → | roll |
| Q / E | rudder |
| Shift / Ctrl, mouse wheel, 0-9 | throttle |
| F | flaps (3 notches) |
| M | mixture RICH / LEAN |
| G | gear up / down (Swift) |
| L | pilot logbook |
| Space | brakes |
| B or left click | release crate / water |
| C | camera: chase, far chase, cockpit |
| click the view | fly with the mouse as the stick |
| P / Esc | pause · R restart |

## Run it

```
node serve.ts 8125        # then open http://localhost:8125
node tools/simtest.mjs    # flight self-test: take-off, cruise, turn, stall, autoland, crash, mixture, gear-up landing, every mission
node tools/playtest.mjs   # real keyboard and mouse in headless Chrome: menu → take-off → climb → turn
node tools/shots.mjs      # retake the screenshots in headless Chrome (needs the server running)
```

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.

## Layout

```
game/index.html          page, import map for the vendored three.js
game/src/sim/            flight-model, ground-contact, wind, warnings, sortie, step (fixed 120 Hz), autopilot
game/src/missions/       objectives (the mission engine), campaign, m01 … m12
game/src/world/          islands (heightfield), terrain, airfields (runways, PAPI), sky, markers
game/src/aircraft/       fleet (numbers), model (built from parts, moving control surfaces)
game/src/hud/            hud (tapes, ladder, cautions), instruments (lit gauges), minimap
game/src/ui/             campaign-screen, debrief-screen, flight-recorder
game/src/fx/             particles, feel (shake, slow-mo, call-outs)
game/src/camera/         chase-cam
```

MIT licensed. three.js is vendored as its minified build under `game/vendor/three/` (MIT).
