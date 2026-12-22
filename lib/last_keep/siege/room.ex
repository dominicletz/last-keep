defmodule LastKeep.Siege.Room do
  @moduledoc false
  use GenServer, restart: :temporary

  alias LastKeep.Siege

  @tick_ms 50
  @grace_ms 15_000
  @capacity Siege.capacity()
  @stop_motion %{"action" => "move", "x" => 0, "y" => 0}

  def start_link({code, grace_ms}), do: start_link({code, grace_ms, 1})

  def start_link({code, grace_ms, land}) do
    GenServer.start_link(__MODULE__, {grace_ms, land},
      name: {:via, Registry, {Siege.Registry, code}}
    )
  end

  def join(code, token, name, role, land) do
    child = {__MODULE__, {code, @grace_ms, land}}

    case DynamicSupervisor.start_child(Siege.Supervisor, child) do
      {:ok, pid} -> enter(pid, token, name, role)
      {:error, {:already_started, pid}} -> enter(pid, token, name, role)
      {:error, _} -> {:error, "Room unavailable"}
    end
  end

  defp enter(pid, token, name, role) do
    GenServer.call(pid, {:join, :crypto.hash(:sha256, token), name, role})
  catch
    :exit, _ -> {:error, "Room unavailable"}
  end

  def command(pid, input), do: GenServer.call(pid, {:command, input})

  @impl true
  def init({grace_ms, land}) do
    {:ok,
     %{
       game: Siege.new(:rand.uniform(1_000_000_000), land),
       seats: %{},
       next: 1,
       grace_ms: grace_ms
     }, grace_ms}
  end

  @impl true
  def handle_call({:join, key, name, role}, {owner, _}, room) do
    case room.seats[key] do
      nil when map_size(room.seats) >= @capacity ->
        {:reply, {:error, "Room full"}, room}

      nil ->
        if room.next == 1, do: Process.send_after(self(), :tick, @tick_ms)
        id = "p#{room.next}"
        game = Siege.join(room.game, id, name, role)
        connect(%{room | game: game, next: room.next + 1}, key, id, owner)

      seat ->
        Process.demonitor(seat.ref, [:flush])
        if seat.owner, do: send(seat.owner, :replaced)
        game = Siege.command(room.game, seat.id, @stop_motion)
        connect(%{room | game: game}, key, seat.id, owner)
    end
  end

  def handle_call({:command, input}, {owner, _}, room) do
    case Enum.find(room.seats, fn {_, seat} -> seat.owner == owner end) do
      {_, seat} -> {:reply, :ok, %{room | game: Siege.command(room.game, seat.id, input)}}
      nil -> {:reply, :error, room}
    end
  end

  defp connect(room, key, id, owner) do
    seat = %{id: id, owner: owner, ref: Process.monitor(owner)}
    {:reply, {:ok, self(), id, Siege.view(room.game)}, put_in(room.seats[key], seat)}
  end

  @impl true
  def handle_info(:tick, room) do
    Process.send_after(self(), :tick, @tick_ms)
    owners = for {_, %{owner: pid}} <- room.seats, is_pid(pid), do: pid

    if owners == [] do
      {:noreply, room}
    else
      game = Siege.tick(room.game)
      view = Siege.view(game)
      for pid <- owners, do: send(pid, {:state, view})
      {:noreply, %{room | game: game}}
    end
  end

  def handle_info({:DOWN, ref, :process, _, _}, room) do
    {key, seat} = Enum.find(room.seats, fn {_, seat} -> seat.ref == ref end)
    Process.send_after(self(), {:expire, key, ref}, room.grace_ms)
    game = Siege.command(room.game, seat.id, @stop_motion)
    seats = Map.put(room.seats, key, %{seat | owner: nil})
    {:noreply, %{room | game: game, seats: seats}}
  end

  def handle_info({:expire, key, ref}, room) do
    case room.seats[key] do
      %{ref: ^ref, id: id} ->
        seats = Map.delete(room.seats, key)
        room = %{room | seats: seats, game: Siege.leave(room.game, id)}
        if seats == %{}, do: {:stop, :normal, room}, else: {:noreply, room}

      _ ->
        {:noreply, room}
    end
  end

  def handle_info(:timeout, room), do: {:stop, :normal, room}
end
