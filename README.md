# Lộ Đuôi! (Barnyard Alibis)

Trốn tìm 3D cho 2–8 người bạn, chơi ngay trên trình duyệt. Một người cầm máy ảnh. Những người còn lại chui vào một trong mười loài thú, lẫn giữa cả trăm con thật, và phải làm cho xong việc vặt trước khi bị chụp.

*A 3D hide-and-seek party game for 2–8 friends in the browser. One of you has a camera. Everybody else is livestock with a to-do list.*

| Nông dân | Kẻ trốn |
|---|---|
| ![Nông dân cầm máy ảnh](docs/img/farmer.jpg) | ![Kẻ trốn đang làm heo](docs/img/hider.jpg) |
| ![Chụp nhầm, kẹt phim](docs/img/wrong.jpg) | ![Chọn loài để đổi lốt](docs/img/wheel.jpg) |
| ![Cúp điện, chỉ còn cây đèn pin](docs/img/dark.jpg) | ![Đĩa bay bốc bạn lên trời](docs/img/ufo.jpg) |

![Nhìn ra thị trấn ở bốn mùa: hạ, thu, đông, xuân](docs/img/seasons.jpg)

Clip: [Nông dân](docs/img/clip-farmer.mp4) · [Kẻ trốn](docs/img/clip-hider.mp4)

## Chạy / Run

Cần Node 20 trở lên.

```bash
npm install
npm start
```

Chơi ngay: <https://find-animals.alandev.io.vn>. Còn chạy trên máy mình thì mở <http://localhost:8787>, bấm **Mở sân**, rồi gửi link cho bạn bè. Chơi một mình thì bấm **Tập một mình**. Đưa lên mạng có HTTPS: xem [docs/DEPLOY.md](docs/DEPLOY.md).

## Cách chơi

| | Kẻ trốn | Nông dân |
|---|---|---|
| Đi, chạy | `WASD`, `Shift` | `WASD`, `Shift` |
| Việc chính | `1` `2` diễn, `3` kêu | giữ chuột phải để ngắm, chuột trái để chụp |
| Mẹo | giữ `Q` để đổi loài | `E` rải thóc |
| Việc vặt, đồ nghề | tới đúng chỗ, giữ `E`, kẹt thì bấm `A` hoặc `D` | `R` lên xe đạp, trèo tháp canh, chỉnh máy bẫy |
| Thẻ dùng một lần | `F`, trước giờ săn thì `F` đổi thẻ | `F`, trước giờ săn thì `F` đổi thẻ |
| Trong phe mình thôi | `4` `5` chọn trò phá | `G` chụp ảnh cả nhà, đếm được mấy người trong ảnh |
| Nói chuyện | giữ `V`, cả phe trốn nghe | giữ `V`, cả trại nghe loa |

