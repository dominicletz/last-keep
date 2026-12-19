# Last Keep

Explore five lands, reclaim villages and destroy the gates that send raiders to your keep. Play solo or invite up to 14 friends. The keep falls when it runs out of health. The score screen shows the last night reached, kills and your best night on this device.

## Play

Open `/`, pick a knight, ranger or mage and choose **Create game**. **Invite** copies the room link. A reload in the same tab reclaims your hero within 15 seconds. The original game remains at `/classic` for existing `/r/` invites and regression tests.

- Move with WASD, arrows or the thumbstick. Hold Space or Strike to hit targets inside the ring. Q uses your class skill, E dashes and R uses your ultimate.
- Scout before sounding the first horn. Press M or tap the map, then select a destination to set a waypoint. Discoveries are shared. Press B or tap Home to return.
- Press F or tap the prompt at a mine, village, shrine or ruin. A mine gives enough stone to reclaim one village. Each outpost reveals a gate and earns two timber at dawn.
- Follow the red arrows from the incoming gates. Press 1 for a wall or 2 for a tower, then select a marked site. Escape cancels. Press 3 to repair the keep.
- Your party shares timber. The chest at dawn pays four timber if you reach it before night. Each player also earns one upgrade point per clear.
- On night two, look for the purple Hexer. Follow its beam and close the distance, cover its road with a tower or save a ranged ultimate. After surviving night one, approach a gate and hold Strike. Each gate you break closes a road and sends reinforcements down another.
- Reclaim a village and survive night two to break the last gate. Destroy all four to travel with your upgrades. Continue starts a new party on the highest land unlocked in this browser. Progress within a land belongs to the live room.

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

The production image is `ghcr.io/dominicletz/last-keep`. A push to `main` builds it and deploys it to https://agentyard.letz.tw. The deploy stops the old AgentYard stack in `/opt/agentyard` without deleting its files or volumes, then starts this stack from `/opt/last-keep`.

`SECRET_KEY_BASE` is not in the image. The first deploy writes `/opt/last-keep/.env` on the server and later deploys leave that file alone.
