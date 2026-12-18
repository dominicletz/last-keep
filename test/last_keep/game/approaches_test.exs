defmodule LastKeep.Game.ApproachesTest do
  use ExUnit.Case, async: true

  alias LastKeep.Game.{Sim, Snapshot, World}

  test "the scout predicts where each pack enters the yard on nights two and three" do
    for wave <- [2, 3], seed <- [1, 4, 5, 15] do
      build = before_night(seed, wave)
      hints = Snapshot.render(build).hints
      assert hints != []
      undefended = Sim.forget(build, "pip")
      night = Sim.tick(%{undefended | phase: {:build, 1}})
      assert night.wave == wave
      assert night_counts(night) == Map.new(hints, &{&1.kind, &1.count})
      assert_pack_origins(night, Sim.monsters(night))

      crossings = crossings(night)
      assert map_size(crossings) == length(Sim.monsters(night))

      for {_, monster} <- crossings do
        hint = Enum.find(hints, &(&1.kind == Atom.to_string(monster.kind)))
        angle = :math.atan2(monster.y, monster.x)

        assert :math.cos(angle - hint.angle) > :math.cos(:math.pi() / 4),
               "seed #{seed}, night #{wave}, #{monster.kind} crossed at #{angle}, warned at #{hint.angle}"
      end
    end
  end

  test "the wolf and goblins share one warning even when the portal straddles a fork" do
    for seed <- [7, 10, 17] do
      build = before_night(seed, 2)
      hints = Map.new(Snapshot.render(build).hints, &{&1.kind, &1.angle})
      assert hints["wolf"] == hints["goblin"]
    end
  end

  test "the lone wolf reaches the yard ahead of the goblins at a blocked portal" do
    build = before_night(7, 2)
    night = Sim.tick(%{build | phase: {:build, 1}})

    first =
      Enum.reduce_while(1..4000, night, fn _, state ->
        state = Sim.tick(state)

        case Enum.find(Sim.monsters(state), &(&1.x ** 2 + &1.y ** 2 <= World.keep_disc() ** 2)) do
          nil -> {:cont, state}
          monster -> {:halt, monster.kind}
        end
      end)

    assert first == :wolf
  end

  test "destroying a marked portal before dusk moves the attack and its warning together" do
    build = before_night(5, 2)
    {:ok, build} = Sim.join(build, %{id: "ada", name: "Ada", hero: :warrior})
    original = Snapshot.render(build).hints
    portal = Enum.min_by(build.world.portals, &(&1.x ** 2 + &1.y ** 2))
    id = build.players["ada"].hero_id
    build = update_in(build.entities[id], &%{&1 | x: portal.x * 1.0, y: portal.y * 1.0})
    build = Sim.input(build, "ada", %{"attack" => true, "ax" => portal.x, "ay" => portal.y})
    build = Enum.reduce(1..24, build, fn _, state -> Sim.tick(state) end)
    refute Enum.any?(build.world.portals, &(&1.id == portal.id))
    revised = Snapshot.render(build).hints
    refute Enum.map(original, & &1.angle) == Enum.map(revised, & &1.angle)
    assert Enum.map(original, &{&1.kind, &1.count}) == Enum.map(revised, &{&1.kind, &1.count})
    retaliation = MapSet.new(Sim.monsters(build), & &1.id)
    night = Sim.tick(%{build | phase: {:build, 1}})
    spawned = Enum.reject(Sim.monsters(night), &MapSet.member?(retaliation, &1.id))
    assert length(spawned) == 8

    assert_pack_origins(night, spawned)
  end

  defp assert_pack_origins(state, monsters) do
    nearest =
      state.world.portals
      |> Enum.sort_by(&{&1.x ** 2 + &1.y ** 2, &1.id})
      |> Enum.take(2)

    origins =
      for {_kind, pack} <- Enum.group_by(monsters, & &1.kind) do
        origin =
          Enum.find(nearest, fn portal ->
            Enum.all?(pack, fn m ->
              (m.x - portal.x) ** 2 + (m.y - portal.y) ** 2 <= 80 ** 2
            end)
          end)

        assert origin, "a pack split or arrived from a distant portal"
        origin.id
      end

    assert length(Enum.uniq(origins)) == 2
  end

  defp before_night(seed, wave) do
    room = Sim.new("ROUTES", seed: seed, hold: false, keep_hp: 100_000)
    {:ok, room} = Sim.join(room, %{id: "pip", name: "Pip", hero: :scout})
    Sim.tick(%{room | phase: {:wave, 1}, wave: wave - 1})
  end

  defp night_counts(state), do: Enum.frequencies_by(Sim.monsters(state), &Atom.to_string(&1.kind))

  defp crossings(night) do
    count = length(Sim.monsters(night))

    {_, entries} =
      Enum.reduce_while(1..4_000, {night, %{}}, fn _, {state, entries} ->
        state = Sim.tick(state)

        entries =
          for m <- Sim.monsters(state),
              m.x ** 2 + m.y ** 2 <= World.keep_disc() ** 2,
              reduce: entries do
            acc -> Map.put_new(acc, m.id, m)
          end

        if map_size(entries) == count or not match?({:wave, _}, state.phase),
          do: {:halt, {state, entries}},
          else: {:cont, {state, entries}}
      end)

    entries
  end
end
