defmodule LastKeepWeb.PageController do
  use LastKeepWeb, :controller

  alias LastKeep.Game.Room
  alias LastKeep.Game.Rooms

  def siege(conn, params) do
    code = Map.get(params, "code", "")

    if code == "" or Regex.match?(~r/\A[A-Z]{6}\z/, code) do
      conn |> assign(:page, "siege") |> assign(:code, code) |> render(:siege)
    else
      redirect(conn, to: ~p"/")
    end
  end

  def home(conn, _params) do
    conn
    |> assign(:page_title, "Last Keep")
    |> assign(:page, "home")
    |> assign(:code, "")
    |> render(:home)
  end

  def room(conn, %{"code" => code}) do
    if Rooms.valid_code?(code) and Room.visit(code) == :ok do
      conn
      |> assign(:page_title, "Last Keep")
      |> assign(:page, "room")
      |> assign(:code, code)
      |> render(:room)
    else
      conn
      |> put_status(:not_found)
      |> assign(:page_title, "Last Keep")
      |> assign(:page, "missing")
      |> assign(:code, code)
      |> render(:missing)
    end
  end
end
