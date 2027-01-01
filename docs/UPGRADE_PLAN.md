# Lộ Đuôi!: kế hoạch nâng cấp, bản 2

Ngày 1/1/2027. Bản này thay bản nháp đầu, thêm các ý của bạn: 10 loài, đàn đông, trại rộng, nhiều sự kiện, nhiệm vụ kiểu Among Us, voice chat và ping. Luật của bản đang chạy nằm ở [GAME_SPECS.md](GAME_SPECS.md). Bản tiếng Anh, kèm thiết kế kỹ thuật và tiến độ từng đợt: [UPGRADE_PLAN.en.md](UPGRADE_PLAN.en.md).

**Cỡ việc:** S là vài hàm, M là một hệ thống trên cả máy chủ và trình duyệt, L là nhiều hệ thống hoặc nhiều nội dung mới. Mọi con số về luật chơi là số khởi điểm, sẽ chỉnh bằng giải đấu bot.

## 1. Game sẽ thành thế nào

Một trại rộng gấp 2,6 lần với khoảng 100 con thú thuộc 10 loài. Kẻ Trốn không thể nằm im chờ hết giờ nữa: cả phe có một **danh sách việc vặt phải làm xong**, mà làm việc thì phải ra chỗ trống, đổi loài, để lại dấu vết. Cứ nửa phút trại lại có biến. Phe thú bàn nhau qua voice, nhưng nói nhiều thì con thú của mình kêu theo.

Các phần này cần nhau:
- Trại rộng và đàn đông làm Nông Dân khó tìm hơn. Hiện bot Nông Dân đã chỉ thắng 0–5 % số ván từ 3 người trở lên.
- Việc vặt kéo Kẻ Trốn ra khỏi chỗ nấp, nên bù lại cho Nông Dân.
- Vì vậy không nên phát hành trại rộng mà thiếu việc vặt.

## 2. Thứ tự làm

| Đợt | Nội dung | Cỡ | Vì sao ở vị trí này |
|---|---|---|---|
| **A** | Ping, chống rớt mạng, phim có hạn, thử tải 107 con thú | M | Nhỏ, có ích ngay. Thử tải quyết định đợt C làm được tới đâu |
| **B** | Voice chat | M | Không phụ thuộc phần khác |
| **C** | Trại rộng, đàn đông, 10 loài | L | Việc vặt và sự kiện cần bản đồ này |
| **D** | Việc vặt, luật thắng mới, bóng ma | L | Phát hành cùng đợt C |
| **E** | 10 sự kiện | L | Cần đủ loài và khu vực |
| **F** | Dải ảnh, tính điểm cả buổi, thẻ mới, hướng dẫn | M | Hoàn thiện, làm sau khi có nhóm thật chơi |

## 3. Đợt A: nền móng

### A1. Ping và báo mượt (S)

Máy chủ đã biết trả lời ping, chỉ là trình duyệt chưa gửi và chưa hiện.

- **Góc màn hình:** `38 ms · 60 FPS` với chấm màu. Xanh tới 80 ms, vàng tới 150 ms, đỏ trên 150 ms. Tắt được trong cài đặt.
- **Giữ `Tab`:** xem chi tiết gồm ping, độ dao động, gói tin tới trễ, FPS, trạng thái voice.
- **Nói rõ lỗi do đâu:** "Mạng đang chậm" khác với "Máy đang đuối, thử giảm chất lượng hình".
- **Ở sảnh** thấy ping của mọi người. **Trong ván** chỉ thấy của mình, vì ping của ai đó tăng đúng lúc một con thú khựng lại sẽ làm lộ người đó.

### Các việc nền còn lại

| # | Việc | Cỡ |
|---|---|---|
| A2 | **Rớt mạng không hỏng ván.** Thú của người rớt mạng sống tiếp như thú thật tối đa 30 giây. Nông Dân rớt thì cả sân tạm dừng tối đa 30 giây. | M |
| A3 | **Cập nhật game không đuổi người đang chơi.** Hiện mỗi lần đẩy lên `main` là mọi phòng mất, kể cả khi chỉ sửa tài liệu. | S |
| A4 | **Phim có hạn, đủ ảnh là thắng.** Số ảnh và số phim ở bảng mục 6. Chụp sai mất một kiểu phim và kẹt 6 giây. | M |
| A5 | **Nhật ký ván ẩn danh** để biết luật mới có cân bằng không. Không lưu tên, mã phòng, địa chỉ mạng hay giọng nói. | S |
| A6 | **Thử tải 107 con thú** bằng bốn loài đang có, trước khi vẽ loài mới. | M |

