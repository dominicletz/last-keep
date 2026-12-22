const { test } = require("@playwright/test")
const { sailTogether, playBySymbols, watchTheSun, celebrateRuins, quietControls, liberateRoad, defendRoads, restartSiege, resumeSiege, captionsClearTheBuilds, createKeepsThePage, chopThePine, classSelect, exploreLand, hd2dFlag, heroSilhouettes, holdTheLand, joinFromForm, keepFloorBlocks, matchPaintsWithoutARead, meetTheHermit, oneSeat, paradeShowsEveryKind, pictureGrade, portraitHero, prepareProof, raiseNeedsTheKeep, readTheMap, scoreList, shotsDoNotGrowGeometries, sixSeatMatch, squarePixels, takeTheShrine, theFirstMenuFrameWaitsForNoSheet, theFogEdgeIsNotAFlatFill, townGrows, twoPlayerNight, wakeTheCamp } = require("./scenarios")

test.beforeEach(prepareProof)
test.use({ viewport: { width: 1280, height: 800 } })

test("two players start the night, place a wall, clear wave 1 and see the wave 2 approaches", async ({ browser }) => {
  await twoPlayerNight(browser)
})

test("the join form on a bare invite enters the same room", { tag: "@smoke" }, async ({ browser }) => {
  await joinFromForm(browser)
})

test("arrow keys and a swipe each pass every class", async ({ browser }) => {
  await classSelect(browser)
})

test("a creator names one hero and a lost seat sits back down", async ({ browser }) => {
  await oneSeat(browser)
})

test("the high score list hides scoreless runs", { tag: "@smoke" }, async ({ request }) => {
  await scoreList(request)
})

test("the picture stays square when the window changes shape", async ({ browser }) => {
  await squarePixels(browser)
})

test("a walk opens a chest and a broken portal skips the night", async ({ browser }) => {
  test.setTimeout(180_000)
  await exploreLand(browser)
})

test("the five heroes stand as different bodies", async ({ browser }) => {
  await heroSilhouettes(browser)
})

test("a match paints without reading the framebuffer back", async ({ browser }) => {
  await matchPaintsWithoutARead(browser)
})

test("a scripted night puts every monster kind on the yard", async ({ browser }) => {
  test.skip(Boolean(process.env.BASE_URL), "the parade is only on the suite server")
  await paradeShowsEveryKind(browser)
})

test("a camp wakes an ally who does not take a seat", async ({ browser }) => {
  test.setTimeout(180_000)
  await wakeTheCamp(browser)
})

test("a pine past the yard pays the wood sack", async ({ browser }) => {
  test.setTimeout(60_000)
  await chopThePine(browser)
})

test("far from the keep the roster and relic lines clear the build bar", async ({ browser }) => {
  await captionsClearTheBuilds(browser)
})

test("the town ring grows when the keep is raised and the farmer has worked", async ({ browser }) => {
  await townGrows(browser)
})

test("a shrine grants one relic", async ({ browser }) => {
  test.setTimeout(180_000)
  await takeTheShrine(browser)
})

test("shots leave the geometry count flat", async ({ browser }) => {
  await shotsDoNotGrowGeometries(browser)
})

test("a raise stays disabled until the hero reaches the keep", async ({ browser }) => {
  await raiseNeedsTheKeep(browser)
})

test("the yard keeps its value steps and the ground stays under the noise cap", async ({ browser }) => {
  await pictureGrade(browser)
})

test("a wall outside the keep disc waits until that portal falls", async ({ browser }) => {
  test.setTimeout(180_000)
  await holdTheLand(browser)
})

test("the map table matches the explored land in a single settled snapshot", async ({ browser }) => {
  await readTheMap(browser)
})

test("the plain url is the hd2d picture and grades three stills", async ({ browser }) => {
  await hd2dFlag(browser)
})

test("the start hero fills the frame", async ({ browser }) => {
  await portraitHero(browser)
})

test("the fog edge is not a flat fill", async ({ browser }) => {
  test.setTimeout(60_000)
  await theFogEdgeIsNotAFlatFill(browser)
})

test("the first menu frame shows the ground before the hero sheets load", async ({ browser }) => {
  await theFirstMenuFrameWaitsForNoSheet(browser)
})

test("six seats hold the match budgets across three waves", async ({ browser }) => {
  test.setTimeout(660_000)
  await sixSeatMatch(browser)
})

test("create turns the home page into the room without a reload", async ({ browser }) => {
  await createKeepsThePage(browser)
})

test("a hero walking into the keep stays on the floor edge", async ({ browser }) => {
  await keepFloorBlocks(browser)
})

test("a hermit reveals the next chunk ring", async ({ browser }) => {
  test.setTimeout(180_000)
  await meetTheHermit(browser)
})

test("the new keep shares road defenses and rewards each survivor", async ({ browser }) => {
  await defendRoads(browser)
})

test("the new keep falls unattended and the same party can restart", async ({ browser }) => {
  await restartSiege(browser)
})

test("the new keep resumes held movement on reconnect", async ({ browser }) => {
  await resumeSiege(browser)
})

test("two heroes share explored land and permanently close a gate after dawn", async ({ browser }) => {
  await liberateRoad(browser)
})

test("a muted phone can inspect prices and use the mage controls", async ({ browser }) => {
  await quietControls(browser)
})

test("a discovered ruin celebrates once and keeps an upgrade across reload", async ({ browser }) => {
  await celebrateRuins(browser)
})

test("the sun sets across a full day and a distant keep calls for help", async ({ browser }) => {
  test.setTimeout(180_000)
  await watchTheSun(browser)
})

test("symbols replace field and map labels while each class hears its own reward", async ({ browser }) => {
  await playBySymbols(browser)
})

test("the last gate leaves the party free to explore and sail together", async ({ browser }) => {
  await sailTogether(browser)
})
