# Game interactions

## The five lands

[Land](../lib/last_keep/siege/land.ex) places four gates and sixteen landmarks around the keep. Each hero reveals terrain for everyone. The first day lasts until the party sounds the horn. Home returns a hero to the keep and takes four seconds to recharge.

After dawn the party has 60 seconds in Greenlands, 55 in Frostlands, 50 in Ashlands and 45 in both Drowned Kingdom and Dark Citadel. The horn ends the day immediately. Bells sound at 12, 6 and 2 seconds. Closing a gate before night adds twelve seconds to both the remaining time and the length of the day. The sun and the shadows follow that shared clock.

The log rack and cart at the keep show the party’s stores. The crest gives exact counts. When an enemy closes to 225 units or a Hexer targets the keep, the crest flashes. A hero far from the keep gets a bearing home. The alarm for lost keep health has a distinct double beat.

| Discovery | Party effect |
| --- | --- |
| Mine | Collect two stone once. |
| Village | Spend two stone to establish an outpost, reveal its gate and earn two timber each dawn. |
| Ruin | Give each current hero an upgrade point. |
| Shrine | Restore everyone to full health and repair up to 80 keep health. |
| Gate | After night one, Strike within 165 units. Each nonlethal hit costs ten health. Breaking a gate redirects future attacks and adds a wolf to a surviving road. By day it also buys twelve seconds. |

Each visible gate carries the seals that block a strike. A single moon means the first dawn. On the last gate, the house and paired moons mark the remaining outpost and second-night requirements. Each condition drops its own seal. The gate cracks as it loses health, then the road sprouts flowers. The surviving road that gets the extra wolf flashes red.

The fourth gate needs an outpost and two successful defenses. Breaking it restores every hero and the keep, clears the raid and the dawn chest, and stops the day clock. Heroes normally join, recall and revive at individual positions around the keep. Everyone can still walk, reveal terrain, claim discoveries, spend points and recall. Villagers come outside to celebrate. Building and combat end.

The skyship moors southeast of the keep. Recall is ready immediately and each hero has a separate landing spot. [Siege](../lib/last_keep/siege.ex) checks that the hero confirming travel is alive and within 190 units of the ship. Any one hero can take the whole party across. The next settlement starts fresh with the party's upgrades and unspent points. Confirming a new campaign after Dark Citadel resets the heroes in Greenlands. Defeat retries the current land with fresh heroes.

Each browser saves a signed unlock for the highest starting land reached. Continue creates a new party there. Labels and sound preferences are local to the device. The map eye hides words and numbers during play, including damage numbers, while leaving sound, the guide and accessible control names available.

Greenlands introduces the four roads. Frostlands adds wolves, Ashlands brings ogres earlier, Drowned Kingdom doubles timber from kills and Dark Citadel brings a boss every third night. Destroying its final gate completes the campaign.

## Four roads

The [simulation](../lib/last_keep/siege.ex) owns movement, combat and purchases. A room runs at 20 ticks per second. Its raid plan drives the red gate counts and the enemies that enter. Everyone sees the same four sites. Each hero controls their own upgrades.

| Choice | Effect |
| --- | --- |
| Knight | Cleave nearby enemies, stun them with Shield bash or heal allies with Rally. |
| Ranger | Shoot the nearest target, hit several with Volley or cover every road with Arrow storm. |
| Mage | Hit clusters, freeze them with Frost nova or strike a group with Meteor. |
| Wall | Spend four timber to block a road. Enemies attack it before the keep. |
| Tower | Spend eight timber to block a road and fire at nearby enemies. |
| Repair | Spend five timber to restore up to 80 keep health. |
| Timber | Start with 12, earn one per kill and four at dawn. The first hero to reach the chest before night earns another four for the party. |
| Upgrades | A clear gives each hero a point. Might adds 15% of base damage. Haste removes 0.05 seconds per strike down to a 0.1 second interval. Vigor adds 40 to current and maximum health. Points carry across nights. |
| Night | Goblins, wolves and ogres close in. From night two, a Hexer fires at its road defense or the keep from afar. Every fifth night includes a boss. |
| Defeat | A hero returns after five seconds or at dawn. Losing the keep ends the run. Restart retains the party and resets defenses and upgrades. |

