defmodule LastKeepWeb.SiegeChannelTest do
  use LastKeepWeb.ChannelCase, async: false

  alias LastKeep.Siege.Room

  @ada %{"token" => "56b5fdc1-3bd6-49ad-9a52-9822743c880a", "name" => "Ada", "role" => "knight"}
  @lux %{"token" => "02e0b31e-3771-4130-ba65-ae478c785638", "name" => "Lux", "role" => "mage"}

  test "a shared settlement accepts commands from both players without exposing credentials" do
    {:ok, first, knight} = enter("SECOND", @ada)
    {:ok, second, mage} = enter("SECOND", @lux)
    assert first.id != second.id
    assert [%{name: "Ada"}] = first.state.players
    assert Enum.sort(Enum.map(second.state.players, & &1.name)) == ["Ada", "Lux"]
    refute Jason.encode!(first) =~ @ada["token"]
    refute Jason.encode!(second) =~ @lux["token"]

    wall = push(knight, "command", %{"action" => "build", "kind" => "wall", "site" => 0})
    assert_reply wall, :ok
    start = push(mage, "command", %{"action" => "start"})
    assert_reply start, :ok

    assert_push "state",
                %{phase: "night", wood: 8, sites: [%{kind: "wall"} | _], enemies: [_ | _]} =
                  state,
                1000

    assert state.tick > first.state.tick
    refute Jason.encode!(state) =~ @ada["token"]
    refute Jason.encode!(state) =~ @lux["token"]
  end

  test "a reconnect keeps its hero and resets held movement while a different token gets a new hero" do
    {:ok, %{id: id, state: %{players: [hero]}}, first} = enter("RETURN", @ada)
    move = push(first, "command", %{"action" => "move", "x" => 1, "y" => 0})
    assert_reply move, :ok
    assert_push "state", %{players: [%{x: x}]} when x > hero.x, 1000
    disconnect(first)

    {:ok, %{id: ^id, state: %{players: [same], tick: tick}}, _} = enter("RETURN", @ada)
    assert same.x >= x
    assert_push "state", %{tick: t, players: [stopped]} when t > tick, 1000
    assert stopped.x == same.x
    {:ok, %{id: other, state: state}, _} = enter("RETURN", %{@ada | "token" => @lux["token"]})
    assert other != id
    assert length(state.players) == 2
  end

  test "a live session can be reclaimed and only the new channel can control it" do
    {:ok, %{id: id}, first} = enter("RESUME", @ada)
    previous = Process.monitor(first.channel_pid)
    {:ok, %{id: ^id, state: %{players: [_]}}, second} = enter("RESUME", @ada)
    assert_receive {:DOWN, ^previous, :process, _, :normal}, 1000
    start = push(second, "command", %{"action" => "start"})
    assert_reply start, :ok
    assert_push "state", %{phase: "night"}, 1000
  end

  test "a replaced connection's grace timer cannot evict its returning player" do
    start_supervised!({Room, {"STAYED", 250}})
    {:ok, %{id: id}, first} = enter("STAYED", @ada)
    {:ok, _, other} = enter("STAYED", @lux)
    disconnect(first)
    {:ok, %{id: ^id, state: %{tick: tick}}, _} = enter("STAYED", @ada)
    disconnect(other)
    assert_push "state", %{players: [%{id: ^id}], tick: t} when t > tick, 1000
  end

  test "a full room reserves each seat for its owner and other rooms stay separate" do
    {:ok, first, _} = enter("FILLED", @ada)

    for i <- 2..15 do
      token = "e410846c-e983-4857-bffd-#{String.pad_leading(to_string(i), 12, "0")}"
      assert {:ok, _, _} = enter("FILLED", %{@lux | "token" => token})
    end

    assert {:error, %{reason: "Room full"}} = enter("FILLED", @lux)
    assert {:ok, returned, _} = enter("FILLED", @ada)
    assert returned.id == first.id
    assert length(returned.state.players) == 15
    assert {:ok, %{state: %{players: [%{name: "Lux"}]}}, _} = enter("NEARBY", @lux)
  end

  test "a lost channel releases its seat after grace and the last departure closes the room" do
    room = start_supervised!({Room, {"CLOSED", 250}})
    ref = Process.monitor(room)
    {:ok, _, first} = enter("CLOSED", @ada)
    {:ok, _, second} = enter("CLOSED", @lux)
    disconnect(first)
    assert_push "state", %{players: [%{name: "Lux"}]}, 1000
    disconnect(second)
    assert_receive {:DOWN, ^ref, :process, ^room, :normal}, 1000
  end

  test "only haste, might and vigor are valid upgrade commands" do
    {:ok, _, socket} = enter("SKILLS", @ada)

    for kind <- ["haste", "might", "vigor"] do
      ref = push(socket, "command", %{"action" => "upgrade", "kind" => kind})
      assert_reply ref, :ok
    end

    unknown = push(socket, "command", %{"action" => "upgrade", "kind" => "gold"})
    assert_reply unknown, :error
    missing = push(socket, "command", %{"action" => "upgrade"})
    assert_reply missing, :error
  end

  test "invalid joins and commands leave the match intact" do
    for {code, player} <- [
          {"A1", @ada},
          {"DENIED", %{@ada | "token" => "short"}},
          {"DENIED", %{@ada | "name" => "  "}},
          {"DENIED", %{@ada | "role" => "alien"}}
        ] do
      assert {:error, %{reason: _}} = enter(code, player)
    end

    {:ok, _, socket} = enter("DENIED", @ada)

    for bad <- [
          %{"action" => "move", "x" => 2, "y" => 0},
          %{"action" => "build", "kind" => "tower", "site" => []},
          %{"action" => "skip"}
        ] do
      ref = push(socket, "command", bad)
      assert_reply ref, :error
    end

    assert_push "state", %{wood: 12, phase: "build"}, 1000
  end

  test "a liberated land unlocks the next expedition but never replaces an existing room" do
    {:ok, _, first} = enter("VALLEY", @ada)
    refute_push "checkpoint", _
    :sys.replace_state(first.assigns.room, fn room -> put_in(room.game.phase, "won") end)
    assert_push "checkpoint", %{land: 2, ticket: ticket}, 1000
    refute_push "checkpoint", _
    returning = Map.put(@ada, "checkpoint", ticket)
    assert {:ok, %{state: %{land: 2}}, _} = enter("FROSTY", returning)

    assert {:ok, %{state: %{land: 1}}, _} =
             enter("TAMPER", Map.put(@ada, "checkpoint", ticket <> "x"))

    assert {:ok, %{state: %{land: 1}}, _} = enter("ORIGIN", @lux)
    assert {:ok, %{state: %{land: 1}}, _} = enter("ORIGIN", returning)
  end

  defp enter(code, player) do
    socket = socket(LastKeepWeb.UserSocket, nil, %{})

    with {:ok, _, channel} = result <- subscribe_and_join(socket, "siege:" <> code, player) do
      room = channel.assigns.room
      on_exit(room, fn -> DynamicSupervisor.terminate_child(LastKeep.Siege.Supervisor, room) end)
      result
    end
  end

  defp disconnect(socket) do
    Process.unlink(socket.channel_pid)
    ref = Process.monitor(socket.channel_pid)
    leave(socket)
    assert_receive {:DOWN, ^ref, :process, _, _}, 1000
  end
end