- Mỗi kẻ trốn có ba việc riêng, như đẻ trứng, trộm cà rốt, gặm dây cổng, lùa cừu. Việc nào cũng kén loài, nên phải đổi lốt. Không cần xong hết: làm đủ khoảng ba phần tư số việc của cả phe là phe trốn thắng.
- Cứ khoảng nửa phút cả trại lại gặp chuyện: ba giờ đứng hình, điểm danh, cúp điện, đĩa bay, cáo, nhạc đồng quê, gió lớn, vòi tưới, cơm khét, xe thóc đổ. Thú thật đều biết phải làm gì. Ai làm sai thì lộ.
- Mỗi ván một mùa, lần lượt hạ, thu, đông, xuân, hoặc chủ phòng ghim một mùa. Mùa thu có đống lá cho con nhỏ chui vô. Mùa đông đi trên sương thì để lại dấu chân. Mùa xuân mưa rào át tiếng động. Thú thật sống theo mùa, nên đứng sai chỗ cũng lộ.
- Hết ván xem dải ảnh: tấm trượt, tấm trúng, ai đã đứng ngay trong khung mà không bị nhận ra. Chủ phòng bật **Đi hết một vòng trại** thì mỗi người cầm máy một lần, cộng điểm, cuối cùng trao giải.
- Bị chụp rồi thì thành ma: bay khắp trại và làm nốt việc, chậm gấp đôi.
- Cứ khoảng 35 giây kẻ trốn phải ăn ở một chỗ **khác** chỗ cũ, không thì bụng réo cho cả chuồng nghe.
- Đổi loài để lại một vòng bụi vàng và tiếng kêu lai, ai đứng gần cũng nghe.
- Chụp nhầm thú thật thì máy kẹt phim 6 giây và mất một kiểu phim.
- Nông dân thắng khi chụp đủ số kẻ trốn ghi trên bảng: bàn 2 đến 4 người cần một tấm, 5 và 6 người cần hai, 7 và 8 người cần ba. Hết giờ cũng là nông dân thắng. Hết phim thì phe trốn thắng.
- Game có voice chat sẵn, chạy trên chính máy chủ của mình. Mic tắt cho tới khi bạn bật trong bảng **Nói chuyện**. Nông dân không bao giờ nghe được phe trốn, nhưng lúc bạn nói thì con thú của bạn cũng kêu.
- Góc màn hình có ping và số khung hình. Giữ `Tab` để xem kỹ hơn.

Luật đầy đủ, từng con số: [tiếng Việt](docs/GAME_SPECS.md) · [English](docs/GAME_SPECS.en.md).

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Build and serve everything on one port (`PORT`, default 8787) |
| `npm run dev` | Server with reload + Vite on <http://localhost:5290> |
| `npm test` | Rules, rooms, prediction, and the real server over real sockets |
| `npm run test:e2e` | Two separate browsers play whole rounds (needs `npm run build` and `npx playwright install chromium`) |
| `npm run test:rematch` | Three rematches in one room, counting anything that piles up |
| `npm run typecheck` | TypeScript, strict |
| `npm run loadtest` | 8 players + 120 animals with simulated lag (`-- 25 50`: 25 seconds, 50 animals) |
| `npm run balance` | Strategy tournament between bots (`season=winter` plays it in the snow) |
| `npm run perf` | Frame cost of the busiest scene |
| `npm run assets` | Rebuild all models from the Blender scripts (Blender 5.x) |

## Where things are

```
src/shared/    rules, map, movement, sight, herd AI, rooms. Runs on the server AND in the browser
src/server/    HTTP + WebSocket around the rooms
src/client/    prediction, interpolation, camera, photos, UI, audio, scene
k8s/, deploy/  Kubernetes manifests, the Argo CD application, a check from outside
blender/       model sources: one script and one .blend per asset, plus lib.py and hard.py
public/models/ exported .glb
tests/         unit, net (real server), e2e (real browsers)
docs/          GAME_SPECS (the rules as they are) and UPGRADE_PLAN (version 2), both in Vietnamese, .en.md in English, ART (asset contract), DEPLOY, PLAYTEST (measurements), CREDITS
```

How it fits together:

- **The server decides everything.** It runs at 20 Hz and consumes exactly one input per player per tick. Browsers send intentions, never positions.
- **People and animals go through the same function.** `stepAnimal` in `src/shared/body.ts` moves humans, NPCs, bots and the local prediction. NPC "minds" can only press the keys a player has.
- **Snapshots do not say who is human.** IDs are shuffled, the list is sorted by ID, and your own body is only marked in the copy sent to you.
- **Practice is the same game.** The `Room` class runs inside the page with bots. The bot farmer receives the same messages a person would and nothing else.

Every tunable number is in [src/shared/constants.ts](src/shared/constants.ts) and [src/shared/species.ts](src/shared/species.ts). What was measured, and what still needs real friends, is in [docs/PLAYTEST.md](docs/PLAYTEST.md).

## License

[Apache License 2.0](LICENSE): code, models, text and pictures. The bundled fonts keep their own licence, the SIL Open Font License 1.1; see [docs/CREDITS.md](docs/CREDITS.md).