Each hero can bank points. The client compares unspent points plus the three ranks to recognize a new reward even if the hero also spends a point on the same tick. The personal melody and the gold ring play once. A reconnect restores the star without replaying the reward.

The server supplies prices, cooldown durations and the active gate target. A ranger or mage must enter the same 165-unit circle as a knight to hit a gate. The attack bracket changes shape in range. A long press on a landmark, a construction choice or a perk inspects it without spending.

[Simulation tests](../test/last_keep/siege_test.exs) cover these rules. [Channel tests](../test/last_keep_web/channels/siege_channel_test.exs) cover joining and reconnecting.

## Classic

The following graph covers the archived game at `/classic`.

This is the source of truth for how roles touch each other. The machine-readable graph is [`interactions.json`](interactions.json). `test/last_keep/game/interactions_test.exs` checks that file against `Rules` and the simulation source. If a rule changes, change the JSON in the same commit.

[`CONCEPT.md`](../CONCEPT.md) is the original pitch. Where this page and the concept disagree, the concept line is an edge marked `planned` in the JSON, and the gap is in [`playtests/BACKLOG.md`](../playtests/BACKLOG.md). The Kingdom Two Crowns 3D design north star and sequenced milestones live in [`concepts/ROADMAP.md`](concepts/ROADMAP.md).

## Picture

The browser has one picture. It is the HD-2D camera: perspective, field of view 15, buffer the size of the window. There is no palette renderer and no flag that selects one. High, phone, and low tiers keep that picture and only spend less on the shadow map, bloom, and depth of field. `?perf=1` draws a timing line and does not change the picture. The join body stays name, hero, and token.

## Graph

```mermaid
flowchart LR
  trees[Trees]
  wood[Wood]
  food[Food]
  gold[Gold]
  farmer[Farmer]
  field[Field]
  engineer[Engineer]
  wall[Wall]
  tower[Tower]
  trap[Trap]
  forge[Forge]
  spire[Spire]
  warrior[Warrior]
  mage[Mage]
  scout[Scout]
  keep[Keep]
  city[City]
  house[House]
  monsters[Monsters]
  boss[Boss]
  relics[Relics]

  trees -->|chop| wood
  wood --> wall
  wood --> tower
  wood --> trap
  wood --> field
  wood --> forge
  wood --> spire
  wood --> barricade[Barricade]
  gold --> tower
  gold --> forge
  gold --> spire
  farmer -->|sow and harvest| field
  field -->|day yield| food
  field -->|day yield| gold
  food -->|feed| keep
  food -->|feast| farmer
  engineer -->|cheaper build and repair| wall
  wall -->|block bites| keep
  tower -->|arrows| monsters
  trap -->|burst| monsters
  forge -->|damage| warrior
  spire -->|damage and cooldown| mage
  warrior -->|strike| monsters
  mage -->|spells| monsters
  scout -->|mark and reveal| monsters
  monsters -->|bite| keep
  goblin -->|first night| keep
  skeleton -->|tougher bite| keep
  wolf -->|fast bite| keep
  troll -->|ogre bite| keep
  bat -->|winged bite| keep
  boss -->|dark rider slam| keep
  boss -->|drop one relic| relics
  relics -->|heartwood| keep

  monsters -->|bodies block| monsters
  warrior -->|dash passes through| monsters
  keep -->|solid obstacle| warrior
  keep -->|returns a downed hero| warrior
  wood -->|upgrade the keep| keep
  gold -->|upgrade the keep| keep
  keep -->|wider town and camera| wall

  monsters -->|an elite drops one relic| relics
  spire -->|unlocks the meteor| mage
  wall -->|stakes the next ring| city
  house -->|town tax| gold
  farmer -->|labor stakes a croft| field

  pine[Pine forest] -->|chop after the yard is cut| wood
  meadow[Meadow] -->|sow only here| field
  chest[Chest] -->|24 gold once| gold
  portal[Portal] -->|wave bearing| monsters
  warrior -->|strike until it breaks| portal
  quarry[Quarry] -->|gather| stone[Stone]
  engineer -->|2 stone a tick| quarry
  stone -->|280 health| wall
  camp[Camp] -->|wake an ally| vagrant[Vagrant]
  shrine[Shrine] -->|one relic| relics
  hermit[Hermit] -->|reveal the next ring| scout
  merchant[Merchant] -->|4 gold for 12 food| food
  merchant -->|4 gold for 12 stone| stone
```

