![make.fun badge](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)
![make.fun rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/dong1234516/letterfall-alchemy/rank.svg)
![make.fun reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/dong1234516/letterfall-alchemy/reward.svg)

# Letterfall Alchemy

A small, complete word game for [make.fun](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) — Build a Word Game People Want to Play.

Letters fall from the sky. Click a letter (or type its key) in the order of the target word to spell it. Every finished word is transmuted into a **gold brick** that builds your tower: longer words pay more, and finishing words in a row grows your combo. 90 seconds, 10 words from 3 letters up to 8, 3 lives. A needed letter that falls past the red line costs a life; a wrong pick costs 5 points.

## Files

- `game/index.html` — the game page
- `game/src/main.js` — the whole game: falling letters, scoring, combo, tower, timer, lives, screens, and the `?shot=` scenes used for screenshots
- `screenshots/` — 4 real screenshots taken from the running game
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged

## Play it

Serve the game folder and open it in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Or run the entry program the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

1. Click a falling letter, or type its key — in the order of the word.
2. Finish a word and it turns into a gold brick on your tower.
3. Longer words pay more. Finish words in a row to grow your combo.
4. A needed letter that hits the floor costs 1 life. You have 3 lives.
5. 90 seconds, 10 words, from 3 letters up to 8. Wrong pick: -5 points.