**Mức đạt của A6:** 60 FPS trên máy thường, ít nhất 30 FPS khi bộ xử lý bị làm chậm 4 lần, dưới 20 KB/s mỗi người. Hiện với 39–40 con là 41 FPS (khi làm chậm 4 lần) và 13,7 KB/s. Nếu không làm gì, 107 con sẽ tốn khoảng 30 KB/s và máy yếu sẽ giật. Cách xử lý:
- thú ở xa dùng mô hình đơn giản hơn, cử động ít khung hình hơn, không đổ bóng thật;
- vị trí thú ở xa được gửi 10 lần mỗi giây thay vì 20;
- nếu vẫn không đạt thì giảm đàn còn 70–80 con chứ không giảm số loài.

## 4. Đợt B: voice chat

### Ai nghe được ai

| Lúc | Kênh |
|---|---|
| Sảnh chờ và màn kết quả | **Kênh chung**, mọi người nói với nhau |
| Chuẩn bị và săn, phe thú | **Kênh phe thú**, nghe rõ ở mọi nơi trên bản đồ |
| Săn, Nông Dân | Không nghe phe thú. Giữ phím nói để dùng **loa phóng thanh**, cả trại đều nghe |
| Đã bị chụp | **Kênh bóng ma**: nghe được phe thú, nhưng người còn sống không nghe được bóng ma |
| Ván 2 người | Hai người nghe nhau suốt ván, vì không có đồng đội để giấu |

**Nói là phải kêu.** Khi một Kẻ Trốn nói, con thú của họ mấp máy miệng và kêu tiếng loài mình, nghe được trong khoảng 8 m. Thú thật cũng hay kêu nên đây là dấu hiệu chứ không phải bằng chứng. Nhờ vậy voice thành một phần của trò chơi: nói lúc Nông Dân ở gần là mạo hiểm. Chủ phòng tắt được.

**Voice không mang hướng hay khoảng cách thật.** Nếu có, Nông Dân chỉ cần nghe là biết con nào là người.

### Điều khiển

- Giữ `V` để nói, hoặc chọn mở mic liên tục. Mới vào phòng thì mic tắt.
- Chỉnh âm lượng và tắt tiếng từng người. Có dấu hiệu ai đang nói ở sảnh và trong phe thú. Nông Dân không thấy phe thú đang nói.
- Nhóm đã dùng Discord thì tắt voice cho cả phòng. Không ghi âm, không lưu gì.

### Cách làm: tự chạy trên cụm của bạn

Game đang chạy sau Cloudflare Tunnel. Tài liệu của Cloudflare không liệt kê UDP trong các loại dịch vụ dùng được với tên miền qua Tunnel [1], mà voice kiểu WebRTC của trình duyệt cần UDP. Vì vậy tiếng nói đi qua **một kết nối WebSocket thứ hai tới máy chủ game**, tách khỏi kết nối của trò chơi để tiếng bị kẹt không làm game khựng theo. Máy chủ quyết định với từng gói tiếng: người này lúc này có được nghe người kia không.

| Cách | Ưu | Nhược | Kết luận |
|---|---|---|---|
| **Chuyển tiếng qua máy chủ của mình, bằng WebSocket** | Đi được qua Tunnel sẵn có. Không cần tài khoản, khóa, phí hay mở cổng. Máy chủ vốn đã biết ai được nghe ai. | Chạy trên TCP nên mạng xấu thì tiếng ngắt quãng hoặc trễ hơn WebRTC. Tốn đường truyền lên của cụm. | **Chọn** |
| Cloudflare Realtime SFU | Mỗi người chỉ gửi một luồng, chịu được mất gói [2] | Cần khóa bí mật và cho máy chủ gọi ra ngoài. 1.000 GB đầu mỗi tháng miễn phí, chung với TURN, sau đó 0,05 USD mỗi GB [7] | Dự phòng nếu cách trên nghe chưa ổn |
| Tự chạy LiveKit trên cụm | Chất lượng WebRTC đầy đủ | Phải mở cổng UDP ra internet [6], đi vòng qua Tunnel | Để sau, nếu cần |
| Nối thẳng giữa người chơi | Không cần máy chủ tiếng | 8 người thì mỗi máy gửi 7 luồng. Một nghiên cứu thấy cách này ổn tới khoảng 4 người [3]. Lộ địa chỉ mạng cho nhau. Khoảng 15–30 % kết nối vẫn cần máy chủ trung chuyển (số liệu cũ, khoảng 2015–2017) [4]. | Không |
| LiveKit Cloud | Dựng nhanh | Gói miễn phí 5.000 phút [5], tức khoảng 10 giờ cho phòng 8 người | Không |

