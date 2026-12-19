defmodule LastKeepWeb.SiegeChannel do
  use Phoenix.Channel, log_join: false, log_handle_in: false

  alias LastKeep.Siege.Room

  @token ~r/\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

  @impl true
  def join("siege:" <> code, %{"token" => token, "name" => name, "role" => role} = params, socket)
      when is_binary(token) and is_binary(name) and byte_size(name) <= 128 and
             role in ["knight", "ranger", "mage"] do
    with true <- Regex.match?(~r/\A[A-Z]{6}\z/, code),
         true <- Regex.match?(@token, token),
         name when name != "" <- String.trim(name),
         {:ok, pid, id, state} <-
           Room.join(code, token, String.slice(name, 0, 20), role, start_land(params)) do
      Process.monitor(pid)
      {:ok, %{id: id, state: state}, assign(socket, :room, pid)}
    else
      {:error, reason} -> {:error, %{reason: reason}}
      _ -> {:error, %{reason: "Invalid room or player"}}
    end
  end

  def join(_, _, _), do: {:error, %{reason: "Invalid room or player"}}

  @checkpoint "siege-campaign-v1"

  defp start_land(%{"checkpoint" => ticket}) when is_binary(ticket) and byte_size(ticket) < 512 do
    case Phoenix.Token.verify(LastKeepWeb.Endpoint, @checkpoint, ticket, max_age: :infinity) do
      {:ok, land} when land in 2..5 -> land
      _ -> 1
    end
  end

  defp start_land(_), do: 1

  @impl true
  def handle_in("command", input, socket) do
    with true <- valid?(input), :ok <- Room.command(socket.assigns.room, input) do
      {:reply, :ok, socket}
    else
      _ -> {:reply, :error, socket}
    end
  end

  def handle_in(_, _, socket), do: {:reply, :error, socket}

  defp valid?(%{"action" => "move", "x" => x, "y" => y}),
    do: is_number(x) and is_number(y) and abs(x) <= 1 and abs(y) <= 1

  defp valid?(%{"action" => "build", "kind" => "repair"}), do: true

  defp valid?(%{"action" => "build", "kind" => kind, "site" => site}),
    do: kind in ["wall", "tower"] and is_integer(site)

  defp valid?(%{"action" => "upgrade", "kind" => kind}),
    do: kind in ["haste", "might", "vigor"]

  defp valid?(%{"action" => action}),
    do:
      action in [
        "strike",
        "skill",
        "ultimate",
        "dash",
        "start",
        "restart",
        "next",
        "recall",
        "claim"
      ]

  defp valid?(_), do: false

  @impl true
  def handle_info({:state, view}, socket) do
    push(socket, "state", view)

    if view.phase == "won" and view.land < 5 and socket.assigns[:saved] != view.land do
      ticket = Phoenix.Token.sign(LastKeepWeb.Endpoint, @checkpoint, view.land + 1)
      push(socket, "checkpoint", %{land: view.land + 1, ticket: ticket})
      {:noreply, assign(socket, :saved, view.land)}
    else
      {:noreply, socket}
    end
  end

  def handle_info(:replaced, socket), do: {:stop, :normal, socket}
  def handle_info({:DOWN, _, :process, _, _}, socket), do: {:stop, :normal, socket}
end
