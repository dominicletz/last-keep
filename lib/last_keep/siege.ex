defmodule LastKeep.Siege do
  @moduledoc """
  One authoritative, deterministic Last Keep match. Advance at 20 Hz.
  The same ordered raid plan drives the warning flags and the actual spawns.
  """

  alias LastKeep.Siege.Land
  @hz 20
  @keep %{x: 640, y: 360}
  @ship %{x: 762, y: 584, reach: 190}
  @capacity 15
  @homes (for slot <- 0..(@capacity - 1) do
            ring = div(slot, 8)
            angle = :math.pi() * (0.5 + 0.75 * slot + 0.125 * ring)
            radius = 95 + ring * 60

            %{
              x: @keep.x + round(radius * :math.cos(angle)),
              y: @keep.y + round(radius * :math.sin(angle))
            }
          end)
  @berths [
    hd(@homes)
    | for i <- 0..(@capacity - 2) do
        angle = :math.pi() * i / (@capacity - 2)
        radius = if rem(i, 2) == 0, do: 178, else: 120

        %{
          x: @ship.x + round(radius * :math.cos(angle)),
          y: @ship.y + round(radius * :math.sin(angle))
        }
      end
  ]
  @entries [%{x: 128, y: 164}, %{x: 1152, y: 164}, %{x: 128, y: 556}, %{x: 1152, y: 556}]
  @roles %{"knight" => 180, "ranger" => 110, "mage" => 100}
  @monsters %{
    "hexer" => %{hp: 66, speed: 4, damage: 32},
    "goblin" => %{hp: 54, speed: 4, damage: 9},
    "wolf" => %{hp: 45, speed: 6, damage: 12},
    "ogre" => %{hp: 175, speed: 3, damage: 26},
    "boss" => %{hp: 520, speed: 2.5, damage: 48}
  }
  @gate_reach 165
  @repair_cost 5
  @defenses %{"wall" => {4, 200}, "tower" => {8, 100}}
  @costs Map.new(@defenses, fn {kind, {price, _}} -> {kind, price} end)
         |> Map.put("repair", @repair_cost)
  @actions %{"strike" => :strike, "skill" => :skill, "ultimate" => :ultimate, "dash" => :dash}
  @abilities [:recall | Map.values(@actions)]

  def capacity, do: @capacity

  def new(seed \\ 0) do
    new(seed, 1)
  end

  def new(seed, index) when is_integer(seed) and index in 1..5 do
    sites =
      for {gate, id} <- Enum.with_index(@entries) do
        %{
          id: id,
          x: div(640 + gate.x, 2),
          y: div(360 + gate.y, 2),
          kind: nil,
          hp: 0,
          maxHp: 0,
          ready: 0
        }
      end

    %{
      phase: "build",
      tick: 0,
      time: 0,
      wave: 1,
      hp: 300,
      maxHp: 300,
      wood: 12,
      kills: 0,
      players: %{},
      sites: sites,
      enemies: [],
      effects: [],
      sequence: 0,
      seed: seed,
      cache: nil,
      retaliation: nil,
      plan: raid(1, seed, index),
      elapsed: 0
    }
    |> Map.merge(Land.new(seed, index))
  end

  def join(state, id, name, role)
      when is_binary(id) and is_binary(name) and is_map_key(@roles, role) and
             map_size(state.players) < @capacity do
    occupied = Enum.map(Map.values(state.players), & &1.slot)
    slot = Enum.find(0..map_size(state.players), &(&1 not in occupied))
    home = Enum.fetch!(@homes, slot)
    hp = @roles[role]

    hero = %{
      id: id,
      slot: slot,
      points: 0,
      might: 0,
      haste: 0,
      vigor: 0,
      name: name,
      role: role,
      hp: hp,
      maxHp: hp,
      x: home.x,
      y: home.y,
      dx: 0,
      dy: 0,
      strike: 0,
      strike_span: 0,
      skill: 0,
      ultimate: 0,
      dash: 0,
      recall: 0,
      revive: 0
    }

    %{state | players: Map.put_new(state.players, id, hero)}
  end

  def join(state, _, _, _), do: state
  def leave(state, id), do: %{state | players: Map.delete(state.players, id)}

  def view(state) do
    players =
      for {_, hero} <- state.players do
        {reach, _, _, _, _, _} = attack(hero.role, :strike)
        gate = gate_target(state, hero)

        public =
          hero
          |> Map.drop([:dx, :dy, :revive, :slot, :strike_span])
          |> Map.merge(%{
            reach: reach,
            canSail: can_sail?(state, hero),
            canHaste: upgrade(hero, "haste") != nil,
            gateTarget: if(is_map(gate), do: gate.id),
            durations: durations(hero, state.tick)
          })

        Enum.reduce(@abilities, public, fn key, acc ->
          Map.put(acc, key, max(0, hero[key] - state.tick) / @hz)
        end)
      end

    counts = Enum.frequencies_by(state.plan, & &1.lane)

    lanes =
      for {gate, i} <- Enum.with_index(@entries), do: Map.put(gate, :count, Map.get(counts, i, 0))

    day_remaining = state.time / @hz

    state
    |> Map.take([:tick, :phase, :wave, :hp, :maxHp, :wood, :kills, :cache, :retaliation])
    |> Map.merge(Land.view(state))
    |> Map.merge(%{
      time: ceil(day_remaining),
      dayRemaining: day_remaining,
      dayLength: if(state.phase == "build", do: div(state.elapsed + state.time, @hz), else: 0),
      gateReach: @gate_reach,
      ship: if(state.phase == "won", do: @ship),
      costs: @costs,
      players: players,
      lanes: lanes,
      sites: Enum.map(state.sites, &Map.delete(&1, :ready)),
      effects: Enum.map(state.effects, &Map.delete(&1, :until)),
      enemies:
        Enum.map(state.enemies, &Map.take(&1, [:id, :kind, :lane, :x, :y, :hp, :maxHp, :tx, :ty]))
    })
  end

  def command(state, id, input) do
    case Map.fetch(state.players, id) do
      {:ok, hero} -> act(state, hero, input)
      :error -> state
    end
  end

  defp can_sail?(state, hero) do
    state.phase == "won" and hero.hp > 0 and distance(hero, @ship) <= @ship.reach
  end

  defp embark(state, land) do
    fresh = %{new(state.seed + 1, land) | tick: state.tick, sequence: state.sequence}

    Enum.reduce(state.players, fresh, fn {id, hero}, s ->
      s = join(s, id, hero.name, hero.role)

      if land > state.land do
        carried = Map.take(hero, [:might, :haste, :vigor, :points, :maxHp])
        update_in(s.players[id], fn p -> Map.merge(%{p | hp: hero.maxHp}, carried) end)
      else
        s
      end
    end)
  end

  defp act(%{phase: "over"} = state, _, %{"action" => "restart"}), do: embark(state, state.land)
  defp act(%{phase: "over"} = state, _, _), do: state

  defp act(%{phase: "won", land: index} = state, p, %{"action" => "next"}) when index < 5 do
    if can_sail?(state, p), do: embark(state, index + 1), else: state
  end

  defp act(%{phase: "won", land: 5} = state, p, %{"action" => "restart"}) do
    if can_sail?(state, p), do: embark(state, 1), else: state
  end

  defp act(state, p, %{"action" => "move", "x" => x, "y" => y})
       when is_number(x) and is_number(y) and abs(x) <= 1 and abs(y) <= 1 do
    length = max(1, :math.sqrt(x * x + y * y))
    put_in(state.players[p.id], %{p | dx: x / length, dy: y / length})
  end

  defp act(state, %{hp: 0}, _), do: state
  defp act(state, p, %{"action" => "claim"}), do: Land.claim(state, p)

  defp act(state, p, %{"action" => "recall"}) when state.tick >= p.recall do
    berth = Enum.fetch!(if(state.phase == "won", do: @berths, else: @homes), p.slot)
    home = %{p | x: berth.x, y: berth.y, dx: 0, dy: 0}
    state |> put_in([:players, p.id], home) |> cooldown(p, :recall) |> effect("dash", p, home, 0)
  end

  defp act(%{phase: "build"} = state, _, %{"action" => "start"}), do: start(state)

  defp act(state, %{points: points} = p, %{"action" => "upgrade", "kind" => choice})
       when points > 0 do
    case upgrade(p, choice) do
      nil -> state
      hero -> put_in(state.players[p.id], %{hero | points: points - 1})
    end
  end

  defp act(%{phase: "won"} = state, _, _), do: state

  defp act(state, _, %{"action" => "build", "kind" => "repair"})
       when state.wood >= @repair_cost and state.hp < state.maxHp do
    amount = min(state.maxHp - state.hp, 80)

    repaired = %{state | wood: state.wood - @repair_cost, hp: state.hp + amount}
    effect(repaired, "heal", @keep, @keep, amount)
  end

  defp act(state, _, %{"action" => "build", "kind" => kind, "site" => index})
       when is_map_key(@defenses, kind) and is_integer(index) and index >= 0 and index < 4 do
    {cost, hp} = @defenses[kind]
    site = Enum.at(state.sites, index)

    if state.wood >= cost and is_nil(site.kind) and
         not Enum.any?(state.enemies, &(distance(site, &1) < 40)) do
      fort = %{site | hp: hp, maxHp: hp, kind: kind, ready: 0}
      state = %{state | wood: state.wood - cost, sites: List.replace_at(state.sites, index, fort)}
      effect(state, "build", site, site, 0)
    else
      state
    end
  end

  defp act(%{phase: "build"} = state, _, %{"action" => "ultimate"}), do: state

  defp act(state, p, %{"action" => "strike"}) when p.strike <= state.tick do
    case gate_target(state, p) do
      nil -> cast(state, p, :strike)
      :sealed -> state
      gate -> siege_gate(state, p, gate)
    end
  end

  defp act(state, p, %{"action" => name}) when is_map_key(@actions, name) do
    action = @actions[name]
    if p[action] <= state.tick, do: cast(state, p, action), else: state
  end

  defp act(state, _, _), do: state

  defp gate_target(state, p) when p.hp == 0 or state.phase in ["over", "won"],
    do: nil

  defp gate_target(state, p) do
    case nearest(Enum.filter(state.gates, &(&1.hp > 0)), p, @gate_reach) do
      nil -> nil
      gate -> if Land.seals(state, gate) == [], do: gate, else: :sealed
    end
  end

  defp siege_gate(state, p, gate) do
    {_, _, kind, base, _, _} = attack(p.role, :strike)
    amount = min(gate.hp, round(base * (1 + 0.15 * p.might)))
    struck = %{gate | hp: gate.hp - amount}

    state =
      %{state | gates: List.replace_at(state.gates, gate.id, struck)}
      |> cooldown(p, :strike)
      |> effect(kind, p, gate, amount)

    if struck.hp == 0 do
      state |> effect("burst", gate, gate, 0) |> Land.break_gate(@hz)
    else
      state |> effect("hex", gate, p, 10) |> damage(state.players[p.id], 10)
    end
  end

  defp upgrade(p, "might"), do: %{p | might: p.might + 1}
  defp upgrade(p, "vigor"), do: %{p | vigor: p.vigor + 1, maxHp: p.maxHp + 40, hp: p.hp + 40}

  defp upgrade(p, "haste") do
    if duration(p, :strike) > 2, do: %{p | haste: p.haste + 1}
  end

  defp upgrade(_, _), do: nil

  defp cast(state, p, :dash) do
    dest =
      if p.dx == 0 and p.dy == 0 do
        target = nearest(state.enemies, p, 2000) || @keep
        {dx, dy} = direction(p, target)
        stop = if target == @keep, do: 68, else: 30
        move(p, dx, dy, min(125, max(0, distance(p, target) - stop)))
      else
        move(p, p.dx, p.dy, 125)
      end

    state
    |> put_in([:players, p.id], dest)
    |> Map.update!(:explored, &Land.reveal(&1, dest))
    |> cooldown(p, :dash)
    |> effect("dash", p, dest, 0)
  end

  defp cast(state, %{role: "knight"} = p, :ultimate) do
    state =
      Enum.reduce(state.players, state, fn {id, hero}, s ->
        amount = min(75, hero.maxHp - hero.hp)

        if amount > 0 and hero.hp > 0 do
          s |> put_in([:players, id, :hp], hero.hp + amount) |> effect("heal", hero, hero, amount)
        else
          s
        end
      end)

    state |> cooldown(p, :ultimate) |> blast(p, p, 300, "burst", 110, 30)
  end

  defp cast(state, %{role: "ranger"} = p, :ultimate) do
    state |> cooldown(p, :ultimate) |> blast(p, p, 2000, "arrow", 85, 0)
  end

  defp cast(state, p, action) do
    {reach, _, kind, damage, radius, stun} = attack(p.role, action)

    case nearest(state.enemies, p, reach) do
      nil ->
        state

      target ->
        state = cooldown(state, p, action)
        center = if p.role == "mage", do: target, else: p

        cond do
          radius == 0 ->
            hit(state, p, target, kind, damage, stun)

          p.role == "ranger" ->
            state.enemies
            |> Enum.filter(&(distance(p, &1) <= reach))
            |> Enum.sort_by(&distance(p, &1))
            |> Enum.take(5)
            |> Enum.reduce(state, &hit(&2, p, &1, kind, damage, stun))

          true ->
            blast(state, p, center, radius, kind, damage, stun)
        end
    end
  end

  defp attack("knight", :strike), do: {165, 8, "slash", 36, 165, 0}
  defp attack("knight", :skill), do: {210, 80, "burst", 55, 210, 34}
  defp attack("ranger", :strike), do: {355, 6, "arrow", 26, 0, 0}
  defp attack("ranger", :skill), do: {460, 70, "arrow", 52, 460, 0}
  defp attack("mage", :strike), do: {290, 14, "fire", 42, 84, 0}
  defp attack("mage", :skill), do: {365, 85, "burst", 46, 155, 44}
  defp attack("mage", :ultimate), do: {2000, 230, "fire", 240, 260, 12}

  defp durations(hero, tick) do
    Map.new(@abilities, fn key ->
      ticks =
        if key == :strike and hero.strike > tick, do: hero.strike_span, else: duration(hero, key)

      {key, ticks / @hz}
    end)
  end

  defp duration(_, :dash), do: 45
  defp duration(_, :recall), do: 4 * @hz
  defp duration(%{role: "knight"}, :ultimate), do: 260
  defp duration(%{role: "ranger"}, :ultimate), do: 280
  defp duration(hero, :strike), do: elem(attack(hero.role, :strike), 1) - hero.haste
  defp duration(hero, action), do: elem(attack(hero.role, action), 1)

  defp cooldown(state, hero, skill) do
    ticks = duration(hero, skill)
    state = put_in(state.players[hero.id][skill], state.tick + ticks)
    if skill == :strike, do: put_in(state.players[hero.id].strike_span, ticks), else: state
  end

  defp blast(state, source, center, radius, kind, damage, stun) do
    state.enemies
    |> Enum.filter(&(distance(center, &1) <= radius))
    |> Enum.reduce(state, &hit(&2, source, &1, kind, damage, stun))
  end

  defp hit(state, source, target, kind, damage, stun) do
    damage = round(damage * (1 + 0.15 * Map.get(source, :might, 0)))
    state = effect(state, kind, source, target, min(target.hp, damage))

    if target.hp <= damage do
      %{
        state
        | enemies: Enum.reject(state.enemies, &(&1.id == target.id)),
          kills: state.kills + 1,
          wood: state.wood + if(state.land == 4, do: 2, else: 1)
      }
    else
      remaining = %{
        target
        | hp: target.hp - damage,
          stunned: max(target.stunned, state.tick + stun)
      }

      replace_enemy(state, remaining)
    end
  end

  defp effect(state, kind, from, to, amount) do
    id = state.sequence + 1

    fx = %{
      id: id,
      kind: kind,
      x: from.x,
      y: from.y,
      tx: to.x,
      ty: to.y,
      amount: amount,
      until: state.tick + 9
    }

    %{state | sequence: id, effects: [fx | state.effects]}
  end

  def tick(state) do
    tick = state.tick + 1
    state = %{state | tick: tick, effects: Enum.filter(state.effects, &(&1.until > tick))}

    if state.phase == "over" do
      state
    else
      players = Map.new(state.players, fn {id, p} -> {id, walk(p, tick)} end)
      explored = Land.explore(state.explored, players, state.players)
      %{state | players: players, explored: explored} |> collect() |> advance()
    end
  end

  defp collect(%{cache: nil} = state), do: state

  defp collect(%{cache: cache} = state) do
    if Enum.any?(state.players, fn {_, p} -> p.hp > 0 and distance(p, cache) <= 50 end) do
      effect(%{state | wood: state.wood + 4, cache: nil}, "build", cache, cache, 4)
    else
      state
    end
  end

  defp walk(%{hp: 0} = p, tick) when tick >= p.revive do
    home = Enum.fetch!(@homes, p.slot)
    %{p | hp: p.maxHp, x: home.x, y: home.y}
  end

  defp walk(%{hp: 0} = p, _), do: p
  defp walk(p, _), do: move(p, p.dx, p.dy, 10)

  defp move(p, dx, dy, speed) do
    candidate = %{
      p
      | x: min(2688, max(-1408, p.x + dx * speed)),
        y: min(1640, max(-920, p.y + dy * speed))
    }

    if distance(candidate, @keep) < 68 do
      {x, y} =
        if distance(candidate, @keep) < 1,
          do: direction(@keep, p),
          else: direction(@keep, candidate)

      %{candidate | x: 640 + 68 * x, y: 360 + 68 * y}
    else
      candidate
    end
  end

  defp advance(%{phase: "won"} = state), do: state
  defp advance(%{phase: "build", time: 0} = state), do: state
  defp advance(%{phase: "build", time: 1} = state), do: start(state)

  defp advance(%{phase: "build"} = state),
    do: %{state | time: state.time - 1, elapsed: state.elapsed + 1}

  defp advance(state) do
    state = spawn_due(%{state | elapsed: state.elapsed + 1})
    state = Enum.reduce(state.sites, state, &tower/2)
    state = Enum.reduce(state.enemies, state, &invade/2)

    cond do
      state.hp == 0 -> %{state | phase: "over"}
      state.enemies == [] and state.plan == [] -> dawn(state)
      true -> state
    end
  end

  defp dawn(state) do
    wave = state.wave + 1

    players =
      Map.new(state.players, fn {id, p} -> {id, %{p | hp: p.maxHp, points: p.points + 1}} end)

    %{
      state
      | wave: wave,
        phase: "build",
        time: state.day_seconds * @hz,
        elapsed: 0,
        wood: state.wood + 4 + Land.income(state),
        cache: cache(wave, state.seed),
        retaliation: nil,
        plan: Land.redirect(raid(wave, state.seed, state.land), state.gates),
        players: players
    }
  end

  defp cache(wave, seed) do
    gate = Enum.at(@entries, :erlang.phash2({seed, wave, :cache}, 4))
    %{x: round(0.8 * gate.x + 0.2 * @keep.x), y: if(gate.y < 360, do: 296, else: 424)}
  end

  defp raid(wave, seed, land) do
    offset =
      case wave do
        1 -> 0
        2 -> Integer.mod(seed, 4)
        _ -> :erlang.phash2({seed, wave, :raid}, 4)
      end

    fronts = min(4, 2 + div(wave, 3))
    count = min(48, 4 + 2 * wave)

    for i <- 0..(count - 1) do
      lane = rem(Enum.at([0, 3, 1, 2], rem(i, fronts)) + offset + wave - 1, 4)

      kind =
        cond do
          rem(wave, if(land == 5, do: 3, else: 5)) == 0 and i == 0 -> "boss"
          wave >= 2 and i == 2 -> "hexer"
          (wave >= 3 or land == 3) and rem(i, 5) == 0 -> "ogre"
          wave >= 2 and rem(i, 3) == 1 -> "wolf"
          land == 2 and rem(i, 2) == 0 -> "wolf"
          true -> "goblin"
        end

      rank = div(i, fronts)
      %{lane: lane, kind: kind, flank: rem(rank, 2) == 1, at: rank * 28}
    end
  end

  defp start(state), do: spawn_due(%{state | phase: "night", cache: nil, time: 0, elapsed: 0})

  defp spawn_due(state) do
    {now, later} = Enum.split_while(state.plan, &(&1.at <= state.elapsed))

    Enum.reduce(now, %{state | plan: later}, fn entry, s ->
      gate = Enum.at(@entries, entry.lane)
      stats = @monsters[entry.kind]
      id = s.sequence + 1

      hp =
        round(
          stats.hp *
            (1 + 0.13 * (s.wave - 1) + 0.18 * (s.land - 1) +
               0.38 * max(0, map_size(s.players) - 1))
        )

      enemy =
        Map.merge(gate, %{
          id: id,
          kind: entry.kind,
          lane: entry.lane,
          flank: entry.flank,
          hp: hp,
          maxHp: hp,
          stunned: 0,
          ready: 0
        })

      %{s | sequence: id, enemies: [enemy | s.enemies]}
    end)
  end

  defp tower(%{kind: "tower", ready: ready} = site, state) when ready <= state.tick do
    case nearest(state.enemies, site, 225) do
      nil ->
        state

      target ->
        sites = List.replace_at(state.sites, site.id, %{site | ready: state.tick + 15})
        hit(%{state | sites: sites}, site, target, "arrow", 21, 0)
    end
  end

  defp tower(_, state), do: state

  defp invade(enemy, state) when enemy.stunned > state.tick or state.hp == 0, do: state

  defp invade(%{kind: "hexer"} = enemy, state) do
    stats = @monsters["hexer"]
    site = Enum.at(state.sites, enemy.lane)
    target = if site.kind, do: site, else: @keep

    cond do
      distance(enemy, @keep) > 460 ->
        march(state, enemy, stats.speed)

      enemy.ready > state.tick ->
        replace_enemy(state, Map.merge(enemy, %{tx: target.x, ty: target.y}))

      true ->
        state
        |> replace_enemy(
          Map.merge(enemy, %{ready: state.tick + 2 * @hz, tx: target.x, ty: target.y})
        )
        |> effect("hex", enemy, target, stats.damage)
        |> damage(target, stats.damage)
    end
  end

  defp invade(enemy, state) do
    stats = @monsters[enemy.kind]
    site = Enum.at(state.sites, enemy.lane)
    hero = nearest(Enum.filter(Map.values(state.players), &(&1.hp > 0)), enemy, 46)

    target =
      cond do
        site.kind != nil and distance(site, enemy) <= 38 -> site
        hero -> hero
        distance(@keep, enemy) <= 68 -> @keep
        true -> nil
      end

    cond do
      target == nil ->
        march(state, enemy, stats.speed)

      enemy.ready > state.tick ->
        state

      true ->
        damage = stats.damage + div(state.wave, 2)

        state
        |> replace_enemy(%{enemy | ready: state.tick + @hz})
        |> effect("hit", enemy, target, damage)
        |> damage(target, damage)
    end
  end

  defp march(state, enemy, speed) do
    target = if enemy.flank, do: %{x: 640, y: if(enemy.lane < 2, do: 320, else: 400)}, else: @keep
    {dx, dy} = direction(enemy, target)
    step = speed * min(1.7, 1 + (state.wave - 1) * 0.035)
    next = %{enemy | x: enemy.x + dx * step, y: enemy.y + dy * step}

    blocked =
      Enum.any?(state.enemies, fn other ->
        other.kind != "hexer" and other.lane == enemy.lane and other.flank == enemy.flank and
          other.id < enemy.id and distance(next, other) < 34
      end)

    if blocked, do: state, else: replace_enemy(state, next)
  end

  defp replace_enemy(state, enemy) do
    %{
      state
      | enemies: Enum.map(state.enemies, fn e -> if e.id == enemy.id, do: enemy, else: e end)
    }
  end

  defp damage(state, @keep, amount), do: %{state | hp: max(0, state.hp - amount)}

  defp damage(state, %{role: _} = p, amount) do
    put_in(state.players[p.id], %{p | hp: max(0, p.hp - amount), revive: state.tick + 5 * @hz})
  end

  defp damage(state, site, amount) do
    site =
      if site.hp <= amount,
        do: %{site | kind: nil, hp: 0, maxHp: 0},
        else: %{site | hp: site.hp - amount}

    %{state | sites: List.replace_at(state.sites, site.id, site)}
  end

  defp nearest(targets, p, reach) do
    targets
    |> Enum.filter(&(distance(&1, p) <= reach))
    |> Enum.min_by(&distance(&1, p), fn -> nil end)
  end

  defp direction(a, b) do
    d = max(1, distance(a, b))
    {(b.x - a.x) / d, (b.y - a.y) / d}
  end

  defp distance(a, b), do: :math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
end