**Đường truyền (tính, chưa đo):** một người nói tốn khoảng 4 KB/s cho mỗi người nghe. Xấu nhất là 8 người nói cùng lúc: mỗi người nhận khoảng 28 KB/s, máy chủ gửi khoảng 220 KB/s cho phòng đó.

**Kiểm thử bắt buộc:** trình duyệt của Nông Dân không nhận một gói tiếng nào từ phe thú, và không biết phe thú có đang nói hay không.

## 5. Đợt C: trại rộng, đàn đông, 10 loài

### C1. Bản đồ (L)

| Người chơi | Sân mới | So với sân lớn hiện tại (59 × 47 m) | Thú thật |
|---:|---|---|---:|
| 2 | 48 × 38 m | 0,7 lần (sân đấu đôi hiện là 36,5 × 29,4 m) | 50 |
| 3–5 | 76 × 60 m | 1,6 lần | 70–84 |
| 6–8 | 96 × 76 m | 2,6 lần | 90–100 |

Một bản đồ duy nhất, các cổng đóng bớt khi ít người. Để so sánh, game kia có sân 64 × 52 m và 70–98 con.

| Khu | Dùng để làm gì |
|---|---|
| Sân giữa, chuồng lớn, chuồng gà, bãi rơm, hố bùn, vườn rau, vườn cây | Giữ, giãn rộng ra |
| **Hồ lớn và con suối** | Suối chia đôi trại, có hai cây cầu. Loài biết bơi đi tắt được |
| **Ruộng ngô** | Ngô cao che tầm nhìn, đi qua thì ngọn rung |
| **Cối xay gió** | Nhìn được từ mọi nơi để định hướng |
| **Chợ phiên** | Sạp hàng, thùng gỗ, nhiều chỗ nấp và nhiều việc vặt |
| **Bãi máy cũ** | Máy cày hỏng, lốp xe, chỗ leo cho mèo và dê |
| **Hang thỏ** | Ba cặp hang thông nhau, chỉ thỏ chui được, như ống thông hơi trong Among Us. Ra khỏi hang thì bụi bay lên |

Thú thật sống thành cụm quanh các khu thay vì rải đều, để chỗ nào cũng có con để so sánh. Có hai xe thóc chạy hai tuyến.

**Đồ nghề mới của Nông Dân cho trại rộng:**
- **Xe đạp:** 8 m/s, qua trại mất khoảng 12 giây thay vì 20. Kêu lọc cọc, không chụp được khi đang đạp.
- **Hai máy ảnh bẫy:** gắn lên cột, cứ 20 giây gửi về một tấm ảnh nhòe. Kẻ Trốn húc lệch được.
- **Chòi canh:** trèo lên nhìn xa, nhưng không chụp được từ đó.

### C2. Mười loài (L)

Mỗi loài có một thói quen riêng mà thú thật hay làm. Đóng loài nào phải nhớ thói quen của loài đó.

| Loài | Thói quen phải bắt chước | Lợi thế | Bất lợi |
|---|---|---|---|
| Gà | Bới đất, chạy ùa tới thóc | Chui lỗ hàng rào | Chạy ra chỗ trống nhiều |
| Vịt | Đi hàng một, rỉa lông | Bơi | Chậm trên cạn |
| Heo | Lăn bùn | Chạy nhanh | Trượt khi rẽ, dính bùn dễ nhớ |
| Dê | Trèo đống rơm ngắm xe thóc | Nhảy lên cao | Đứng trên cao dễ thấy |
| **Ngỗng** | Thấy Nông Dân thì đi tới và khè | Bơi, làm Nông Dân vướng chân | Không được né |
| **Cừu** | Luôn đi theo cừu khác | Lẫn trong đàn | Tách đàn là đáng ngờ |
| **Trâu** | Nhai lại, ngâm bùn | No lâu gấp rưỡi, che được cho đồng đội | To, chậm |
| **Chó** | Chạy theo Nông Dân, vẫy đuôi | Được phép ở sát Nông Dân | Phải ở sát Nông Dân |
| **Mèo** | Ngủ nắng, tảng lờ hầu hết sự kiện | Leo nóc, hàng rào, máy cũ | Chỉ có ba chỗ ăn |
| **Thỏ** | Đứng khựng khi có tiếng động | Nhanh nhất, chui hang | Đổi hướng lúc đáng lẽ phải khựng là lộ |

