defmodule LastKeep.Game.Room do
  @moduledoc false

  use GenServer

  alias LastKeep.Game.Highscores
  alias LastKeep.Game.Sim
  alias LastKeep.Game.Snapshot

  @empty_ms 4_000
  @lobby_ms 60_000

  def child_spec(opts) do
    code = Keyword.fetch!(opts, :code)

    %{
      id: {__MODULE__, code},
      start: {__MODULE__, :start_link, [opts]},
      restart: :transient
    }
  end

  def start_link(opts) do
    code = Keyword.fetch!(opts, :code)
    GenServer.start_link(__MODULE__, opts, name: via(code))
  end

  def visit(code) do
    GenServer.call(via(code), :visit)
  catch
    :exit, {reason, {GenServer, :call, _}} when reason in [:noproc, :normal] -> :missing
  end

  def join(code, attrs), do: GenServer.call(via(code), {:join, attrs})

  def connect(code, id), do: GenServer.call(via(code), {:connect, id})

  def disconnect(code, id, generation \\ nil),
    do: GenServer.cast(via(code), {:disconnect, id, generation})

  def input(code, id, payload), do: GenServer.cast(via(code), {:input, id, payload})

  def start(code, id), do: GenServer.cast(via(code), {:start, id})

  def ping(code, id, x, y), do: GenServer.cast(via(code), {:ping, id, x, y})

  def fortify(code, id), do: GenServer.cast(via(code), {:fortify, id})

  def restart(code), do: GenServer.cast(via(code), :restart)

  def step(code), do: GenServer.call(via(code), :step)

  def snapshot(code), do: GenServer.call(via(code), :snapshot)

  def parade(code), do: GenServer.cast(via(code), :parade)

  def forget(code, id), do: GenServer.call(via(code), {:forget, id})

  def via(code), do: {:via, Registry, {LastKeep.Game.Registry, code}}

  @impl true
  def init(opts) do
    sim = Sim.new(Keyword.fetch!(opts, :code), opts)

    state = %{
      sim: sim,
      scored: false,
      empty_since: System.monotonic_time(:millisecond),
      saw_connection: false,
      join_deadlines: %{},
      empty_ms: Keyword.get(opts, :idle_ms, @empty_ms),
      lobby_ms: Keyword.get(opts, :lobby_ms, @lobby_ms),
      auto_tick: Keyword.get(opts, :auto_tick, true),
      timer: nil
    }

    state = if Keyword.get(opts, :auto_tick, true), do: schedule_tick(state), else: state
    {:ok, state}
  end

  @impl true
  def handle_call(:visit, _from, state) do
    since = state.empty_since || System.monotonic_time(:millisecond)
    state = put_in(state.join_deadlines[:page], since + state.lobby_ms)
    {:reply, :ok, if(connected?(state), do: state, else: follow_presence(state))}
  end

  def handle_call({:join, attrs}, _from, state) do
    case Sim.join(state.sim, attrs) do
      {:ok, sim} ->
        player = sim.players[attrs.id]
        state = accept_seat(%{state | sim: sim}, player)
        {:reply, {:ok, player.public_id, Snapshot.deliver(sim)}, follow_presence(state)}

      {:error, reason} ->
        {:reply, {:error, reason}, state}
    end
  end

  def handle_call({:connect, id}, _from, state) do
    case state.sim.players[id] do
      nil ->
        {:reply, {:error, :unknown}, state}

      player ->
        generation = player.generation + 1

        {:ok, sim} =
          Sim.join(state.sim, %{
            id: id,
            name: player.name,
            hero: player.hero,
            connected: true
          })

        player = %{sim.players[id] | generation: generation}
        sim = %{sim | players: Map.put(sim.players, id, player)}
        state = accept_seat(%{state | sim: sim}, player)

        {:reply, {:ok, player.public_id, generation, Snapshot.deliver(sim)},
         follow_presence(state)}
    end
  end

  def handle_call(:step, _from, state) do
    state = advance(state)
    {:reply, Snapshot.render(state.sim), state}
  end

  def handle_call(:snapshot, _from, state) do
    {:reply, Snapshot.render(state.sim), state}
  end

  def handle_call({:forget, id}, _from, state) do
    state = %{
      state
      | sim: Sim.forget(state.sim, id),
        join_deadlines: Map.delete(state.join_deadlines, id)
    }

    {:reply, :ok, follow_presence(state)}
  end

  def handle_call({:spawn_monster, attrs}, _from, state) do
    {:reply, :ok, %{state | sim: Sim.spawn_monster(state.sim, attrs)}}
  end

  @impl true
  def handle_cast({:disconnect, id, generation}, state) do
    {:noreply, %{state | sim: Sim.disconnect(state.sim, id, generation)}}
  end

  def handle_cast({:input, id, payload}, state) do
    {:noreply, %{state | sim: Sim.input(state.sim, id, payload)}}
  end

  def handle_cast({:start, id}, state) do
    {:noreply, %{state | sim: Sim.release(state.sim, id)}}
  end

  def handle_cast({:ping, id, x, y}, state) do
    {:noreply, %{state | sim: Sim.ping(state.sim, id, x, y)}}
  end

  def handle_cast({:fortify, id}, state) do
    {:noreply, %{state | sim: Sim.fortify(state.sim, id)}}
  end

  def handle_cast(:restart, %{sim: %{phase: :over}} = state) do
    {:noreply, %{state | sim: Sim.restart(state.sim), scored: false}}
  end

  def handle_cast(:restart, state), do: {:noreply, state}

  def handle_cast(:parade, state) do
    {:noreply, %{state | sim: Sim.parade(state.sim)}}
  end

  @impl true
  # A timer that already fired cannot be cancelled. Dropping its ref and
  # starting another clock left both running, so every join could double the
  # tick. Only the ref stored in state is the live clock.
  def handle_info({:tick, ref}, %{timer: {ref, _timer}} = state) do
    {:noreply, follow_presence(advance(%{state | timer: nil}))}
  end

  def handle_info({:tick, _ref}, state), do: {:noreply, state}

  def handle_info({:reap, ref}, %{timer: {ref, _timer}} = state) do
    {:stop, :normal, state}
  end

  def handle_info({:reap, _ref}, state), do: {:noreply, state}

  defp advance(state) do
    sim = Sim.tick(state.sim)
    state = %{state | sim: sim}

    if sim.phase == :over and not state.scored and Sim.score(sim) > 0 do
      Highscores.submit(%{
        score: Sim.score(sim),
        wave: sim.wave,
        kills: sim.kills,
        names: Enum.map(sim.players, fn {_id, player} -> player.name end),
        at: DateTime.utc_now() |> DateTime.truncate(:second) |> DateTime.to_iso8601()
      })

      broadcast(sim)
      %{state | scored: true}
    else
      broadcast(sim)
      state
    end
  end

  defp connected?(state) do
    Enum.any?(state.sim.players, fn {_id, player} -> player.connected end)
  end

  defp accept_seat(state, %{id: id, connected: true}) do
    %{state | join_deadlines: Map.drop(state.join_deadlines, [:page, id]), saw_connection: true}
  end

  defp accept_seat(state, %{id: id}) do
    expires = System.monotonic_time(:millisecond) + state.lobby_ms
    deadlines = state.join_deadlines |> Map.delete(:page) |> Map.put(id, expires)
    %{state | join_deadlines: deadlines}
  end

  defp idle_deadline(state, since) do
    limit = if state.saw_connection, do: state.empty_ms, else: state.lobby_ms

    Enum.reduce(state.join_deadlines, since + limit, fn {_, expires}, latest ->
      max(expires, latest)
    end)
  end

  defp follow_presence(%{auto_tick: false} = state), do: state

  defp follow_presence(state) do
    if connected?(state) do
      schedule_tick(%{state | empty_since: nil})
    else
      now = System.monotonic_time(:millisecond)
      since = state.empty_since || now
      schedule_reap(%{state | empty_since: since}, idle_deadline(state, since) - now)
    end
  end

  defp broadcast(sim) do
    Phoenix.PubSub.broadcast(LastKeep.PubSub, topic(sim.code), {:snap, Snapshot.deliver(sim)})
  end

  def topic(code), do: "room:" <> code

  defp schedule_tick(state) do
    state = cancel_timer(state)
    ref = make_ref()
    %{state | timer: {ref, Process.send_after(self(), {:tick, ref}, 50)}}
  end

  defp schedule_reap(state, delay) do
    state = cancel_timer(state)
    ref = make_ref()
    %{state | timer: {ref, Process.send_after(self(), {:reap, ref}, max(delay, 0))}}
  end

  defp cancel_timer(%{timer: nil} = state), do: state

  defp cancel_timer(%{timer: {_ref, timer}} = state) do
    Process.cancel_timer(timer)
    %{state | timer: nil}
  end
end
