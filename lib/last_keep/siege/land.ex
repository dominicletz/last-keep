defmodule LastKeep.Siege.Land do
  @moduledoc false

  @lands [
    {"Greenlands", 60},
    {"Frostlands", 55},
    {"Ashlands", 50},
    {"Drowned Kingdom", 45},
    {"Dark Citadel", 45}
  ]
  @roads [{-1, -1}, {1, -1}, {-1, 1}, {1, 1}]
  @places [{"mine", 800, 410}, {"village", 1060, 185}, {"ruin", 560, 865}, {"shrine", 1630, 400}]
  @yard MapSet.new(for row <- 6..13, col <- 11..20, do: row * 32 + col)
  @vision for row <- -3..3, col <- -3..3, row * row + col * col <= 12, do: {row, col}

  def new(seed, index) do
    {name, day_seconds} = Enum.fetch!(@lands, index - 1)
    hp = 120 + 20 * (index - 1)

    gates =
      for {{sx, sy}, id} <- Enum.with_index(@roads) do
        %{
          id: id,
          x: 640 + sx * (1300 + jitter(seed, id, :x, 150)),
          y: 360 + sy * (690 + jitter(seed, id, :y, 150)),
          hp: hp,
          maxHp: hp
        }
      end

    places =
      for {{sx, sy}, road} <- Enum.with_index(@roads),
          {{kind, x, y}, slot} <- Enum.with_index(@places) do
        id = 4 * road + slot

        %{
          id: id,
          kind: kind,
          claimed: false,
          x: 640 + sx * (x + jitter(seed, id, :place_x, 50)),
          y: 360 + sy * (y + jitter(seed, id, :place_y, 50))
        }
      end

    %{
      land: index,
      landName: name,
      day_seconds: day_seconds,
      gates: gates,
      landmarks: places,
      stone: 0,
      explored: @yard
    }
  end

  defp jitter(seed, id, axis, range), do: :erlang.phash2({seed, id, axis}, 2 * range + 1) - range

  defp cell(p), do: {min(19, floor((p.y + 920) / 128)), min(31, floor((p.x + 1408) / 128))}

  def reveal(explored, p) do
    {row, col} = cell(p)

    for {dr, dc} <- @vision,
        r = row + dr,
        c = col + dc,
        r in 0..19,
        c in 0..31,
        reduce: explored do
      seen -> MapSet.put(seen, r * 32 + c)
    end
  end

  def explore(explored, heroes, previous) do
    Enum.reduce(heroes, explored, fn {id, p}, seen ->
      if p.hp > 0 and cell(p) != cell(previous[id]), do: reveal(seen, p), else: seen
    end)
  end

  def view(state) do
    visible = fn p ->
      {r, c} = cell(p)
      MapSet.member?(state.explored, r * 32 + c)
    end

    %{
      land: state.land,
      landName: state.landName,
      lastSeal: List.first(last_seals(state)),
      terrainSeed: state.seed,
      gates:
        for(gate <- state.gates, visible.(gate), do: Map.put(gate, :seals, seals(state, gate))),
      landmarks: Enum.filter(state.landmarks, visible),
      liberated: Enum.count(state.gates, &(&1.hp == 0)),
      explored: MapSet.to_list(state.explored),
      outpostIncome: income(state),
      stone: state.stone
    }
  end

  def claim(state, hero) do
    place =
      Enum.find(state.landmarks, fn p ->
        not p.claimed and (p.x - hero.x) ** 2 + (p.y - hero.y) ** 2 <= 100 * 100
      end)

    cond do
      place == nil ->
        state

      place.kind == "village" and state.stone < 2 ->
        state

      true ->
        sites = List.replace_at(state.landmarks, place.id, %{place | claimed: true})
        reward(%{state | landmarks: sites}, place)
    end
  end

  defp reward(state, %{kind: "mine"}), do: %{state | stone: state.stone + 2}

  defp reward(state, %{kind: "village", id: id}) do
    gate = Enum.at(state.gates, div(id, 4))
    %{state | stone: state.stone - 2, explored: reveal(state.explored, gate)}
  end

  defp reward(state, %{kind: "ruin"}) do
    players = Map.new(state.players, fn {id, p} -> {id, %{p | points: p.points + 1}} end)
    %{state | players: players}
  end

  defp reward(state, %{kind: "shrine"}) do
    players = Map.new(state.players, fn {id, p} -> {id, %{p | hp: p.maxHp}} end)
    %{state | players: players, hp: min(state.maxHp, state.hp + 80)}
  end

  def seals(_, %{hp: 0}), do: []
  def seals(%{wave: 1}, _), do: ["dawn"]

  def seals(state, _) do
    if Enum.count(state.gates, &(&1.hp > 0)) == 1, do: last_seals(state), else: []
  end

  defp last_seals(state) do
    for {seal, missing} <- [{"outpost", income(state) == 0}, {"night", state.wave < 3}],
        missing,
        do: seal
  end

  def income(state), do: Enum.count(state.landmarks, &(&1.kind == "village" and &1.claimed)) * 2

  def redirect(plan, gates) do
    alive = for gate <- gates, gate.hp > 0, do: gate.id

    if alive == [] do
      []
    else
      Enum.map(plan, fn entry ->
        if entry.lane in alive,
          do: entry,
          else: %{entry | lane: Enum.at(alive, rem(entry.lane, length(alive)))}
      end)
    end
  end

  def break_gate(state, hz) do
    case Enum.find(state.gates, &(&1.hp > 0)) do
      nil ->
        players =
          Map.new(state.players, fn {id, p} ->
            {id, %{p | hp: p.maxHp, revive: 0, recall: 0}}
          end)

        %{
          state
          | phase: "won",
            players: players,
            hp: state.maxHp,
            time: 0,
            plan: [],
            enemies: [],
            cache: nil,
            retaliation: nil
        }

      gate ->
        {at, time} =
          case state.phase do
            "build" -> {0, state.time + 12 * hz}
            "night" -> {state.elapsed + hz, 0}
          end

        wolf = %{lane: gate.id, kind: "wolf", flank: false, at: at}
        plan = [wolf | redirect(state.plan, state.gates)] |> Enum.sort_by(& &1.at)
        %{state | plan: plan, time: time, retaliation: wolf.lane}
    end
  end
end