- Sáu loài mới chia hai lượt: ngỗng, cừu, trâu trước vì có thể dựa vào khung xương vịt và dê đang có; chó, mèo, thỏ sau vì cần khung xương mới.
- Mỗi loài cần mô hình, khoảng 10 động tác, tiếng kêu, lời hai thứ tiếng, thói quen cho thú thật và cho bot.
- Vòng chọn loài khi giữ `Q` chia 10 ô. Cần thử xem chọn có nhanh và ít nhầm không.
- Khoảng 20 tệp mã đang nhắc đích danh bốn loài, phải dọn trước. Gói tin hiện tại đủ chỗ cho 16 loài mà không phình ra.
- Dung lượng tải lần đầu ước tính dưới 3 MB, hiện là 1,54 MB.

## 6. Đợt D: việc vặt

### Luật thắng mới

| Ai thắng | Khi nào |
|---|---|
| **Phe thú** | Làm đầy thanh việc vặt, hoặc Nông Dân hết phim |
| **Nông Dân** | Chụp đủ số ảnh, hoặc hết giờ mà thanh việc chưa đầy |

Điểm đổi lớn nhất: **hết giờ thì Nông Dân thắng**, nên trốn im một chỗ không còn là cách thắng.

| Người chơi | Việc mỗi người | Ảnh cần | Phim (số lần được sai) | Giờ săn |
|---:|---:|---|---:|---:|
| 2 | 4 | 1 trên 1 | 3 | 120 giây |
| 3 | 4 | 1 trên 2 | 3 | 200 giây |
| 4 | 4 | 1 trên 3 | 4 | 200 giây |
| 5 | 3 | 2 trên 4 | 5 | 220 giây |
| 6 | 3 | 2 trên 5 | 6 | 220 giây |
| 7 | 3 | 3 trên 6 | 7 | 240 giây |
| 8 | 3 | 3 trên 7 | 8 | 240 giây |

Đợt A dùng cột ảnh và phim với giờ săn hiện tại, chưa có việc vặt. Khi đó hết giờ thì phe thú vẫn thắng như cũ. Ván 2 người vẫn là hai lượt đổi vai.

### Cách làm một việc

1. Mỗi người có danh sách riêng, kèm mũi tên chỉ đường chỉ mình thấy.
2. Tới đúng chỗ, đúng loài, giữ `E`. Con thú làm một động tác mà thú thật cũng hay làm ở đó.
3. Một trò nhỏ hiện lên trong 4–8 giây, như bấm đúng nhịp hoặc kéo đúng hướng. Lúc này tầm nhìn thu hẹp nên khó thấy Nông Dân tới. Bỏ dở được, nhưng mất phần đang làm.
4. Việc xong để lại **dấu vết** ngoài sân. Thú thật gây ra khoảng một phần ba số dấu vết.

### Danh sách việc vặt

