# NEON BREACH

A cyberpunk top-down shooter in pixel art, written in plain JavaScript + Canvas. You are Lumen, a courier with no memory, a stolen program in your head and one last delivery: the sky.
Purify six sectors of Neo-Seoul, choose your cyberware, and decide how much of yourself you are willing to trade for power.

사이버펑크 픽셀 아트 탑다운 슈팅 게임. 기억을 잃은 배달부 루멘이 되어 네오서울의 여섯 구역을 정화하고 하늘을 되찾는 이야기입니다. (한국어 / English)

## Play

**▶ Play in your browser: https://nupar.github.io/neon-breach/**

Or open `index.html` locally (no build step). A full run takes about 45-60 minutes and is saved as you go.

| Action | Control |
| --- | --- |
| Move | WASD |
| Aim / fire | Mouse / left click (or arrow keys) |
| Dash (also wakes entranced citizens) | Space or right click |
| Quickhacks: freeze, hijack, overheat | Q / E / R while aiming at an enemy |
| Switch weapon | 1-4 or mouse wheel |
| Talk (hideout) | E |
| Pause | P / Esc |
| Sound on/off, fullscreen | M, F |

Difficulty, volume, screen shake and flashes can be changed under Settings.

## What is in it

- Six sectors with scrolling maps, cover, traffic, laser gates, wind and moving firewalls, and a boss in each
- Four weapons, three quickhacks, 32 pieces of cyberware, and a SYSTEM LOAD that rises with every implant and decides the ending
- Wave objectives: crack devices, defend a relay, walk residents out, chase a data courier
- A hideout to walk around in, with a workbench, a clinic and one delivery per sector

## Project layout

- `index.html`: page and script order
- `js/util.js art.js sprites.js portraits.js illus.js`: drawing helpers and all pixel art (made in code, no image files)
- `js/story.js quests.js i18n.js`: every line of text in both languages
- `js/maps.js world.js stages.js objectives.js`: maps, hazards, waves and objectives
- `js/entities.js enemies.js bosses.js weapons.js upgrades.js combat.js`: rules of the fight
- `js/ui.js menus.js scenes.js hub.js hud.js view.js`: screens and rendering
- `js/audio.js`: music and sound effects, synthesised with WebAudio
- `js/game.js`: state machine and main loop
- `fonts/`: Galmuri pixel font

## Credits

Made by Lee Jimin (이지민 제작).

Font: [Galmuri](https://github.com/quiple/galmuri) by Minseo Lee (quiple), SIL Open Font License 1.1, see `fonts/Galmuri-LICENSE.txt`.
