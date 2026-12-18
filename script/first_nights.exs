alias LastKeep.Game.{Rules, Sim, Snapshot, World}

defmodule FirstNights do
  defp before_night(seed, party, wave) do
    room = Sim.new("NIGHTS", seed: seed, hold: false, build_ticks: 1)

    room =
      Enum.reduce(party, room, fn hero, room ->
        id = Atom.to_string(hero)
        {:ok, room} = Sim.join(room, %{id: id, name: id, hero: hero})
        room
      end)

    build = Sim.tick(%{room | phase: {:wave, 1}, wave: wave - 1})
    %{build | phase: {:build, 1}}
  end

  def idle(seed, party) do
    build = before_night(seed, party, 2)
    hints = Snapshot.render(build).hints
    night = Sim.tick(build)
    count = length(Sim.monsters(night))
    true = count == Enum.sum(Enum.map(hints, & &1.count))

    {result, entries} =
      Enum.reduce_while(1..9_000, {night, %{}}, fn _, {state, entries} ->
        state = Sim.tick(state)
        entries = if state.wave == 2, do: record(state, entries, hints), else: entries

        if state.phase == :over or state.wave == 4 do
          {:halt, {state, entries}}
        else
          {:cont, {state, entries}}
        end
      end)

    if result.phase != :over and result.wave != 4, do: raise("seed #{seed} timed out")

    times = Enum.sort(for {_, {tick, _}} <- entries, do: tick)
    gaps = for [a, b] <- Enum.chunk_every(times, 2, 1, :discard), do: b - a

    %{
      first: (hd(times) - night.tick) * Rules.tick_ms() / 1000,
      longest_gap: Enum.max(gaps) * Rules.tick_ms() / 1000,
      cleared: result.wave == 4,
      total: count,
      entered: map_size(entries),
      opposite: Enum.count(entries, fn {_, {_, deviation}} -> deviation > :math.pi() / 2 end)
    }
  end

  def wall(seed) do
    build = before_night(seed, [:warrior, :mage], 3)
    troll = Enum.find(Snapshot.render(build).hints, &(&1.kind == "troll"))
    distance = 6 * 36

    warned =
      Sim.spawn_building(build, %{
        kind: :wall,
        x: distance * :math.cos(troll.angle),
        y: distance * :math.sin(troll.angle)
      })

    opposite =
      Sim.spawn_building(build, %{
        kind: :wall,
        x: -distance * :math.cos(troll.angle),
        y: -distance * :math.sin(troll.angle)
      })

    empty = %{build | next_id: warned.next_id}
    {dawn_hp(warned), dawn_hp(opposite), dawn_hp(empty)}
  end

  defp dawn_hp(build) do
    night = Sim.tick(build)

    result =
      Enum.reduce_while(1..6000, night, fn _, state ->
        state = Sim.tick(state)

        if state.phase == :over or match?({:build, _}, state.phase),
          do: {:halt, state},
          else: {:cont, state}
      end)

    if match?({:wave, _}, result.phase),
      do: raise("night three timed out on seed #{build.world.seed}")

    result.keep.hp
  end

  defp record(state, entries, hints) do
    for m <- Sim.monsters(state),
        m.x * m.x + m.y * m.y <= World.keep_disc() ** 2,
        not Map.has_key?(entries, m.id),
        reduce: entries do
      entries ->
        hint = Enum.find(hints, &(&1.kind == Atom.to_string(m.kind)))
        deviation = :math.acos(:math.cos(:math.atan2(m.y, m.x) - hint.angle))
        Map.put(entries, m.id, {state.tick, deviation})
    end
  end

  def seconds(runs, key) do
    times = Enum.sort(Enum.map(runs, &Map.fetch!(&1, key)))
    mid = div(length(times), 2)
    median = (Enum.at(times, mid - 1) + Enum.at(times, mid)) / 2
    %{median: median, worst: List.last(times)}
  end

  def sample(trial) do
    1..20
    |> Task.async_stream(trial, max_concurrency: 4, timeout: 60_000)
    |> Enum.map(fn {:ok, run} -> run end)
  end
end

for party <- [Rules.heroes(), [:warrior, :mage]] do
  runs = FirstNights.sample(&FirstNights.idle(&1, party))

  IO.inspect(%{
    party: party,
    seeds: length(runs),
    idle_cleared_both: Enum.count(runs, & &1.cleared),
    first_entry_seconds: FirstNights.seconds(runs, :first),
    largest_entry_gap_seconds: FirstNights.seconds(runs, :longest_gap),
    wave_two_enemies: Enum.sum(Enum.map(runs, & &1.total)),
    yard_entries: Enum.sum(Enum.map(runs, & &1.entered)),
    opposite_half: Enum.sum(Enum.map(runs, & &1.opposite))
  })
end

walls = FirstNights.sample(&FirstNights.wall/1)

for {control, index} <- [opposite: 1, empty: 2] do
  outcomes =
    Enum.frequencies_by(walls, fn row ->
      case elem(row, 0) - elem(row, index) do
        0 -> :same
        delta when delta > 0 -> :more
        _ -> :less
      end
    end)

  IO.inspect(%{night_three_keep_hp_on_warned_side: outcomes, compared_with: control})
end
