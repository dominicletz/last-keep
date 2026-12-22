# Last Keep

Explore five lands, reclaim villages and destroy the gates that send raiders to your keep. Play solo or invite up to 14 friends. The keep falls when it runs out of health. The score screen shows the last night reached, kills and your best night on this device.

## Play

Open `/`, pick a knight, ranger or mage and choose **Create game**. The party crest copies the room link. A reload in the same tab reclaims your hero within 15 seconds. The original game remains at `/classic` for existing `/r/` invites and regression tests.

- Move with WASD, arrows or the thumbstick. Hold Space or Strike to hit targets inside the ring. Q uses your class skill, E dashes and R uses your ultimate.
- Scout before sounding the first horn. Press M or tap the map, then select a destination to set a waypoint. Discoveries are shared. Press B or tap the recall rune to return.
- Tap the eye on the map to play with symbols alone. Flowers replace broken gates on the map. The book opens the guide and the scroll restores labels and numbers. This choice stays on your device.
- The first day lasts until you sound the horn. Later days last 45 to 60 seconds. Watch the sun cross the hills, or inspect the sky for the time left. Three bells warn you before nightfall. A flashing crest and a directional beacon warn distant heroes when the keep is in danger.
- Press F or tap the symbol at a mine, village, shrine or ruin. A mine gives enough stone to reclaim one village. Each outpost reveals a gate and earns two timber at dawn.
- Tap a hammer on the road and choose a wall or tower. Each filled notch stands for one timber you can pay. Tap the keep crest to repair. You can also press 1 or 2 before selecting a site, or 3 for repairs. Escape cancels.
- Your party shares timber. The chest at dawn pays four timber if you reach it before night. Each player earns one point at dawn and when anyone searches ruins.
- When you earn a point, stars rise around your hero and your class answers a three-note chime. Tap the star or press U to spend it, now or later. Hover or hold to inspect a choice. The sword strengthens your weapon, the wing speeds up strikes and the heart adds health. Watch your weapon, boots and armor change through three visual ranks.
- On night two, look for the purple Hexer. Follow its beam and close the distance, cover its road with a tower or save a ranged ultimate. After surviving night one, approach a gate until the markers turn inward, then hold Strike. Each gate you break closes a road and sends reinforcements down another.
- A chain shows what still seals a gate. Look for a moon for the first night, two moons for the second and a house for a missing outpost. Breaking a gate during the day adds twelve seconds. Lanterns and flowers mark a road that is safe.
- Reclaim a village and survive night two to break the last gate. Once all four fall, explore in daylight for as long as you like. Follow the skyship beacon or press B to return. Tap the ship or press F to board. Choose the boot to stay or confirm the voyage to take the whole party and its upgrades to the next land.
- After Dark Citadel you can stay or start a fresh campaign in Greenlands. **Continue** starts a new party on the highest land unlocked in this browser. Upgrades and progress within a land belong to the live room.

[Combat and economy](docs/GAME-INTERACTIONS.md) · [Original concept](CONCEPT.md)

## Run it locally

You need Elixir 1.18, Erlang/OTP 28, and Node 22.

```sh
mix setup
mix phx.server
```

The game is at http://127.0.0.1:4000.

`mix setup` fetches Elixir dependencies, installs esbuild, and builds the JavaScript. `mix phx.server` starts the dev server with reloading.

## Tests

```sh
mix test
```

CI runs `mix format --check-formatted`, `mix compile --warnings-as-errors`, an asset build, `mix test`, the client unit tests, and a two-browser Playwright pass. The deploy workflow runs that same browser pass against the live site.

## Production

The production image is `ghcr.io/dominicletz/last-keep`. A push to `main` builds it and deploys it to https://last-keep.letz.tw behind the shared `letz-proxy` edge (`caddy-docker-proxy` in `/opt/letz-proxy`), with `https://agentyard.letz.tw` permanently redirected to `https://last-keep.letz.tw`.

`SECRET_KEY_BASE` is not in the image. The first deploy writes `/opt/last-keep/.env` on the server and later deploys preserve its secrets while keeping `PHX_HOST` and `DOMAIN` synced. See [docs/DEPLOY.md](docs/DEPLOY.md) for onboarding additional Phoenix/Elixir games on `*.letz.tw`.
