defmodule LastKeep.SiegeTest do
  use ExUnit.Case, async: true
  alias LastKeep.Siege

  defp match(role \\ "knight"), do: Siege.join(Siege.new(), "1", "Ada", role)
  defp act(s, action), do: Siege.command(s, "1", %{"action" => action})

  defp move(s, x, y),
    do: Siege.command(s, "1", %{"action" => "move", "x" => x, "y" => y})

  defp build(s, kind, site),
    do: Siege.command(s, "1", %{"action" => "build", "kind" => kind, "site" => site})

  defp upgrade(s, kind), do: Siege.command(s, "1", %{"action" => "upgrade", "kind" => kind})

  defp advance(s, ticks), do: Enum.reduce(1..ticks, s, fn _, s -> Siege.tick(s) end)

  defp fight(s, actions) do
    Enum.reduce_while(1..600, act(s, "start"), fn _, s ->
      next = Enum.reduce(actions, s, &act(&2, &1)) |> Siege.tick()
      if next.phase == "night", do: {:cont, next}, else: {:halt, next}
    end)
  end

  test "a lobby waits for a player to start and the same warning produces all six entrants" do
    s = match() |> advance(500)
    view = Siege.view(s)
    assert view.phase == "build"
    assert view.time == 0
    assert view.retaliation == nil
    assert Enum.map(view.lanes, & &1.count) == [3, 0, 0, 3]
    assert [%{id: "1", role: "knight", name: "Ada"}] = view.players
    assert Jason.decode!(Jason.encode!(view))["wood"] == 12
    refute Map.has_key?(view, :plan)
    opening = act(s, "start")
    assert opening.phase == "night"
    assert act(opening, "start") == opening
    assert Enum.all?(opening.enemies, &(&1.kind == "goblin"))

    {_, arrivals} =
      Enum.reduce(1..56, {opening, Siege.view(opening).enemies}, fn _, {last, acc} ->
        now = Siege.tick(last)

        new =
          Enum.reject(Siege.view(now).enemies, fn e ->
            Enum.any?(last.enemies, &(&1.id == e.id))
          end)

        {now, new ++ acc}
      end)

    for {lane, i} <- Enum.with_index(view.lanes) do
      group = Enum.filter(arrivals, &(&1.lane == i))
      assert length(group) == lane.count
      assert Enum.all?(group, &(abs(&1.x - lane.x) < 5 and abs(&1.y - lane.y) < 5))
    end
  end

  test "commands cannot mint wood, impersonate players, bypass costs or exceed movement limits" do
    s = match()
    assert Siege.join(s, "1", "New", "mage") == s
    assert Siege.join(s, "2", "Bo", "dragon") == s
    assert Siege.command(s, "nope", %{"action" => "start"}) == s
    assert Siege.leave(s, "1").players == %{}

    for input <- [
          nil,
          [],
          2,
          %{},
          %{"action" => :strike},
          %{"action" => "move", "x" => 1},
          %{"action" => "drop"}
        ] do
      assert Siege.command(s, "1", input) == s
    end

    for site <- [-1, 4, %{}, "0", 1.0, nil] do
      assert build(s, "tower", site) == s
    end

    assert move(s, 1, 1.01) == s
    assert move(s, nil, 0) == s
    assert build(s, "repair", 0) == s
    assert build(s, "keep", 0) == s
    assert act(s, "restart") == s
    assert act(s, "strike") == s
    assert act(s, "skill") == s
    assert build(s, "wall", 1).wood == 8
    tower = build(s, "tower", 0)
    assert tower.wood == 4
    assert build(tower, "wall", 0) == tower
    assert build(tower, "tower", 2) == tower
    assert build(tower, "wall", 3).wood == 0
  end

  test "the listed timber prices match each purchase" do
    s = %{match() | hp: 100}
    assert Siege.view(s).costs == %{"wall" => 4, "tower" => 8, "repair" => 5}

    for {kind, price} <- Siege.view(s).costs do
      poor = %{s | wood: price - 1}
      assert build(poor, kind, 0) == poor
      assert build(%{s | wood: price}, kind, 0).wood == 0
    end
  end

  test "a live gate marker matches Strike at the exact boundary for every class" do
    for {role, reach} <- [{"knight", 165}, {"mage", 290}, {"ranger", 355}] do
      s = match(role)
      gate = hd(s.gates)
      near = update_in(s.players["1"], &%{&1 | x: gate.x + 165, y: gate.y})
      assert Siege.view(near).gateReach == 165
      assert [%{gateTarget: nil, reach: ^reach}] = Siege.view(near).players
      assert act(near, "strike") == near

      open = %{near | wave: 2}
      assert [%{gateTarget: 0}] = Siege.view(open).players
      hit = act(open, "strike")
      assert hd(hit.gates).hp < gate.hp
      assert [%{gateTarget: 0, strike: cd}] = Siege.view(hit).players
      assert cd > 0
      assert act(hit, "strike") == hit

      last = %{open | gates: [gate | Enum.map(tl(open.gates), &%{&1 | hp: 0})]}

      for unavailable <- [
            update_in(open.players["1"].x, &(&1 + 1)),
            put_in(open.players["1"].hp, 0),
            %{open | phase: "over"},
            %{open | gates: [%{gate | hp: 0} | tl(open.gates)]},
            last
          ] do
        assert [%{gateTarget: nil}] = Siege.view(unavailable).players
        assert act(unavailable, "strike") == unavailable
      end
    end
  end

  test "each cooldown ring starts full and its denominator stays fixed until ready" do
    for {role, strike, skill, ultimate} <- [
          {"knight", 0.4, 4, 13},
          {"ranger", 0.3, 3.5, 14},
          {"mage", 0.7, 4.25, 11.5}
        ] do
      s = match(role) |> act("start")
      enemy = hd(s.enemies)
      ready = update_in(s.players["1"], &%{&1 | x: enemy.x, y: enemy.y, points: 1})
      durations = hd(Siege.view(ready).players).durations

      assert durations == %{
               strike: strike,
               skill: skill,
               ultimate: ultimate,
               dash: 2.25,
               recall: 4
             }

      for {action, seconds} <- durations do
        cast = act(ready, Atom.to_string(action))
        assert hd(Siege.view(cast).players)[action] == seconds
        assert hd(Siege.view(Siege.tick(cast)).players)[action] < seconds
      end

      spent = ready |> act("strike") |> upgrade("haste")
      assert hd(Siege.view(spent).players).durations.strike == strike
      cooled = advance(spent, round(strike * 20))
      assert_in_delta hd(Siege.view(cooled).players).durations.strike, strike - 0.05, 0.001
    end
  end

  test "normalized walking and dash respect the keep, world and cooldown" do
    s = match() |> move(1, 1) |> Siege.tick()
    assert_in_delta s.players["1"].x, 647.071, 0.001
    dash = act(s, "dash")
    assert dash.players["1"].x > 720
    assert act(dash, "dash") == dash
    assert [%{dash: 2.25}] = Siege.view(dash).players
    assert [%{kind: "dash"}] = Siege.view(dash).effects
    far = advance(dash, 310)
    assert far.effects == []
    assert [%{dash: t, x: x, y: y}] = Siege.view(far).players
    assert t == 0 and x == 2688 and y == 1640
    blocked = match() |> move(0, -1) |> advance(80)
    assert blocked.players["1"].y >= 428
  end

  test "every class can clear wave one by attacking, idle party loses and can restart" do
    for role <- ~w(knight ranger mage) do
      clear = fight(match(role), ["strike"])
      assert clear.phase == "build"
      assert clear.kills == 6 and clear.wave == 2 and clear.wood == 22
      assert Siege.view(clear).time == 60
      last = advance(clear, 1199)
      assert last.phase == "build"
      next = Siege.tick(last)
      assert next.phase == "night"
      assert Enum.any?(next.enemies, &(&1.kind == "wolf"))
    end

    party = Siege.join(match(), "2", "Bo", "ranger")
    loss = fight(party, [])
    assert loss.hp == 0 and loss.phase == "over"
    assert %{time: 0, dayLength: 0, dayRemaining: +0.0} = Siege.view(loss)
    assert build(loss, "repair", 0) == loss
    assert act(loss, "start") == loss
    fresh = act(loss, "restart")
    assert fresh.hp == 300 and fresh.tick == loss.tick
    assert fresh.players == party.players
    assert fresh.enemies == [] and fresh.effects == []
  end

  test "each land waits for the first horn, then counts down at 20 Hz until night" do
    for {seconds, land} <- Enum.with_index([60, 55, 50, 45, 45], 1) do
      opening = Siege.new(15, land) |> Siege.join("1", "Ada", "knight") |> advance(1201)

      assert %{phase: "build", time: 0, dayLength: 0, dayRemaining: +0.0} = Siege.view(opening)

      dawn = hunt_hexer(opening)
      full = seconds * 1.0

      assert %{phase: "build", wave: 2, time: ^seconds, dayLength: ^seconds, dayRemaining: ^full} =
               Siege.view(dawn)

      assert %{time: ^seconds, dayLength: ^seconds, dayRemaining: remaining} =
               Siege.view(Siege.tick(dawn))

      assert remaining == seconds - 0.05
      last = advance(dawn, seconds * 20 - 1)

      assert %{phase: "build", time: 1, dayLength: ^seconds, dayRemaining: 0.05} =
               Siege.view(last)

      for night <- [act(dawn, "start"), Siege.tick(last)] do
        assert %{phase: "night", time: 0, dayLength: 0, dayRemaining: +0.0} = Siege.view(night)
        assert night.enemies != []
      end
    end
  end

  test "defending a threatened side buys time and a tower can kill, even while heroes are away" do
    baseline = match() |> act("start") |> advance(170)
    quiet = match() |> build("wall", 1) |> act("start") |> advance(170)
    wall = match() |> build("wall", 0) |> act("start") |> advance(170)
    tower = match() |> build("tower", 0) |> act("start") |> advance(170)
    assert quiet.hp == baseline.hp
    assert wall.hp > quiet.hp
    assert hd(wall.sites).hp < 200
    assert tower.kills > 0 and tower.hp > baseline.hp
    assert advance(wall, 150).sites |> hd() |> Map.fetch!(:kind) == nil
    repaired = build(wall, "repair", nil)
    assert repaired.wood == wall.wood - 5
    assert repaired.hp == min(300, wall.hp + 80)
    assert build(repaired, "repair", nil) == repaired
  end

  test "strike, crowd control, healing, and revival use server time" do
    s = match("mage") |> act("start") |> advance(70)
    frozen = act(s, "skill")
    assert frozen != s
    assert frozen == act(frozen, "skill")
    targets = Enum.filter(frozen.enemies, &(&1.stunned > s.tick))
    assert targets != []
    moved = advance(frozen, 20)
    assert Enum.all?(targets, &(&1 in moved.enemies))
    assert act(moved, "ultimate").kills > moved.kills

    s = match() |> Siege.join("2", "Bo", "mage")
    s = put_in(s.players["2"].hp, 10) |> act("start")
    rally = act(s, "ultimate")
    assert rally.players["2"].hp == 85
    assert act(rally, "ultimate") == rally
    s = put_in(s.players["1"], %{s.players["1"] | x: 128, y: 164, hp: 1})
    dead = s |> act("start") |> Siege.tick()
    assert dead.players["1"].hp == 0
    assert act(dead, "dash") == dead
    assert advance(dead, 99).players["1"].hp == 0
    assert advance(dead, 100).players["1"].hp == 180
  end

  test "a ranger's volley hits multiple targets and arrow storm reaches both gates" do
    s = match("ranger") |> act("start")
    assert act(s, "ultimate").kills == 2
    ready = advance(s, 75)
    volley = act(ready, "skill")
    assert Enum.count(volley.effects, &(&1.kind == "arrow")) > 1
    assert act(volley, "skill") == volley
  end

  test "night rewards bank individually, change real strikes and reset after defeat" do
    party = match("ranger") |> Siege.join("2", "Bo", "mage")
    assert upgrade(party, "vigor") == party
    dawn = fight(party, ["strike", "skill", "ultimate"])
    assert dawn.phase == "build"
    assert dawn.players["1"].points == 1 and dawn.players["2"].points == 1
    assert upgrade(dawn, "bogus") == dawn
    armor = upgrade(dawn, "vigor")
    assert armor.players["1"].hp == 150 and armor.players["1"].maxHp == 150
    assert armor.players["1"].vigor == 1
    assert armor.players["2"] == dawn.players["2"]
    assert upgrade(armor, "vigor") == armor
    night = dawn |> act("start") |> advance(75)
    base = act(night, "strike")
    power = night |> upgrade("might") |> act("strike")
    quick = night |> upgrade("haste") |> act("strike")
    assert hd(base.effects).amount == 26
    assert hd(power.effects).amount == 30
    assert quick.players["1"].strike == base.players["1"].strike - 1
    restarted = fight(armor, []) |> act("restart")
    assert restarted.players == party.players
  end

  test "banked points survive skipping upgrades and cannot be lost to a capped haste rank" do
    second =
      match("ranger")
      |> fight(["strike", "skill", "ultimate"])
      |> fight(["strike", "skill", "ultimate"])

    assert second.players["1"].points == 2
    capped = put_in(second.players["1"].haste, 4)
    assert upgrade(capped, "haste") == capped

    assert [%{canHaste: false, reach: 355, durations: %{strike: 0.1}}] =
             Siege.view(capped).players

    assert [%{canHaste: true}] = Siege.view(second).players
    spent = capped |> upgrade("might") |> upgrade("vigor")
    assert spent.players["1"].points == 0
    assert spent.players["1"].maxHp == 150
    assert spent.players["1"].might == 1
  end

  test "goblins form ranks instead of collapsing onto one point at the keep" do
    siege = match() |> act("start") |> advance(190)
    assert siege.hp < siege.maxHp
    assert length(siege.enemies) == 6

    for a <- siege.enemies, b <- siege.enemies, a.id < b.id do
      assert (a.x - b.x) ** 2 + (a.y - b.y) ** 2 >= 34 ** 2
    end
  end

  test "room seeds reproduce the same opening, then vary the next approaches and reroll on restart" do
    room = fn seed -> Siege.new(seed) |> Siege.join("1", "Ada", "ranger") end
    first = room.(42)
    second = room.(43)

    assert Map.delete(Siege.view(first), :terrainSeed) ==
             Map.delete(Siege.view(second), :terrainSeed)

    dawn = fight(first, ["strike"])
    assert dawn == fight(room.(42), ["strike"])
    refute Siege.view(dawn).lanes == Siege.view(fight(second, ["strike"])).lanes
    restarted = first |> fight([]) |> act("restart")
    assert restarted.seed == second.seed

    assert Siege.view(fight(restarted, ["strike"])).lanes ==
             Siege.view(fight(second, ["strike"])).lanes
  end

  test "a dawn cache pays the party once, even with two heroes nearby, and expires at night" do
    dawn = match("ranger") |> fight(["strike"])
    assert %{x: x, y: y} = Siege.view(dawn).cache
    assert Siege.view(act(dawn, "start")).cache == nil
    last = advance(dawn, 1199)
    assert Siege.view(last).cache == dawn.cache
    assert Siege.view(Siege.tick(last)).cache == nil
    assert advance(dawn, 1).wood == dawn.wood
    party = Siege.join(dawn, "2", "Bo", "mage")
    players = Map.new(party.players, fn {id, p} -> {id, %{p | x: x + 48, y: y}} end)
    claimed = %{party | players: players} |> Siege.tick()
    assert claimed.cache == nil
    assert claimed.wood == dawn.wood + 4
    assert advance(claimed, 5).wood == claimed.wood
    assert [%{kind: "build", tx: ^x, ty: ^y, amount: 4} | _] = claimed.effects
  end

  test "standing still and holding strike loses on night two for every class" do
    for role <- ~w(knight ranger mage), seed <- 0..3 do
      loss =
        Siege.new(seed) |> Siege.join("1", "Ada", role) |> fight(["strike"]) |> fight(["strike"])

      assert loss.wave == 2
      assert loss.phase == "over"
      assert Enum.any?(loss.enemies, &(&1.kind == "hexer"))
    end
  end

  test "a ranger can intercept a hexer with a saved arrow storm before the first shot" do
    opening = match("ranger") |> fight(["strike"]) |> act("start") |> advance(28)
    assert Enum.any?(opening.enemies, &(&1.kind == "hexer"))
    defended = opening |> act("ultimate") |> advance(25)
    refute Enum.any?(defended.enemies, &(&1.kind == "hexer"))
    assert defended.hp == opening.hp
  end

  test "a hexer channels at its road's defense before the keep" do
    dawn = match() |> fight(["strike"])
    open = dawn |> act("start") |> advance(50)
    hexer = Enum.find(open.enemies, &(&1.kind == "hexer"))
    assert open.hp == dawn.hp - 32
    assert hexer.tx == 640 and hexer.ty == 360
    defended = dawn |> build("wall", hexer.lane) |> act("start") |> advance(50)
    wall = Enum.at(defended.sites, hexer.lane)
    assert wall.hp == wall.maxHp - 32
    assert defended.hp == dawn.hp

    assert Enum.any?(
             Siege.view(defended).enemies,
             &(&1.kind == "hexer" and &1.tx == wall.x and &1.ty == wall.y)
           )

    first = Enum.find(open.effects, &(&1.kind == "hex"))
    assert first.amount == 32
    before_second = advance(open, 39)
    refute Enum.any?(before_second.effects, &(&1.kind == "hex"))
    assert Enum.any?(Siege.tick(before_second).effects, &(&1.kind == "hex" and &1.amount == 32))
    assert_in_delta :math.sqrt((hexer.x - 640) ** 2 + (hexer.y - 360) ** 2), 458, 3
  end

  defp hunt_hexer(s) do
    Enum.reduce_while(1..600, act(s, "start"), fn _, state ->
      hero = state.players["1"]
      hexer = Enum.find(state.enemies, &(&1.kind == "hexer"))
      target = hexer || %{x: 640, y: 455}
      dx = target.x - hero.x
      dy = target.y - hero.y
      length = max(1, :math.sqrt(dx * dx + dy * dy))
      state = if length < 100, do: move(state, 0, 0), else: move(state, dx / length, dy / length)

      state =
        if length > 240 and (hexer != nil or state.elapsed > 55),
          do: act(state, "dash"),
          else: state

      next = state |> act("strike") |> act("skill") |> act("ultimate") |> Siege.tick()
      if next.phase == "night", do: {:cont, next}, else: {:halt, next}
    end)
  end

  test "a solo knight can reach the fifth night boss through play" do
    s =
      Enum.reduce(1..4, match(), fn _, s ->
        s |> upgrade("might") |> build("repair", nil) |> hunt_hexer()
      end)

    assert s.wave == 5
    night = act(s, "start")
    assert Enum.any?(night.enemies, &(&1.kind == "boss"))
    assert fight(night, []).phase == "over"
  end

  test "the Dark Citadel sends its boss on night three" do
    s =
      Siege.new(15, 5)
      |> Siege.join("1", "Ada", "knight")
      |> hunt_hexer()
      |> upgrade("might")
      |> hunt_hexer()

    assert s.wave == 3
    assert Enum.any?(act(s, "start").enemies, &(&1.kind == "boss"))
  end
end
