defmodule LastKeep.Game.RoomTest do
  use ExUnit.Case, async: false

  alias LastKeep.Game.Highscores
  alias LastKeep.Game.Room
  alias LastKeep.Game.Rooms

  setup do
    Highscores.reset()
    # Rooms.count is the whole supervisor. A lobby reap left by an earlier
    # test fires during a later baseline and the count falls without a leak.
    # Stop only the rooms this test started, after its assertions.
    preexisting = room_pids()

    on_exit(fn ->
      for pid <- room_pids(),
          not MapSet.member?(preexisting, pid) and Process.alive?(pid) do
        DynamicSupervisor.terminate_child(LastKeep.Game.Supervisor, pid)
      end
    end)

    :ok
  end

  defp room_pids do
    LastKeep.Game.Registry
    |> Registry.select([{{:_, :"$1", :_}, [], [:"$1"]}])
    |> MapSet.new()
  end

  test "create, join, leave, and reconnect keep one hero" do
    {:ok, code} = Rooms.create(auto_tick: false, seed: 2, build_ticks: 30)
    assert Rooms.exists?(code)

    {:ok, token, public_id, snap} =
      Rooms.enlist(code, %{name: "Brynn", hero: :engineer, token: "token-token-token"})

    assert snap.phase == "build"
    assert public_id == "p1"
    assert length(snap.players) == 1

    Room.disconnect(code, token)
    gone = Room.snapshot(code)
    assert hd(gone.players).connected == false

    {:ok, ^token, ^public_id, back} =
      Rooms.enlist(code, %{name: "Brynn", hero: :mage, token: token})

    assert hd(back.players).hero == "engineer"
    assert hd(back.players).connected == false
    assert length(back.players) == 1
  end

  test "rooms keep their world layout in their own process and free it when they stop" do
    before = :persistent_term.info().count
    seeds = Enum.to_list(301..308)

    rooms =
      for seed <- seeds do
        {:ok, code} = Rooms.create(auto_tick: false, seed: seed)
        [{pid, _}] = Registry.lookup(LastKeep.Game.Registry, code)
        {seed, code, pid}
      end

    assert :persistent_term.info().count == before

    for {seed, code, pid} <- rooms do
      {:dictionary, dict} = Process.info(pid, :dictionary)
      layout = :proplists.get_value({LastKeep.Game.World, seed}, dict)
      assert %{seed: ^seed, pois: pois} = layout
      assert length(pois) == 25
      refute Map.has_key?(layout, :chunks)
      assert Room.snapshot(code).seed == seed
    end

    # The same seed in a fresh process lays the same world.
    {seed, _code, pid} = hd(rooms)
    {:dictionary, dict} = Process.info(pid, :dictionary)
    stored = :proplists.get_value({LastKeep.Game.World, seed}, dict)
    assert stored == Task.await(Task.async(fn -> LastKeep.Game.World.generate(seed) end), 30_000)

    for {_seed, _code, pid} <- rooms do
      ref = Process.monitor(pid)
      :ok = DynamicSupervisor.terminate_child(LastKeep.Game.Supervisor, pid)
      assert_receive {:DOWN, ^ref, :process, ^pid, _}, 5_000
      assert Process.info(pid, :dictionary) == nil
    end

    assert :persistent_term.info().count == before
  end

  test "two rooms do not share a wave" do
    {:ok, left} = Rooms.create(auto_tick: false, seed: 1, build_ticks: 1, hold: false)
    {:ok, right} = Rooms.create(auto_tick: false, seed: 9, build_ticks: 50)

    Room.step(left)
    assert Room.snapshot(left).phase == "wave"
    assert Room.snapshot(right).phase == "build"
  end

  test "a scoreless fall is not listed, and a real score is recorded once" do
    {:ok, blank} = Rooms.create(auto_tick: false, seed: 1, keep_hp: 5)
    {:ok, _token, _id, _snap} = Rooms.enlist(blank, %{name: "Io", hero: :warrior})

    :ok =
      GenServer.call(
        Room.via(blank),
        {:spawn_monster, %{kind: :boss, x: 80, y: 0, hp: 400, damage: 50}}
      )

    Enum.each(1..8, fn _ -> Room.step(blank) end)
    assert Room.snapshot(blank).phase == "over"
    assert Highscores.list() == []

    {:ok, code} = Rooms.create(auto_tick: false, seed: 2, keep_hp: 30)

    {:ok, token, public_id, snap} =
      Rooms.enlist(code, %{name: "Io", hero: :warrior, connected: true})

    me = Enum.find(snap.players, &(&1.id == public_id))

    :ok =
      GenServer.call(
        Room.via(code),
        {:spawn_monster, %{kind: :goblin, x: me.x + 36, y: me.y, hp: 10, damage: 0}}
      )

    Room.input(code, token, %{"attack" => true, "ax" => me.x + 36, "ay" => me.y})
    Room.input(code, token, %{"attack" => false, "ax" => me.x + 36, "ay" => me.y})
    snap = Room.step(code)
    assert snap.kills >= 1

    :ok =
      GenServer.call(
        Room.via(code),
        {:spawn_monster, %{kind: :boss, x: 80, y: 0, hp: 400, damage: 80}}
      )

    Enum.each(1..8, fn _ -> Room.step(code) end)
    assert Room.snapshot(code).phase == "over"
    assert length(Highscores.list()) == 1

    Enum.each(1..3, fn _ -> Room.step(code) end)
    assert length(Highscores.list()) == 1
  end

  test "a seat that has not connected keeps the lobby wait" do
    {:ok, code} = Rooms.create(idle_ms: 200, lobby_ms: 4_000, seed: 9)

    {:ok, token, _id, _snap} =
      Rooms.enlist(code, %{name: "Ada", hero: :scout, token: "token-token-token"})

    Process.sleep(500)
    assert Rooms.exists?(code)
    assert length(Room.snapshot(code).players) == 1

    assert Room.forget(code, token) == :ok
    assert Room.snapshot(code).players == []

    {:ok, ^token, "p1", back} =
      Rooms.enlist(code, %{name: "Ada", hero: :scout, token: token})

    assert length(back.players) == 1
    assert hd(back.players).hero == "scout"
  end

  test "a replacement seat gets the lobby window, then disconnect uses the short idle window" do
    {:ok, code} = Rooms.create(idle_ms: 150, lobby_ms: 3_000, seed: 9)
    {:ok, token, _, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout, connected: true})
    :ok = Room.forget(code, token)
    {:ok, ^token, id, seat} = Rooms.enlist(code, %{name: "Ada", hero: :scout, token: token})
    room = Process.monitor(GenServer.whereis(Room.via(code)))

    refute_receive {:DOWN, ^room, :process, _, _}, 400
    assert Room.snapshot(code).tick == seat.tick
    assert {:ok, ^id, generation, _} = Room.connect(code, token)
    Room.disconnect(code, token, generation)
    assert_receive {:DOWN, ^room, :process, _, :normal}, 1_500
  end

  test "each pending guest keeps a frozen room until that guest connects or the reservation expires" do
    {:ok, code} = Rooms.create(idle_ms: 150, lobby_ms: 1_200, seed: 5)
    {:ok, host, _, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout, connected: true})
    {:ok, guest, _, _} = Rooms.enlist(code, %{name: "Lux", hero: :mage})
    {:ok, _, _, _} = Rooms.enlist(code, %{name: "Pip", hero: :farmer})
    {:ok, _, generation, _} = Room.connect(code, guest)
    Room.disconnect(code, host)
    Room.disconnect(code, guest, generation)
    room = Process.monitor(GenServer.whereis(Room.via(code)))
    frozen = stable_tick(code)

    refute_receive {:DOWN, ^room, :process, _, _}, 400
    assert Room.snapshot(code).tick == frozen
    assert_receive {:DOWN, ^room, :process, _, :normal}, 2_000
  end

  test "playing past a guest's deadline does not buy another lobby window on departure" do
    {:ok, code} = Rooms.create(idle_ms: 150, lobby_ms: 1_200, seed: 5)
    {:ok, host, _, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout, connected: true})
    {:ok, _, _, _} = Rooms.enlist(code, %{name: "Lux", hero: :mage})
    room = Process.monitor(GenServer.whereis(Room.via(code)))

    refute_receive {:DOWN, ^room, :process, _, _}, 1_300
    Room.disconnect(code, host)
    assert_receive {:DOWN, ^room, :process, _, :normal}, 900
  end

  test "forgetting the last pending guest releases a parked room" do
    {:ok, code} = Rooms.create(idle_ms: 150, lobby_ms: 3_000, seed: 5)
    {:ok, host, _, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout, connected: true})
    {:ok, guest, _, _} = Rooms.enlist(code, %{name: "Lux", hero: :mage})
    room = Process.monitor(GenServer.whereis(Room.via(code)))
    Room.disconnect(code, host)

    refute_receive {:DOWN, ^room, :process, _, _}, 400
    :ok = Room.forget(code, guest)
    assert_receive {:DOWN, ^room, :process, _, :normal}, 900
  end

  test "a stale cleanup message cannot end a newer reservation or a live game" do
    {:ok, code} = Rooms.create(seed: 9)
    {:ok, guest, _, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout})
    pid = GenServer.whereis(Room.via(code))
    {first, _} = :sys.get_state(pid).timer
    {:ok, _, _, _} = Rooms.enlist(code, %{name: "Lux", hero: :mage})
    send(pid, {:reap, first})
    {second, _} = :sys.get_state(pid).timer
    assert {:ok, _, _, _} = Room.connect(code, guest)
    send(pid, {:reap, second})
    assert Enum.any?(Room.snapshot(code).players, & &1.connected)
  end

  test "a stale tick does not start a second clock" do
    {:ok, code} = Rooms.create(seed: 5)

    {:ok, _token, _id, _snap} =
      Rooms.enlist(code, %{
        name: "Ada",
        hero: :warrior,
        token: "token-token-token",
        connected: true
      })

    pid = GenServer.whereis(Room.via(code))
    {ref, _timer} = :sys.get_state(pid).timer
    send(pid, {:tick, ref})
    send(pid, {:tick, make_ref()})
    Process.sleep(80)
    first = Room.snapshot(code).tick
    Process.sleep(500)
    delta = Room.snapshot(code).tick - first
    assert delta <= 14
  end

  test "five abandoned rooms stop and the count returns to baseline" do
    baseline = Rooms.count()

    seats =
      for n <- 1..5 do
        {:ok, code} = Rooms.create(idle_ms: 500, lobby_ms: 500, seed: n)

        {:ok, token, _id, _snap} =
          Rooms.enlist(code, %{
            name: "P#{n}",
            hero: :warrior,
            token: "token-token-token",
            connected: true
          })

        {code, token}
      end

    # The idle clock is 500ms. Starting it inside the loop let the first
    # room die while a heavy world was still being built.
    for {code, token} <- seats, do: Room.disconnect(code, token)
    codes = Enum.map(seats, &elem(&1, 0))

    assert Rooms.count() == baseline + 5
    deadline = System.monotonic_time(:millisecond) + 2_000
    until(fn -> Enum.all?(codes, &(not Rooms.exists?(&1))) end, deadline)
    assert Rooms.count() == baseline
  end

  test "an empty room stops ticking and the room count returns to baseline" do
    baseline = Rooms.count()
    {:ok, code} = Rooms.create(idle_ms: 800, lobby_ms: 800, seed: 4)

    {:ok, token, _id, snap} =
      Rooms.enlist(code, %{
        name: "Ada",
        hero: :warrior,
        token: "token-token-token",
        connected: true
      })

    assert Rooms.exists?(code)
    assert Rooms.count() == baseline + 1
    Room.disconnect(code, token)

    frozen = stable_tick(code)
    assert frozen <= snap.tick + 3
    {:ok, _id, _generation, _snap} = Room.connect(code, token)
    Process.sleep(250)
    assert Rooms.exists?(code)
    assert Room.snapshot(code).tick > frozen

    Room.disconnect(code, token)
    deadline = System.monotonic_time(:millisecond) + 2_000
    until(fn -> not Rooms.exists?(code) end, deadline)

    refute Rooms.exists?(code)
    assert Rooms.count() == baseline
  end

  test "a short lobby does not stay alive for the next test" do
    {:ok, code} = Rooms.create(idle_ms: 50, lobby_ms: 80, seed: 3)
    assert Rooms.exists?(code)
  end

  test "the room count stays still while this test waits" do
    baseline = Rooms.count()
    Process.sleep(200)
    assert Rooms.count() == baseline
  end

  defp stable_tick(code, left \\ 6) do
    first = Room.snapshot(code).tick
    Process.sleep(100)
    second = Room.snapshot(code).tick

    cond do
      second == first -> first
      left == 0 -> flunk("empty room kept ticking, last tick #{second}")
      true -> stable_tick(code, left - 1)
    end
  end

  defp until(fun, deadline) do
    cond do
      fun.() ->
        :ok

      System.monotonic_time(:millisecond) > deadline ->
        flunk("room did not stop within 2 seconds")

      true ->
        Process.sleep(40)
        until(fun, deadline)
    end
  end
end