| # | Việc | Loài làm được | Dấu vết |
|---|---|---|---|
| 1 | **Ấp trứng** trong ổ | Gà, vịt, ngỗng | Quả trứng ấm |
| 2 | **Trộm cà rốt**, ba củ ở ba luống | Thỏ, heo, dê | Lỗ trống trên luống |
| 3 | **Gặm dây cổng** | Dê, thỏ | Dây sờn, cổng lắc |
| 4 | **Húc nghiêng cột rào** | Trâu, dê, heo | Cột nghiêng |
| 5 | **Tha chìa khóa** từ hiên nhà tới cổng | Chó, mèo | Chìa khóa thấy rõ trong miệng. Chó thật cũng hay tha cành cây |
| 6 | **Mò đồ dưới hồ**, ba chỗ | Vịt, ngỗng | Sủi bọt |
| 7 | **Ngụy trang bùn:** lăn bùn rồi tới ba điểm khi bùn chưa khô | Heo, trâu | Vệt bùn |
| 8 | **Đứng gác** trên cao 8 giây | Mèo, dê | Không có, nhưng ai cũng nhìn thấy |
| 9 | **Rủ đàn:** dẫn ba con cừu tới chỗ hẹn | Cừu | Cả cụm cừu dời chỗ |
| 10 | **Đào hang**, hai lần 5 giây | Thỏ, chó, heo | Ụ đất. Xong thì mở thêm một hang cho thỏ |
| 11 | **Kéo xe rơm** chặn lối đi | Trâu | Xe đổi chỗ |
| 12 | **Hai chuông cùng lúc:** hai người ở hai đầu trại bấm cách nhau dưới 3 giây | Mọi loài | Cả trại nghe tiếng chuông. Cần bàn qua voice |

- Mỗi danh sách cần ít nhất hai loài khác nhau, nên ai cũng phải đổi lốt giữa ván, mà đổi lốt thì có tiếng.
- Ván 2 người không có việc số 12.
- **Quậy trại:** khi thanh việc đạt một phần ba và hai phần ba, người vừa làm xong được chọn một trong hai sự kiện cho nổ ra ngay.

### Bóng ma

Người bị chụp thành bóng ma: bay tự do, không ai thấy, làm tiếp việc còn lại của mình với tốc độ bằng nửa. Như vậy ai cũng chơi tới hết ván, và Nông Dân bắt được một người thì phe thú chậm lại chứ không mất hẳn phần việc đó.

## 7. Đợt E: mười sự kiện

Sự kiện đầu tới sau khoảng 25 giây, sau đó cứ 28–35 giây một lần, rút từ bộ bài nên không lặp và không đoán trước được. Lần nào cũng có vài con thú thật làm sai, để một lần sai chỉ là dấu hiệu.

| # | Sự kiện | Trại thế nào | Kẻ Trốn phải | Cỡ |
|---|---|---|---|---|
| 1 | **Ba giờ đúng** | Chuông gõ ba tiếng, máy ảnh phơi sáng cả sân | Đứng im sau tiếng thứ ba, ai động thì nhòe trong ảnh | M |
| 2 | **Điểm danh** | Loa gọi một loài tới chỗ hẹn | Tới trong 18 giây nếu là loài đó | M |
| 3 | **Cúp điện** | Trời tối sầm 20 giây, Nông Dân chỉ có đèn pin | Nằm ngủ như thú thật, hoặc tranh thủ làm việc vặt | M |
| 4 | **Đĩa bay** | Bay ngang, hút một con bất kỳ rồi thả ở khu khác | Ngước nhìn như cả đàn. Bị hút thì diễn tiếp ở chỗ mới | M |
| 5 | **Cáo vào trại** | Cáo rượt thú nhỏ | Thú nhỏ chạy về chuồng, thú to quây lại | M |
| 6 | **Radio đồng quê** | Loa bật nhạc 15 giây, cả đàn nhún theo nhịp | Bấm đúng nhịp, lệch nhịp là lộ | M |
| 7 | **Gió lốc** | Chong chóng xoay, rơm bay | Nhìn chong chóng rồi quay lưng về hướng gió | S |
| 8 | **Vòi phun nước** | Vòi bật ở ba khu | Vịt, ngỗng, heo, trâu chạy vào. Mèo, gà, cừu, thỏ chạy ra | S |
| 9 | **Cơm khét** | Cả sân đói cùng lúc | Ăn trong 14 giây | S |
| 10 | **Xe thóc lật** | Một đống thóc khổng lồ | Ùa tới ăn, hoặc lợi dụng lúc đông để làm việc vặt | S |

Ngoài ra, luôn bật: **né ủng**, thú dạt ra khi Nông Dân chạy tới, mỗi loài một kiểu.

## 8. Đợt F: hoàn thiện