## Roles

### Farmer

Actions: swing, sow a field for free, harvest nearby fields, feast. A farmer also pays 1 wood for a field instead of 4, and a living farmer doubles the food a field yields during the day.

Produces: fields, food, and the gold those fields trickle. Feast turns food back into hero health.

Who depends on it: anyone paying gold for a tower, forge, or spire, and anyone feeding the keep. Without a farmer the fields still yield, but sowing costs wood, the yield is half, and nobody can turn food into a party heal.

### Engineer

Actions: a swing that repairs the nearest building, a cheap wall, a cheap trap, and a barricade that lays three walls. Walls, towers, and traps cost the engineer less wood.

Produces: the physical line that monsters have to chew. Repair puts health back on that line.

Who depends on it: the keep. Any hero can place a wall, but without an engineer the same line costs more wood and nobody repairs it, so a breach stays open.

### Scout

Actions: a fast shot, a dash, mark, and a volley. Mark makes the target take more damage.

Produces: the early look at the next wave, and one extra ring of the shared map. While a scout is alive, the direction hints stay on screen before the last five seconds of the day. The extra ring is Chebyshev distance 2. A farmer still reveals the chunk underfoot and the eight neighbors.

On nights two and three, whole packs alternate between the two nearest live portals. If only one remains, it sends every pack. The scout sees the expected direction of entry into the yard. Ground troops follow the terrain around rivers and cliffs. If terrain blocks the direct exit on night two, the lone wolf starts one walkable step along the route ahead of the goblins. Bats fly straight. Heroes can draw enemies away from that route. Packs on the same bearing share a label. Breaking a portal during the day updates the warnings and preserves the pack counts. With no portals left, the warning anticipates the outer portal that rekindles at dusk.

Who depends on it: the builder who has to guess which side to wall. Without a scout the party only sees the next wave in the last five seconds, and marked targets are not softer.

### Warrior

Actions: strike, dash, guard, nova. A warrior kill pays one extra gold.

Produces: the melee answer to a monster that has reached the yard, a short guard against bites, and a little extra gold.

Who depends on it: the keep, when something is already inside the walls. Without a warrior the party still kills at range, but the body in the yard is gone and kills pay less gold.

Monsters that overlap push apart, and a monster also stops when the next step would enter another monster, a living hero, a wall, or the keep. A gap in a wall that fits one body and not two makes the pack file through. A hero stops on another hero and on a monster. The warrior's dash is the pass through a monster. A scout dash still stops. Walls, heroes, and the keep still stop the warrior dash.

### Mage

Actions: bolt, fireball, frost, meteor. Frost slows. Fireball and meteor burst.

Produces: ranged damage and a slow, so a pack can be thinned before it bites.

Who depends on it: the warrior who would otherwise meet the whole pack in melee. Without a mage the party has no burst and no slow. The spire does nothing useful unless a mage is in the room.

### Keep

The keep is the loss condition. Monsters bite it when they are closer to it than to a hero. Walls take that bite instead while they stand. Food spent beside the keep restores its health. Heartwood raises its maximum. When its health hits zero the run is over.

The keep is solid. A hero stops at the wall. A monster stops at the edge and bites from there. A monster that is already inside still bites.

A downed hero returns at full kit health on the spawn ring. During a wave that wait is 160 ticks. During the day it is 40. The fallen phase does not respawn.

Clearing a wave pays the gold the next raise costs. At rank 0 that is 8 gold, on top of the kill bounties. A later clear pays the next rank's gold, and a keep at rank 4 pays nothing. Raising the keep spends wood and gold, and only while the hero stands inside radius 100 of the keep. Outside that radius the button stays on the bar, disabled, and a hover, a click, or a tap says "Walk to the keep". The phone context button does the same. The server refuses an out-of-range raise with those words. There is no card pick. Rank 0 costs 24 wood and 8 gold. Each rank adds 12 wood and 6 gold, and the keep stops at rank 4. The build radius becomes the wider of the hero's kit range and 180 plus 48 per rank. The camera pulls back by 36 per rank, the dirt disc grows by 40, and the view scale grows by 0.12.

