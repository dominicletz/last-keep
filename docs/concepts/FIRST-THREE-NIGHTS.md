# The first three nights

Can two friends look at the same warning, make a plan, and tell by dawn whether it worked?

Keep the multiplayer rooms, world generation, renderer, controls, and art. Pause new classes, biomes, and late-game content until the opening earns a replay. Run each experiment on the same maps so a lucky portal placement cannot decide which version wins.

## What players should experience

| Night | Daytime choice | Nighttime payoff |
| --- | --- | --- |
| 1. Find each other | Meet at the keep, try a strike, and place a wall. | Two goblins teach movement and combat. Both players can see a hit and the first repair or upgrade. |
| 2. Choose a side | Read the warning. Decide which approach gets timber and which gets a hero. | The wolf tests how quickly the party responds. The wall buys time against the slower pack. |
| 3. Risk a trip | Split up for stone or stay together to repair. Get home before dusk ends. | A troll tests the wall while bats threaten the yard. A teammate has a reason to leave cover. |

These are design goals. The first experiment changes how the second and third attacks form. It leaves combat damage, gathering, and the day clock alone.

## Work in order

1. **Make the warning useful.** Assign whole packs to the nearest two live portals. Predict where each pack reaches the yard. Show one label for packs on the same bearing. If a portal falls, update the warning without changing the enemies promised. Check the [actual crossings](../../test/last_keep/game/approaches_test.exs) and the [two-player view](../../e2e/scenarios.js). This is the first change on the experiment branch.
2. **Make a wall worth placing.** Compare an undefended yard, a wall on the warned approach, and the same wall on the other side. Measure time to first keep damage, keep health at dawn, and gaps between packs. Try changing arrival spacing before increasing enemy health. Keep the automatic swing on touch and desktop. Preserve the existing five-hero night-two survival test. Aim for a clear benefit from active defense by night three.
3. **Give the day one hard choice.** Place a reachable quarry or chest on a short route beyond the yard. Time an out-and-back trip for the slowest hero. Leave enough daylight for one trip and one build. Keep the early horn. Compare spending wood on repairs and defenses with saving for a keep upgrade. Test both strategies on the same seed.
4. **Show what happened.** Check the hero against the raised keep, overlapping labels, and night lighting on a phone and desktop. Make the damaged approach and the effect of a repair visible at dawn. Keep the existing art until a playtest identifies a specific readability problem.
5. **Decide whether to expand.** Watch a first-time pair and a five-player group without coaching. Ask each player to point to the expected approach before dusk. After the run, ask what they would change. Record where they waited, whether they coordinated, and whether they chose another run. If they cannot explain a loss, repeat the relevant step before extending the design to later waves.

## Replay the baseline

Run `mix run --no-start script/first_nights.exs` with Elixir 1.18 and OTP 28. The [replay script](../../script/first_nights.exs) starts at the end of an empty first wave with a full keep. It skips straight to the second night, then runs the regular simulation through the third night or defeat. Nobody moves, builds, or clicks.

For seeds 1 through 20, compare the warning with each enemy's first crossing of the 400-unit yard on night two. Count a miss on the opposite half if the angle differs by more than 90 degrees. Report missing crossings separately. This coarse check catches misleading directions. The focused tests require a closer match on specific maps.

| Party | Opposite half before | Opposite half after | Cleared both nights idle before | Cleared both nights idle after |
| --- | ---: | ---: | ---: | ---: |
| Five roles | 83 of 160 | 0 of 160 | 20 of 20 | 20 of 20 |
| Warrior and mage | 84 of 160 | 0 of 160 | 18 of 20 | 17 of 20 |

The baseline is `389a697`. Both versions use the same end-of-wave transition and starting resources. All 160 enemies crossed in each run. These figures describe idle parties on these maps. The five-player result makes active defense the next question. Only a playtest with people can answer whether the choices are fun.

## Check the pace of night two

On map 7 the direct path from the portal is blocked. The lone wolf used to queue behind the slower goblins when they shared an origin. Moving it farther along the blocked line made no difference. At a blocked exit it now starts one walkable step along the route to the keep. At open exits it stays on the goblins’ route so the warning still describes the whole attack. The night-three wolf pack keeps its original start.

For five idle heroes, the median time until the first enemy entered the yard was 13.8 seconds on the baseline and 13.9 seconds on the branch. The worst first arrival was 31.2 seconds on the baseline and 31.8 seconds on the branch. The longest gap between consecutive entries across the 20 maps fell from 41.4 to 35.8 seconds. A gap between entries can include combat. Check how much of it players actually spend waiting before adjusting travel speed.

## Test the value of one wall

The same script starts a separate third night for a warrior and mage on each map. It places one wooden wall six grid cells from the keep on the predicted troll approach. Compare that with a wall six cells in the opposite direction and an empty yard. Reserve the same building ID in the empty yard so monster IDs and their processing order match. These fixtures isolate wall placement. They skip travel and resource costs.

Across the 20 maps, the warned wall left the keep with more health on 10 maps and the same health on 10 in each comparison. Next, compare that placement with a teammate moving to defend the wall. Record first contact and time spent waiting between packs. Check whether a human pair can see the difference during combat.
