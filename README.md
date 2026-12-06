# F1 Atlas

An interactive, historical infographic of every Formula 1 season since 1990.

Pick a season from the champions timeline (or use ← / →). The page then shows:

1. **Calendar**: a dot-matrix world map with every Grand Prix coloured by the winner's team, the route between rounds, and a zoomed Europe inset.
2. **Title fight**: cumulative points per driver, or the gap to the leader.
3. **Every point, race by race**: one bar per driver, one segment per weekend, as wide as the points scored. This view is based on [welovemariokart](https://github.com/socialminds/welovemariokart).
4. **The order**: a bump chart of championship position after each round.
5. **Results grid**: every finish, with wins, podiums, points, retirements and poles marked.
6. **Constructors**: a streamgraph of points per weekend, plus team totals.
7. **Driver tracker**: track up to four drivers. They stay highlighted in every chart and across seasons, with grid-to-finish lollipops, team-mate head-to-head and a career strip. Tracked drivers are saved in the URL (`?track=hamilton,max_verstappen#2021`).
8. **Season replay**: the championship told race by race. Live standings bars show the points each weekend added and the places gained or lost. Alongside are the podium, pole, winner, fastest lap and biggest climb, the full classification from grid to finish, and the constructors' table after each round.
   Below the replay, **Race by race** puts every Grand Prix in its own table, ordered by race result or by championship standing. A band in each driver's colour runs from table to table. The table for the race being replayed is highlighted and scrolled to the centre. A round lasts 3 s at 1×.

## Run

```sh
bun install
bun run dev        # http://localhost:5173
bun run build      # static site in dist/
```

## Data

Season files in `public/data/` come from the [Jolpica F1 API](https://github.com/jolpica/jolpica-f1), which is compatible with Ergast.

```sh
bun run data                         # refetch 1990 → current year, then rebuild summary.json
bun scripts/fetch-data.mjs 2026 2026 # refresh one season
bun run data:summary                 # rebuild champions/careers summary
```

Points are summed as awarded per race and sprint. Dropped-score rules from the early 1990s are not applied.

## Deploy

The site is live at **https://dnldnl.cc/f1/**. It's served by a separate `f1-viz` Cloudflare Worker that has only static assets. Two routes, `dnldnl.cc/f1` and `dnldnl.cc/f1/*`, run before the `dnldnl-cc` Worker that owns the domain, so the main site is left alone.

```sh
bun run deploy   # builds into dist-site/f1 and runs wrangler deploy
```
