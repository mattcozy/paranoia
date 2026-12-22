# Plan after the 2026-12-21 playtest (Matt's answers). Split into builds to save usage.

## Build order (priority)
- 4.7 SHIPPED: steady timer, mouse lock on first click/key (+ auto in desktop app), no PC auto-downgrades (hitching), phones capped at Medium (iPhone on Ultra = blank screen), light cap + blank-screen Lite fallback.
- 4.7.1/4.7.2 SHIPPED: guns from Matt's sketches.
- 4.8 SHIPPED: four Gunfight maps rebuilt from Matt's drawings.
- 4.8.1 SHIPPED: blank screen (pn_look saved-name clash), spawn facing, Rift respawns.
- 4.8.2 SHIPPED: The Stack replaces Proving Grounds (server id still 'pit', spawns left/right), guns straight at idle.
- 4.8.3 SHIPPED: Theater Lobby for Last Night (layout in scripts/lobby-layout.js, multi-floor walking in games.js Nav).
- 4.9 SHIPPED: Clutter + mobile: shorter text (lobby, bet/hush/bribe, rules as goal+controls), lobby simplification, phone screen audit + self-repair.
- 5.0 SHIPPED: Quick game fixes: coin (clip, 1s faster, 50/50 check, streak cap 3), Blackjack (hidden, same-time 8s, one hand, hidden +10..15 spike), Cringe 20s/10s, Gunfight 5s gun pick.
- 5.1 SHIPPED: Pistol Duel rebuild (public/js/duel.js + west.js).
- 5.2 SHIPPED: Rift Duel rework (gates, 5 islands, best of 3).
- 5.3 SHIPPED (botplay.js, botdata.json): Bots play Gunfight, Rift, Getaway, knife. Existing bots NOT retuned.
- 5.4 Knife: see it at the start, lots more glass. Getaway: looser steering, unstick. (then touch up those bots)
- 5.5 Gunfight: own sound, recoil and fire speed per gun.
- CUT by Matt 2026-12-22: tuning existing bots, knife execution cam, Bitter Pill abduction, Getaway exit marker + arrow, gun roles, grittier maps. Ignore those lines below.

TOP PRIORITY: less clutter + mobile fixes.

## Clutter / UI / mobile
- Shorter text everywhere (just shorter, no icon redesign). Confusion hot spots: lobby setup, bet/hush/bribe screens, mini game rules.
- Rules: one goal line + one controls line, shown while loading.
- Betting: keep the slider, less text. Hush/outbid/bribe: keep all, one line each (what you can do + cost).
- Lobby: fewer steps to start (name, face, Start), host settings tucked away, bigger invite/code, shorter text.
- Timer: steady single number in the mini game top bar, red for the last 5s, no flicker (flicker seen in mini game top bar).
- Mobile vanishing UI: Matt unsure what causes it -> audit every screen portrait+landscape, rotate, keyboard, menu, background/return; self-repair on rotate/visibility.
- PC hitching in shooters: optimize only, NO auto quality drop.
- PC mouse: auto-lock pointer on mini game start (fix many-clicks problem at the start of a mini game).

## Blackjack
- Hidden hands: you see your own cards + their first card; flip at the end.
- Both decide at the same time, 8s per decision, timeout = stand.
- One hand per fight.
- Spike: adds a hidden random +10..+15 to YOUR total, number not shown until the reveal (can't use it to land on 21). Once per fight.
- Table look unchanged, clearer cards.

## Rift Duel
- Best of 3, faster pace, ~45s rounds.
- Portals: tap/shoot a panel -> portal placed + short cue text "you can teleport". Bigger portals, more obvious portal panels, visual cues; map should make portalling almost required; easy and intuitive, exciting not intimidating.
- Keep the jetpack.
- Drug table: a race; once grabbed, gone for the other. 15s before the fight. Big "RUN TO THE TABLE" banner, floor arrow, glowing table.
- Heavily improve user-friendliness and communication of what to do.

## Pistol Duel (redesign)
- Dusty western street at sunset; about twice the current distance; pure aim skill.
- Keep the 10-step walk with a big step counter.
- Stand still after DRAW.
- Shoot before DRAW: the gun blows up, bullets fall out, 0.5s penalty, clearly shown "TOO EARLY".
- 6 bullets, keep firing; one hit kills. After 6 shots you bend down and pick up a new identical gun (no reload).
- Best of 3. Winner shown with a slow replay of the winning shot and hit spot plus reaction time.
- Fix PC aim/camera feel and "why did they win".

## Knife (secret)
- Show the knife at the start (camera fly-to, 2s).
- Lots more glass: bottles on every table, glass along the walls.
- Stab = cinematic execution kill cam: lights snap on, camera swings around, slow-mo stab, drop to knees, fall, crowd gasp, then the winner card. About 5s. Loser just watches.

## Bitter Pill
- Full abduction sequence about 8s: lights flicker, door bangs open, guards rush in, grab the two, bag over the camera, black, wake on stage. The stage itself is fine.

## Gunfight
- After death: quick pick, gun cards, 5s, default keeps your last gun (no auto-select of a different gun).
- Guns: clear roles (fast spray close, steady mid, one-shot sniper, shotgun burst, slow heavy), distinct sound, recoil and fire speed.
- Maps: realistic gritty look, more visually appealing.

## Getaway
- Steering too rigid, you get stuck -> looser, more controllable steering, unstick.
- Goal: reach the exit first, one big marker plus an on-screen arrow.

## Cringe-Off
- 20s performance, 10s vote.

## Lobby coin
- Stop it clipping through the table; 1s shorter.
- Verify the server is 50/50 + streak cap (max 3 same side in a row).

## Maps from Matt's sketches (2026-12-21) - match the drawings closely, keep his layouts and spawns as drawn
- Sketch file: Dockyard Grid (dock), Proving Grounds (pit), The Baths (showers), Bargain Morty's (market).
- Dockyard Grid: fenced diamond yard, container labyrinth, stacked angled container at the centre choke, elevated catwalk with stairs, forklifts, pallets, two raised spawn platforms.
- Proving Grounds: walled notched arena, centre watchtower on a mound, 4 corner trenches, concrete pipes, tyre stacks, sandbag berms, lower ditch.
- The Baths: sunken tiled complex, flooded centre bath with 4 pillars, shower stall maze both sides, side washrooms, outer corridors, west/east entries.
- Bargain Morty's: store with pumps canopy out front (Spawn A), glass doors, registers, 2 rows of shelves, cooler wall, back storage, loading door, dumpster alley, broken wall choke.
- Guns: match the sketches closely (done 4.7.2).

## Bots
- Like an average friend, one level, silent.
- Every mode except Cringe-Off (needs a voice): Gunfight, Rift, Getaway, knife too.
