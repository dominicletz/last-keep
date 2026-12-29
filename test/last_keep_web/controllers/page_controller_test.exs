defmodule LastKeepWeb.PageControllerTest do
  use LastKeepWeb.ConnCase, async: false

  alias LastKeep.Game.Highscores
  alias LastKeep.Game.Room
  alias LastKeep.Game.Rooms

  setup do
    Highscores.reset()
    :ok
  end

  test "a digested favicon name is served", %{conn: conn} do
    path = Path.join(:code.priv_dir(:last_keep), "static/favicon-digesttest.ico")
    File.write!(path, "ico")
    on_exit(fn -> File.rm(path) end)

    conn = get(conn, "/favicon-digesttest.ico")
    assert response(conn, 200) == "ico"
  end

  test "GET /health answers before the game is played", %{conn: conn} do
    conn = get(conn, "/health")
    assert json_response(conn, 200) == %{"ok" => true}
  end

  test "the home page carries the room layers hidden, so Create needs no reload", %{conn: conn} do
    body = conn |> get(~p"/classic") |> html_response(200)
    assert body =~ ~s(<div id="turn" hidden>)
    assert body =~ "Rotate your device"
    assert body =~ ~s(<div id="hud" hidden>)
    assert body =~ ~s(id="overlay")
  end

  test "the siege and invite load only the new entry point", %{conn: conn} do
    for path <- ["/", "/play/ABCDEF"] do
      body = conn |> get(path) |> html_response(200)
      assert body =~ "start-button"
      assert body =~ "/assets/js/siege.js"
      refute body =~ "/assets/js/app.js"
    end
  end

  test "GET /classic", %{conn: conn} do
    conn = get(conn, ~p"/classic")
    body = html_response(conn, 200)
    assert body =~ "Last Keep"
    assert body =~ "/images/hd2d/title.png"
    assert body =~ "start-button"
    assert body =~ "Create"
  end

  test "create, invite, join, and reconnect", %{conn: conn} do
    conn =
      post(conn, ~p"/api/rooms", %{
        "name" => "Ada",
        "hero" => "scout",
        "token" => "token-token-token1"
      })

    assert %{
             "code" => code,
             "token" => "token-token-token1",
             "player" => "p1",
             "path" => path
           } = json_response(conn, 200)

    assert path == "/r/#{code}"

    conn = get(build_conn(), path)
    body = html_response(conn, 200)
    assert body =~ "start-screen"
    assert body =~ "hidden"
    assert body =~ "Join"

    conn = get(build_conn(), ~p"/api/rooms/#{code}")

    assert %{
             "players" => 1,
             "phase" => "build",
             "wave" => 0,
             "shown_wave" => 1,
             "party" => [%{"name" => "Ada", "hero" => "scout"}]
           } = json_response(conn, 200)

    conn =
      post(build_conn(), ~p"/api/rooms/#{code}/join", %{
        "name" => "Bo",
        "hero" => "farmer"
      })

    assert %{"token" => token, "player" => "p2"} = json_response(conn, 200)

    conn =
      post(build_conn(), ~p"/api/rooms/#{code}/join", %{
        "name" => "Bo",
        "hero" => "mage",
        "token" => token
      })

    again = json_response(conn, 200)
    assert again["token"] == token
    assert again["player"] == "p2"
    assert Rooms.exists?(code)

    conn = get(build_conn(), ~p"/api/highscores")
    assert json_response(conn, 200)["scores"] == []
  end

  test "a slow room page can reload its hero without extending the next departure", %{conn: conn} do
    {:ok, code} = Rooms.create(idle_ms: 150, lobby_ms: 3_000, seed: 5)
    {:ok, token, id, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout, connected: true})
    room = Process.monitor(GenServer.whereis(Room.via(code)))
    Room.disconnect(code, token)
    assert get(conn, ~p"/r/#{code}") |> html_response(200) =~ "start-screen"
    refute_receive {:DOWN, ^room, :process, _, _}, 400
    assert {:ok, ^id, generation, snap} = Room.connect(code, token)
    assert [%{name: "Ada", hero: "scout", connected: true}] = snap.players

    Room.disconnect(code, token, generation)
    assert_receive {:DOWN, ^room, :process, _, :normal}, 1_500
  end

  test "repeated room pages cannot keep an abandoned room open indefinitely" do
    {:ok, code} = Rooms.create(idle_ms: 150, lobby_ms: 1_500, seed: 5)
    {:ok, token, _, _} = Rooms.enlist(code, %{name: "Ada", hero: :scout, connected: true})
    room = Process.monitor(GenServer.whereis(Room.via(code)))
    assert get(build_conn(), ~p"/r/#{code}") |> html_response(200) =~ "start-screen"
    Room.disconnect(code, token)
    refute_receive {:DOWN, ^room, :process, _, _}, 900
    assert get(build_conn(), ~p"/r/#{code}") |> html_response(200) =~ "start-screen"
    assert_receive {:DOWN, ^room, :process, _, :normal}, 1_100
  end

  test "a missing room is a 404", %{conn: conn} do
    conn = get(conn, ~p"/r/ZZZZZZ")
    assert html_response(conn, 404) =~ "gone"

    conn = get(build_conn(), ~p"/api/rooms/ZZZZZZ")
    assert json_response(conn, 404)["error"] == "not_found"
  end

  test "a perf keep token uses the harness durability and a public flag stays at 900", %{
    conn: conn
  } do
    token = Application.fetch_env!(:last_keep, :perf_keep_token)

    conn =
      post(conn, ~p"/api/rooms", %{
        "name" => "Nia",
        "hero" => "farmer",
        "perf_keep_token" => token
      })

    code = json_response(conn, 200)["code"]
    assert LastKeep.Game.Room.snapshot(code).keep.max == LastKeep.Game.Rules.perf_keep_hp()

    conn = post(build_conn(), ~p"/api/rooms", %{"name" => "Ada", "hero" => "warrior"})
    plain = json_response(conn, 200)["code"]
    assert LastKeep.Game.Room.snapshot(plain).keep.max == 900

    conn =
      post(build_conn(), ~p"/api/rooms", %{
        "name" => "Lux",
        "hero" => "mage",
        "perf_keep" => true
      })

    flagged = json_response(conn, 200)["code"]
    assert LastKeep.Game.Room.snapshot(flagged).keep.max == 900

    conn =
      post(build_conn(), ~p"/api/rooms", %{
        "name" => "Bram",
        "hero" => "engineer",
        "perf_keep_token" => "nope"
      })

    wrong = json_response(conn, 200)["code"]
    assert LastKeep.Game.Room.snapshot(wrong).keep.max == 900

    previous = Application.get_env(:last_keep, :perf_keep_token)
    Application.delete_env(:last_keep, :perf_keep_token)

    on_exit(fn ->
      if previous != nil, do: Application.put_env(:last_keep, :perf_keep_token, previous)
    end)

    conn =
      post(build_conn(), ~p"/api/rooms", %{
        "name" => "Pip",
        "hero" => "scout",
        "perf_keep_token" => token
      })

    closed = json_response(conn, 200)["code"]
    assert LastKeep.Game.Room.snapshot(closed).keep.max == 900
  end

  test "a create seed becomes the room seed", %{conn: conn} do
    conn = post(conn, ~p"/api/rooms", %{"name" => "Ada", "hero" => "warrior", "seed" => 5})
    code = json_response(conn, 200)["code"]
    assert :sys.get_state(LastKeep.Game.Room.via(code)).sim.world.seed == 5
  end

  test "a bad hero is rejected", %{conn: conn} do
    conn = post(conn, ~p"/api/rooms", %{"name" => "Ada", "hero" => "dragon"})
    assert json_response(conn, 422)["error"] == "hero"
  end
end
