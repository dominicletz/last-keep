defmodule LastKeep.Siege.LandTest do
  use ExUnit.Case, async: true

  alias LastKeep.Siege

  defp start(land \\ 1), do: Siege.new(15, land) |> Siege.join("a", "Ada", "knight")
  defp act(s, action), do: Siege.command(s, "a", %{"action" => action})
  defp walk(s, x, y), do: Siege.command(s, "a", %{"action" => "move", "x" => x, "y" => y})

  defp travel(state, target) do
    Enum.reduce_while(1..320, state, fn _, s ->
      p = s.players["a"]
      dx = target.x - p.x
      dy = target.y - p.y
      length = :math.sqrt(dx * dx + dy * dy)

      if length < 45 do
        {:halt, walk(s, 0, 0)}
      else
        {:cont, walk(s, dx / length, dy / length) |> Siege.tick()}
      end
    end)
  end

  defp night(state) do
    Enum.reduce_while(1..600, act(state, "start"), fn _, s ->
      if s.phase == "night" do
        {:cont, s |> act("strike") |> act("skill") |> act("ultimate") |> Siege.tick()}
      else
        {:halt, s}
      end
    end)
  end

  defp assault(state, gate) do
    Enum.reduce_while(1..150, travel(state, gate), fn _, s ->
      struck = act(s, "strike")

      if Enum.at(struck.gates, gate.id).hp == 0,
        do: {:halt, struck},
        else: {:cont, Siege.tick(struck)}
    end)
  end

  test "every mine and gate starts in fog and can be found along the road" do
    for seed <- 1..100 do
      state = Siege.new(seed)
      assert %{gates: [], landmarks: []} = Siege.view(state)

      for gate <- state.gates do
        mine = Enum.at(state.landmarks, 4 * gate.id)
        assert mine.kind == "mine"
        scout = Siege.join(state, "a", "Ada", "knight")
        discovered = scout |> travel(mine) |> Siege.view()
        assert mine in discovered.landmarks
      end
    end
  end

  test "the whole party keeps discoveries across recall, and spends each landmark once" do
    party = start() |> Siege.join("b", "Bo", "ranger")
    assert %{landmarks: [], gates: [], stone: 0} = Siege.view(party)
    assert act(party, "claim") == party
    [mine, village, ruin, shrine] = Enum.drop(party.landmarks, 12)
    camp = travel(party, village)
    assert act(camp, "claim") == camp
    collected = camp |> travel(mine) |> act("claim")
    assert collected.stone == 2
    assert act(collected, "claim") == collected
    outpost = collected |> travel(village) |> act("claim")
    assert outpost.stone == 0
    assert outpost.wood == collected.wood
    assert Siege.view(collected).outpostIncome == 0
    assert Siege.view(outpost).outpostIncome == 2
    assert Enum.any?(Siege.view(outpost).gates, &(&1.id == 3))
    assert Enum.any?(Siege.view(outpost).landmarks, &(&1.id == 13 and &1.claimed))
    restored = outpost |> travel(ruin) |> act("claim")
    assert restored.players["b"].points == 1
    assert restored.players["a"].points == 1
    wounded = put_in(%{restored | hp: 100}.players["b"].hp, 10)
    healed = wounded |> travel(shrine) |> act("claim")
    assert healed.hp == 180
    assert healed.players["b"].hp == 110
    recalled = act(healed, "recall")
    assert recalled.players["a"].x == 640
    assert recalled.explored == healed.explored
    assert act(recalled, "recall") == recalled
    assert Enum.any?(Siege.view(recalled).players, &(&1.recall == 4))
    dawn = night(recalled)
    assert dawn.wave == 2
    assert dawn.wood == 24
  end

  test "four reachable gates release a land, remove their roads and pass upgrades to the next party" do
    s = start()
    se = Enum.at(s.gates, 3)
    hidden = travel(s, se)
    assert %{gates: [%{id: 3, seals: ["dawn"]}], lastSeal: "outpost"} = Siege.view(hidden)
    assert act(hidden, "strike") == hidden

    dawn =
      hidden
      |> act("recall")
      |> night()
      |> Siege.command("a", %{"action" => "upgrade", "kind" => "might"})

    assert dawn.players["a"].might == 1
    assert act(dawn, "next") == dawn
    assert act(dawn, "strike") == dawn
    siege = travel(dawn, se)
    assert %{gates: [%{id: 3, seals: []}], players: [%{gateTarget: 3}]} = Siege.view(siege)
    hit = act(siege, "strike")
    assert hit.players["a"].hp == 170
    assert act(hit, "strike") == hit
    assert hd(Siege.view(hit).gates).hp < se.hp
    broken = assault(hit, se)
    assert broken.time > siege.time
    assert broken.time == siege.time - (broken.tick - siege.tick) + 12 * 20
    assert Siege.view(broken).dayLength == 72
    assert Siege.view(broken).dayRemaining == broken.time / 20
    assert Siege.view(broken).liberated == 1
    assert Siege.view(broken).retaliation == 0
    assert [%{id: 3, hp: 0, seals: []}] = Siege.view(broken).gates
    assert length(broken.plan) == length(dawn.plan) + 1
    refute Enum.any?(broken.plan, &(&1.lane == se.id))
    assert Enum.at(Siege.view(broken).lanes, se.id).count == 0
    assert Enum.at(broken.gates, se.id).hp == 0
    locked = Enum.reduce([2, 0], broken, fn n, s -> assault(s, Enum.at(s.gates, n)) end)
    assert Siege.view(locked).dayLength == 96
    assert Siege.view(locked).retaliation == 1
    assert Siege.view(locked).lastSeal == "outpost"
    final = Enum.at(locked.gates, 1)
    near = travel(locked, final)
    assert Enum.map(Siege.view(near).gates, & &1.seals) == [[], ["outpost", "night"], [], []]
    assert [%{gateTarget: nil}] = Siege.view(near).players
    assert act(near, "strike") == near
    late = near |> act("recall") |> defend() |> travel(final)
    assert Siege.view(late).wave == 3
    assert Enum.at(Siege.view(late).gates, 1).seals == ["outpost"]
    assert act(late, "strike") == late
    unlocked = locked |> act("recall") |> settlement()
    assert Siege.view(unlocked).lastSeal == "night"
    waiting = travel(unlocked, final)
    assert Enum.at(Siege.view(waiting).gates, 1).seals == ["night"]
    assert act(waiting, "strike") == waiting
    cleared = unlocked |> act("recall") |> defend()
    assert Siege.view(cleared).retaliation == nil
    assert Siege.view(cleared).dayLength == 60
    assert Siege.view(cleared).lastSeal == nil
    assert Enum.at(Siege.view(cleared).gates, 1).seals == []
    won = assault(cleared, final)
    assert won.phase == "won"
    assert %{time: 0, dayLength: 0, dayRemaining: +0.0} = Siege.view(won)
    assert Siege.view(won).liberated == 4
    assert Siege.view(won).retaliation == nil
    assert Enum.all?(Siege.view(won).gates, &(&1.seals == []))
    assert won.enemies == [] and won.plan == []
    assert act(won, "start") == won
    assert act(won, "next") == won
    fresh = won |> act("recall") |> act("next")
    assert fresh.land == 2 and fresh.landName == "Frostlands"
    assert fresh.players["a"].might == 1
    assert fresh.players["a"].hp == 180
    assert fresh.gates != won.gates
    assert Siege.view(fresh).gates == []
    assert fresh.wave == 1 and fresh.phase == "build"
    assert act(fresh, "next") == fresh
  end

  test "the last gate restores everyone, leaving the roads open until someone boards" do
    day = start() |> settlement() |> act("recall") |> night()
    assert Siege.view(day).ship == nil
    three = Enum.reduce([3, 2, 0], day, fn n, s -> assault(s, Enum.at(s.gates, n)) end)
    safe = three |> act("recall") |> defend()
    final = Enum.at(safe.gates, 1)

    raid =
      safe
      |> travel(final)
      |> Siege.join("b", "Bo", "mage")
      |> act("start")

    assert raid.enemies != []

    won =
      raid
      |> update_in(
        [:players, "b"],
        &%{&1 | hp: 0, revive: raid.tick + 100, recall: raid.tick + 80}
      )
      |> assault(final)

    assert %{phase: "won", ship: ship, enemies: [], cache: nil} = Siege.view(won)
    assert won.hp == won.maxHp
    assert Enum.all?(won.players, fn {_, p} -> p.hp == p.maxHp and p.recall == 0 end)
    assert Enum.all?(Siege.view(won).players, &(!&1.canSail))

    for action <- ~w(start next restart strike skill ultimate dash) do
      assert act(won, action) == won
    end

    assert Siege.command(won, "a", %{"action" => "build", "kind" => "wall", "site" => 0}) == won

    rested = Enum.reduce(1..1500, won, fn _, s -> Siege.tick(s) end)
    assert rested.phase == "won" and rested.wave == won.wave
    assert rested.time == 0 and rested.enemies == [] and rested.effects == []

    ruin = Enum.at(rested.landmarks, 6)
    scout = rested |> travel(ruin) |> act("claim")
    assert MapSet.size(scout.explored) > MapSet.size(won.explored)
    assert scout.players["b"].points == 1
    assert act(scout, "claim") == scout
    equipped = Siege.command(scout, "b", %{"action" => "upgrade", "kind" => "vigor"})
    assert equipped.players["b"].maxHp == 140

    dock = travel(equipped, ship)
    assert Enum.find(Siege.view(dock).players, &(&1.id == "a")).canSail
    assert Siege.command(dock, "b", %{"action" => "next"}) == dock
    left = travel(dock, ruin)
    assert act(left, "next") == left
    home = act(left, "recall")
    assert Enum.find(Siege.view(home).players, &(&1.id == "a")).canSail
    assert act(home, "restart") == home
    voyage = act(home, "next")
    assert %{phase: "build", land: 2, ship: nil, liberated: 0} = Siege.view(voyage)
    assert voyage.players["a"].points == 3
    assert %{hp: 140, vigor: 1, points: 0} = voyage.players["b"]
    assert act(voyage, "next") == voyage
  end

  defp full_party do
    Enum.reduce(1..14, start(), fn n, land ->
      Siege.join(land, to_string(n), "Mage #{n}", "mage")
    end)
  end

  defp recall_party(state) do
    Enum.reduce(Map.keys(state.players), state, &Siege.command(&2, &1, %{"action" => "recall"}))
  end

  defp assert_distinct(players) do
    assert length(players) == 15

    for a <- players, b <- players, a.id != b.id do
      assert (a.x - b.x) ** 2 + (a.y - b.y) ** 2 >= 55 * 55
    end
  end

  test "a full party stays distinct on joining, recalling and reviving at the keep" do
    party = full_party()
    assert Siege.join(party, "extra", "Extra", "mage") == party
    assert_distinct(Siege.view(party).players)

    away = Map.new(party.players, fn {id, p} -> {id, %{p | x: 1400, y: 920}} end)
    fallen = Map.new(away, fn {id, p} -> {id, %{p | hp: 0, revive: party.tick + 1}} end)
    home = recall_party(%{party | players: away})
    revived = Siege.tick(%{party | players: fallen})

    for state <- [home, revived], {id, p} <- state.players do
      assert p.hp == p.maxHp
      assert {p.x, p.y} == {party.players[id].x, party.players[id].y}
      assert (p.x - 640) ** 2 + (p.y - 360) ** 2 <= 156 * 156
    end
  end

  test "a full party can recall to distinct berths within reach of the skyship" do
    won = LastKeep.Siege.Land.break_gate(%{full_party() | gates: []}, 20)
    players = Siege.view(recall_party(won)).players
    assert_distinct(players)
    assert Enum.all?(players, & &1.canSail)
  end

  test "the extra wolf appears on the promised lane at the horn or one second after a night siege" do
    dawn = start() |> night()
    gate = hd(dawn.gates)
    ready = travel(dawn, gate)
    wolves = fn state -> for e <- Siege.view(state).enemies, e.kind == "wolf", do: e.lane end
    assert wolves.(act(ready, "start")) == [3]
    day = assault(ready, gate)
    assert Siege.view(day).retaliation == 1
    opening = act(day, "start")
    assert Siege.view(opening).retaliation == 1
    assert Enum.sort(wolves.(opening)) == [1, 3]

    broken = ready |> act("start") |> assault(gate)

    assert %{
             phase: "night",
             liberated: 1,
             retaliation: 1,
             time: 0,
             dayLength: 0,
             dayRemaining: +0.0
           } =
             Siege.view(broken)

    before = Enum.reduce(1..19, broken, fn _, s -> Siege.tick(s) end)
    assert wolves.(before) == [3]
    assert Enum.sort(wolves.(Siege.tick(before))) == [1, 3]
  end

  test "expedition rules escalate and defeat retries the reached land" do
    assert Enum.count(start(2).plan, &(&1.kind == "wolf")) == 3
    assert Enum.any?(start(3).plan, &(&1.kind == "ogre"))
    assert night(start(4)).wood == 28
    lost = Enum.reduce(1..600, act(start(5), "start"), fn _, s -> Siege.tick(s) end)
    assert lost.phase == "over"
    assert act(lost, "restart").land == 5
  end

  defp settlement(s) do
    [mine, village | _] = Enum.drop(s.landmarks, 4)
    s |> travel(mine) |> act("claim") |> travel(village) |> act("claim")
  end

  defp defend(s) do
    s
    |> Siege.command("a", %{"action" => "build", "site" => 1, "kind" => "tower"})
    |> travel(%{x: 991, y: 222})
    |> night()
  end

  test "a fresh Dark Citadel checkpoint remains winnable by exploring ruins first" do
    s = start(5) |> settlement()

    prepared =
      Enum.reduce(Enum.filter(s.landmarks, &(&1.kind == "ruin")), s, fn ruin, s ->
        s
        |> travel(ruin)
        |> act("claim")
        |> Siege.command("a", %{"action" => "upgrade", "kind" => "might"})
      end)

    assert prepared.players["a"].might == 4

    dawn =
      prepared
      |> act("recall")
      |> night()
      |> Siege.command("a", %{"action" => "upgrade", "kind" => "might"})

    assert dawn.wave == 2
    three = Enum.reduce([3, 2, 0], dawn, fn n, s -> assault(s, Enum.at(s.gates, n)) end)
    safe = three |> act("recall") |> defend()
    assert safe.wave == 3
    assert assault(safe, Enum.at(safe.gates, 1)).phase == "won"
  end

  test "the campaign can be finished in one run using only player commands" do
    finished =
      Enum.reduce(1..5, start(), fn land, state ->
        assert state.land == land

        dawn =
          state
          |> settlement()
          |> act("recall")
          |> night()
          |> Siege.command("a", %{"action" => "upgrade", "kind" => "might"})

        assert dawn.wave == 2
        three = Enum.reduce([3, 2, 0], dawn, fn n, s -> assault(s, Enum.at(s.gates, n)) end)
        assert Siege.view(three).liberated == 3
        safe = three |> act("recall") |> defend()
        assert safe.wave == 3
        won = assault(safe, Enum.at(safe.gates, 1))
        assert won.phase == "won"
        assert won.players["a"].might == land
        assert act(won, "next") == won
        assert act(won, "restart") == won
        home = act(won, "recall")
        if land == 5, do: home, else: act(home, "next")
      end)

    assert act(finished, "next") == finished
    replay = act(finished, "restart")
    assert replay.land == 1 and replay.players["a"].might == 0
  end
end