Raising the keep stakes four timber houses on the new ring, paid by the wood and gold already spent. Each full ring of four mints one gold on the field-gold beat. A farmer's sow, harvest, or a four-second work pulse banks labor, and each point spends 1 wood to stake a wheat croft. No farmer, no croft. Rank 0 stakes nothing.

### Buildings

| Building | Costs | Why it exists |
| --- | --- | --- |
| Wall | Wood, less for an engineer | Stops a walker from reaching the keep |
| Tower | Wood and gold | Shoots a side the heroes are not watching |
| Trap | Wood | One large hit, then it is spent |
| Field | Wood, less for a farmer | Food and gold during the day |
| Forge | Wood and gold | 15% more damage while it stands |
| Spire | Wood and gold | Mages hit harder and recover faster |

### Monsters, elites, bosses, relics

A hero sheet with attack and death rows plays the attack frames when that hero swings or fires, and the death frames when the hero is down, holding the last frame. A sheet that is still walk and idle does not. From wave 2, a monster inside strike reach draws that hero's swing, aimed at the monster. Melee uses the weapon range. A bolt uses 200. Night 1 leaves its two goblins for the players. The held attack button still aims where the player aimed. A drawn swing does not fire during the build. Dominic kept this swing. Heroes do not walk themselves out to the spawn. A party that only stands on the join ring still clears waves 4 and 5 on that swing, and does most of the killing on wave 6. Making waves 4 to 6 demand a step, Q, E, R, a wall, or a raise is planned. That demand does not change the swing. Goblins, skeletons, wolves, and trolls walk at the keep or at the nearest hero and bite. Elites change that body: fast lunges, armored hits take less, enraged bites harder and sooner. A boss slams the keep harder. Killing any monster pays gold. Killing a boss also grants one relic the party does not hold: heartwood, whetstone, swiftness, banner, or granary.

Wave 1 is two slower, softer goblins, spawned about 620 to 659 units from the origin. Their bearings are the two nearest portals that still stand. From wave 2, each monster steps 40 units toward the origin from a living portal, so the first position is within 80 of that door. Heroes stand near radius 120. A hero stops on the first cell outside the 7200 disc. `Rules.walk_backstop/0` is 9600. A wave-1 goblin still has time to reach the keep inside the minute. The rest of that land is [`concepts/WORLD.md`](concepts/WORLD.md).

On screen the five heroes do not share a body. A warrior reads as broad shoulders and a shield, a mage as a robe, hat, and staff, a scout as a hood and a bow, a farmer as a straw brim and a fork, and an engineer as an apron and a hammer. Two monsters drawn on the same ground step apart, each with its own outline and bar, so a pair at the door is two bodies.

The night has its own sound. Day and building play `/audio/day.mp3`. The wave plays `/audio/night.mp3`. A horn marks the start, a sting marks the clear, and hits, kills, builds, keep bites, and the fall each have a cue. The mixer starts on the first click or key, and mute and volume stay on this machine. The loops are files on this host. Nothing is loaded from another host.

## Session

While a Classic room page loads, the room can wait up to 60 seconds for the first join. Refreshing an empty room cannot restart this clock. Each accepted seat then gets its own 60 seconds to connect. The simulation pauses when nobody is connected. After the last player leaves, the room closes after four seconds or the last outstanding deadline, whichever comes later. Connecting ends that seat's wait. [Room tests](../test/last_keep/game/room_test.exs) cover a slow guest and a returning player.

The door is the yard at dusk. The camera sits low and close on the hero, with the keep, the trees, and the sky behind, and it glides to the yard camera once the seat is taken. Left and right change the class. Create and Join are that same screen, described in [concepts/START-SCREEN.md](concepts/START-SCREEN.md). A stored seat sits down without showing it, and a lost seat uses the saved name and class again. Sitting down, the host starting the night, the horn, a frenzy, a cleared night, a raise, a downed hero, a fallen keep, and a friend joining or leaving are [concepts/statechart/chart.mmd](concepts/statechart/chart.mmd). The model is [concepts/statechart/LastKeep.tla](concepts/statechart/LastKeep.tla). TLC's report is [concepts/statechart/report.md](concepts/statechart/report.md). The chart still calls that first sit `you sit down`.