| # | Tính năng | Cỡ |
|---|---|---|
| F1 | **Dải ảnh cuối ván**, khoanh đỏ người lọt khung mà không ai hay, có nút chép ảnh | M |
| F2 | **Một vòng trại:** ai cũng làm Nông Dân một lần rồi tổng kết điểm và trao giải tếu | M |
| F3 | **Ảnh tập thể:** chụp từ 4 con, được biết trong ảnh có mấy người chứ không biết là ai | M |
| F4 | **Chọn một trong hai thẻ**, sửa Vọng Tiếng và Kéo Bầy, thêm Nơ Đỏ để đánh dấu một con đáng ngờ | M |
| F5 | **Phút đầu tiên:** tập ăn, đổi lốt và làm một việc vặt ngay ở sảnh | M |
| F6 | **Bảng chủ sân:** bật tắt thẻ, voice, "nói là phải kêu", thêm bot khi thiếu người | M |

## 9. Những thứ vẫn không lấy

| Thứ | Lý do |
|---|---|
| Họp và bỏ phiếu kiểu Among Us | Chỉ có một người đi bắt, không có ai để tranh cãi |
| Voice to nhỏ theo khoảng cách | Chỉ đích danh con nào là người |
| Tóm tận tay, vật lộn | Thay mất tấm ảnh, bản sắc của game |
| Gom mọi loài về các điểm hẹn cùng lúc, dê ngất, chó giả chết, máy cày nổ | Là nét riêng của game kia |

## 10. Rủi ro lớn nhất

1. **Máy yếu.** 107 con thú gần gấp ba hiện tại. Thử tải ở A6 cho câu trả lời trước khi tốn công vẽ loài mới.
2. **Quá nhiều thứ phải nhớ.** 10 loài, 12 việc và 10 sự kiện là nhiều với người mới. Ván đầu của mỗi nhóm chỉ nên có bốn loài dễ và bốn sự kiện.
3. **Cân bằng làm lại từ đầu.** Các số đo thắng thua cũ không còn đúng. Bot phải học việc vặt, loài mới và sự kiện, nếu không chế độ tập một mình cũng hỏng.
4. **Bí mật.** Việc vặt, voice, bóng ma và ping đều có thể vô tình làm lộ ai là người. Mỗi thứ cần kiểm thử riêng.

**Mức đạt khi phát hành:** mỗi phe thắng 35–65 % ở mọi số người, đo ít nhất 150 ván bot mỗi hàng; quan sát kỹ thắng hơn hẳn chụp bừa; trốn im một chỗ gần như không thắng; các kiểm thử hiện có vẫn đạt.

## 11. Đã quyết

| Câu hỏi | Quyết định |
|---|---|
| Hết giờ thì ai thắng? | Nông Dân, kể từ đợt D |
| Voice chạy ở đâu? | Trên cụm của bạn, qua máy chủ game |
| "Nói là phải kêu" | Bật sẵn, chủ phòng tắt được |
| Sáu loài mới | Ngỗng, cừu, trâu, chó, mèo, thỏ |

## 12. Bạn bổ sung ở đây

| Ý của bạn | Vì sao | Muốn có ở đợt nào |
|---|---|---|
| | | |
| | | |
| | | |

## Nguồn

**Số đo của game:** bot hai phe, luật hiện tại, 1/1/2027, 38–127 ván mỗi hàng. Tốc độ hình và mạng lấy từ [PLAYTEST.md](PLAYTEST.md). Các số cho 107 con thú là ước tính, chưa đo.

**Voice**, đọc ngày 1/1/2027:
1. [Cloudflare Tunnel: các giao thức hỗ trợ](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/routing-to-tunnel/protocols/). Trang chỉ liệt kê loại được hỗ trợ, không nói thẳng về UDP.
2. [Cloudflare Realtime SFU](https://developers.cloudflare.com/realtime/sfu/)
3. [Nghiên cứu WebRTC của KTH](https://www.kth.se/social/files/56143db5f2765422ae79942c/WebRTC.pdf), chỉ đọc qua tóm tắt tìm kiếm
4. [webrtcHacks](https://webrtchacks.com/usage-stats/) và [Twilio](https://twilio.com/en-us/stun-turn), chỉ đọc qua tóm tắt tìm kiếm
5. [Bảng giá LiveKit](https://livekit.com/pricing)
6. [LiveKit: cổng mạng cần mở](https://docs.livekit.io/transport/self-hosting/ports-firewall/)
7. [Giá Cloudflare Realtime](https://developers.cloudflare.com/realtime/sfu/platform/pricing/)