Restarting a room (`Sim.restart/1` and the `"restart"` channel event) only resets the keep when `phase == :over`; a restart sent before the keep falls is ignored. The host is the lowest-numbered connected seat (`Sim.host_public_id/1`), so if `p1` disconnects during the lobby hold, the next connected player can start the night. Monster health scales by `+6%` per connected hero past 2, capped at 15 (`Rules.party_hp_scale/1`). If the party destroys all six portals, the next wave from wave 2 onward rekindles the farthest outer portal (`maybe_rekindle_portal`) with wave-scaled health so an endless run never collapses into empty waves.

Create turns the door into the room without loading a new page. The address becomes `/r/CODE`, the yard keeps its picture and moves to the device's detail tier, and the hero sits down. While Create waits on the server the door holds still: it paints nothing and loads no monster art until the room's first frame, so a slow machine spends its time on the new room, even when the hero art finishes loading during the wait. The door's first frame shows the hero and the ground under him before any hero art has loaded, and a window or layout change seats the camera again. If Create fails, the door moves again with the error under the button. A reload of `/r/CODE` sits down in the same seat, a shared link still opens the join card, and Back loads the door again. The picture paints whenever something on it moves, at the display's rate, and rests while nothing does. The captions over the yard are seated again only when the scene, the camera, or the window changes. That work is measured by `script/perf_probe.cjs`, and `e2e/perf.spec.js` holds its budget.

## Empty roles

No implemented role is isolated. Each hero has an outgoing edge in `interactions.json`, and each of wood, food, gold, and stone has a producer and a consumer. The test fails if that stops being true.

Trees with wood are entities. A living hero standing on one chops it, and the tree leaves the world when the wood is gone. Those trees are drawn as a layered pine: a wood trunk and stacked boughs. The client also draws seventy bare trunks in three rings. That ring is not an entity. It has no crown and no wood, so it cannot be chopped. `Rules.scenery_ring/0` says so.

A chest on the seeded land pays 24 gold the first time a living hero stands on it. The same spot pays nothing after that. A portal breaks under a strike. Night 1 stays two goblins, and the broken portal's bearing is not one of them.

## World edges

Solid arrows in the graph are in the simulation. Dotted arrows are still `planned` in `interactions.json`. The chest, the portal, the quarry, the meadow sow, the stone wall, the pine chop, the camp, the shrine, and the hermit are implemented. The merchant stays planned. Generation stays off the hot tick. The numbers and the slice tests are [`concepts/WORLD.md`](concepts/WORLD.md). Stone is in the resource list.

Pine forest is the wood that refills a wall line after the yard trees are cut. Any living hero chops a pine that still has wood. Each pine holds 12. A yard tree within 48 takes the chop instead. The seventy bare trunks stay bare.

A quarry is the engineer's walk. It holds 40 stone. An engineer takes 2 per work tick and any other living hero takes 1. The stock caps at 200. A stone wall costs 8 stone and 4 wood and has 280 health, because a troll bite eats a wood wall. A wood wall stays 8 wood, or 4 for an engineer, at 170 health.

A field can be sown only on meadow. Pine, ruins, river, ford, and cliff refuse the sow and spend nothing. The keep disc is meadow, so the crofts already staked in the yard still place. Meadow outside that disc is why a farmer leaves the yard.

A chest holds 24 gold, once. Field gold stays the small daytime mint. The cleared wave pays the next raise. The chest is the extra hoard. A living scout reveals one extra chunk ring, which is how the party finds the next chest before the day ends. The discovered set is one set for the room. A chest in a hidden chunk is absent from the snapshot. The map table at (0, 160) shows the explored chunks to a hero within 80. Off screen, the nearest revealed portal and the nearest unopened chest use the same edge beacon as the next wave.

A portal is a wave origin. Destroying it removes its bearing from the next plan and claims that portal's chunk. The keep disc of radius 400 stays held. A build inside the hero's reach and outside both of those fails with "The land is not held." A barricade whose three sites are all outside that land spends no wood and does not start its cooldown. A field on held pine still needs meadow. Raising the keep widens the town and the build reach. It does not claim the map. Wave 1 stays two goblins. A camp spends 8 gold to wake one ally who does not take a seat. The ally follows the nearest living hero and uses that role's strike. A shrine grants one relic the party does not hold, once. A hermit reveals the next chunk ring, the same extra ring a living scout already reveals. A second visit does not open a further ring. A merchant sells food or stone for gold.
