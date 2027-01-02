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

**Tiến độ ngày 2/1/2027:** tám đợt A, B, C, D, E, F, G, H đã xong. Đợt I mới có plan. Những chỗ đợt G làm khác kế hoạch nằm ở cuối phần 9.

| Đợt | Nội dung | Cỡ | Vì sao ở vị trí này |
|---|---|---|---|
| **A** | Ping, chống rớt mạng, phim có hạn, thử tải 107 con thú | M | Nhỏ, có ích ngay. Thử tải quyết định đợt C làm được tới đâu |
| **B** | Voice chat | M | Không phụ thuộc phần khác |
| **C** | Trại rộng, đàn đông, 10 loài | L | Việc vặt và sự kiện cần bản đồ này |
| **D** | Việc vặt, luật thắng mới, bóng ma | L | Phát hành cùng đợt C |
| **E** | 10 sự kiện | L | Cần đủ loài và khu vực |
| **F** | Dải ảnh, tính điểm cả buổi, thẻ mới, hướng dẫn | M | Hoàn thiện, làm sau khi có nhóm thật chơi |
| **G** | Bốn mùa: xuân, hạ, thu, đông | L | Cần đủ loài, việc vặt và sự kiện thì mùa mới có gì để thay đổi |
| **H** | Bản đồ rộng hơn, đẹp hơn, vẫn là nông trại phương Tây | L | Cần đủ loài, việc vặt và sự kiện để lấp đầy chỗ mới. Xong, chủ dự án đã duyệt cả hai lần |
| **I** | Sửa theo buổi chơi thử, hai Nông Dân, ván Tay Không, cutscene khi bắt trúng, bốc vai và bốc loài | L | Cần đủ loài và bản đồ cuối cùng để làm cử động và góc máy. **Chờ duyệt plan**, xem phần 11 |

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
| 2 | 3 | 1 trên 1 | 3 | 220 giây |
| 3 | 3 | 1 trên 2 | 3 | 220 giây |
| 4 | 3 | 1 trên 3 | 4 | 240 giây |
| 5 | 3 | 2 trên 4 | 5 | 240 giây |
| 6 | 3 | 2 trên 5 | 6 | 250 giây, trên bản đồ của đợt H |
| 7 | 3 | 3 trên 6 | 7 | 250 giây, trên bản đồ của đợt H |
| 8 | 3 | 3 trên 7 | 8 | 255 giây, trên bản đồ của đợt H |

**Thanh việc đầy trước khi mọi danh sách xong.** Một danh sách xui không được làm hỏng cả buổi, nên khoảng ba phần tư số việc là đủ. Mỗi cỡ bàn có con số riêng, dò bằng bot ở cả hai phe: từ hai tới tám người là 3/3, 4/6, 6/9, 9/12, 11/15, 13/18 và 15/21. Tắt sự kiện của đợt E thì phải làm thêm tối đa hai việc.

Đợt A dùng cột ảnh và phim với giờ săn hiện tại, chưa có việc vặt. Khi đó hết giờ thì phe thú vẫn thắng như cũ. Ván 2 người vẫn là hai lượt đổi vai.

### Cách làm một việc

1. Mỗi người có danh sách riêng, kèm mũi tên chỉ đường chỉ mình thấy.
2. Tới đúng chỗ, đúng loài, giữ `E`. Con thú làm một động tác mà thú thật cũng hay làm ở đó.
3. Một trò nhỏ hiện lên trong 4–8 giây, như bấm đúng nhịp hoặc kéo đúng hướng. Lúc này tầm nhìn thu hẹp nên khó thấy Nông Dân tới. Bỏ dở được, nhưng mất phần đang làm.
4. Việc xong để lại **dấu vết** ngoài sân. Thú thật gây ra khoảng một phần năm tới một phần tư số dấu vết. Plan ban đầu ghi một phần ba, nhưng người chơi làm việc nhanh hơn cừu.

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
- **Quậy trại:** khi thanh việc đạt một phần ba và hai phần ba, người vừa làm xong được chọn một trong hai sự kiện. Trò đó nổ vào lượt sự kiện kế tiếp, vì nổ ngay thì Nông dân đoán ra có người vừa làm xong việc.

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

## 9. Đợt G: bốn mùa

**Ý chính:** cùng một trại, cùng luật, mỗi ván mặc một mùa. Nhìn vào là biết mùa nào, và con thú sống khác đi theo mùa. Kẻ Trốn phải sống theo mùa như thú thật.

**Cỡ việc:** L, chia hai bản phát hành. Bản 1 chỉ đổi cảnh, không đụng luật. Bản 2 thêm thói quen và luật theo mùa.

### G1. Đã quyết trong đợt này

| Câu hỏi | Quyết định | Lý do |
|---|---|---|
| Ai chọn mùa? | Mặc định xoay vòng: **hạ, thu, đông, xuân**, mỗi ván một mùa. Chủ phòng khóa được một mùa | Khóa theo lịch thật thì nhiều người chơi cả tuần chỉ thấy một mùa. Hạ đứng đầu vì các số cân bằng hiện tại đo ở cảnh này |
| Đổi mùa giữa ván? | Không | 4 phút quá ngắn để học lại luật |
| Hai lượt đấu đôi | Cùng một mùa | Để so thời gian cho công bằng |
| Mùa đông là tuyết hay sương muối? | **Sương muối:** mái nhà, rơm, ngọn cỏ trắng. Sân, đường và gốc cây vẫn trơ đất | Cả trại trắng xóa thì con thú lông trắng gần như tàng hình, con lông đen thì lộ rõ |
| Đi trên hồ đóng băng? | Chưa. Chỉ có băng mỏng và hơi nước ở mép hồ | Phải làm lại đường đi và cách phanh của mọi con thú, lại lấy mất việc lặn của vịt và ngỗng |
| Mùa nào làm lệch cân bằng thì sao? | Tắt luật của mùa đó, giữ cảnh | Cảnh và luật có công tắc riêng |

### G2. Mỗi mùa trông và nghe ra sao

| | Xuân | Hạ | Thu | Đông |
|---|---|---|---|---|
| **Ánh sáng** | Sáng dịu, mưa bụi | Trưa, xanh và trong | Chiều vàng như hiện nay | Sáng sớm, hơi xanh, sương mỏng |
| **Cây cối** | Hoa táo, hoa anh đào, cây mộc lan ở cổng, tulip và thuỷ tiên vàng | Tán xanh đậm, hoa súng trong hồ, một cây anh đào trĩu quả | Cây phong vàng cam, lá rụng đầy gốc, cúc vàng | Cành trơ, một cây thanh lương trà đầy quả đỏ, luống bắp cải mùa đông |
| **Đồ vật riêng** | Nồi đồng treo trên bếp củi, xe bán tulip và thuỷ tiên | Cỏ cắt phơi trên đường, thùng gỗ hứng nước mưa với gáo thiếc | Bí ngô khắc mặt trên cổng và cọc, bó lúa mì | Thùng sắt đốt lửa, máng cỏ khô đầy |
| **Trong không khí** | Cánh hoa, mưa bụi | Không có gì, trời quang | Lá bay | Hạt sương, lúc có tuyết rơi thì thành bông |
| **Âm thanh** | Mưa nhỏ, mái nhỏ giọt, ếch | Ve kêu rồi im bặt cùng lúc | Dế, lá khô, ngỗng trời bay qua | Không côn trùng, gió thấp, củi nổ lách tách |
| **Câu trên phiếu** | Nhìn xem ai chạy mưa. | Tìm bóng râm mà nằm. | Đống lá nào cũng có thể đang thở. | Đừng nằm một mình. |

Ruộng ngô giữ nguyên chiều cao và độ kín ở mọi mùa, chỉ đổi màu. Nó che cả phần phía nam của trại, bỏ đi là hỏng cân bằng.

### G3. Thú sống theo mùa

Không loài nào có phím mới. Mùa chỉ đổi **chỗ nằm, chỗ đứng và lúc nào nằm**.

| Loài | Xuân | Hạ | Thu | Đông |
|---|---|---|---|---|
| Gà | Bới đất ướt | Tắm bụi chỗ râm | Nhặt thóc rơi trong rơm | Nằm sát nhau trên rơm |
| Vịt | Đứng rỉa lông dưới mưa | Ở dưới nước lúc trưa | Đi hàng một ra bãi | Bơi vòng ở chỗ nước chưa đóng băng |
| Ngỗng | Canh ổ | Quanh bờ hồ | Cùng ngẩng đầu khi ngỗng trời bay qua | Đứng thành nhóm bên mép băng |
| Heo | Ủi đất mềm | Đầm bùn rồi nằm râm | Ủi dưới gốc cây | Chen nhau trong chuồng |
| Dê | Chạy mưa | Nằm chỗ cao có gió | Gặm đống lá | Ở trên kiện rơm |
| Cừu | Đứng dưới mái khi mưa | Túm dưới một gốc cây | Tản ra gặm cỏ | Đứng khít bên máng cỏ |
| Trâu | Mặc kệ mưa | Đầm lâu, lười đi | Nhai bên bó lúa mì | Nằm cạnh thùng lửa |
| Chó | Chạy nhảy, lấm bùn | Nằm dưới gốc cây | Tha que, lăn trong lá | Chạy vòng vòng |
| Mèo | Nép dưới hiên | Duỗi dài trên đá mát | Phơi nắng trên khay gỗ | Cuộn tròn bên thùng lửa |
| Thỏ | Gặm mầm non | Ở trong hang lúc trưa | Quanh luống rau | Nhanh nhẹn hơn, hay đào |

Mức khởi điểm: 70 % con vật chọn chỗ nằm theo mùa, nhiều nhất 45 % đàn ở đó cùng lúc, và ít nhất 20 % mỗi loài không theo. Nhờ vậy làm khác đàn chỉ đáng ngờ chứ không phải bằng chứng.

### G4. Luật của từng mùa

Mỗi mùa nhiều nhất một luật. Luật nào cũng có phần lợi cho cả hai phe.

| Mùa | Luật | Kẻ Trốn được gì | Nông Dân được gì |
|---|---|---|---|
| **Hạ** | Không có luật riêng, là mốc để so | | |
| **Đông** | **Vết trong sương.** Ai đi qua cỏ trắng cũng để lại vệt sẫm trong 20 giây, kể cả Nông Dân | Thấy Nông Dân vừa đi đâu. Lẫn vệt vào đàn, đi trên đất trơ thì không có vệt | Lần theo vệt từ chỗ vừa có chuyện |
| **Thu** | **Đống lá.** Loài nhỏ nằm trong đó thì từ xa không thấy | Có thêm chỗ nấp | Lại gần 2–4 m là thấy. Thú thật cũng nằm trong lá |
| **Xuân** | **Mưa rào.** Mỗi phút khoảng 18 giây mưa, có sấm báo trước. Tiếng đổi lốt, bụng réo và bước chân chỉ vang xa 60 % | Đổi loài lúc mưa ít bị nghe | Thú thật chạy trú, trừ vịt, ngỗng, heo và trâu. Ai đứng sai thì lộ |

**Để vết trong sương không tố cáo ai:**
- Mọi loài để lại **cùng một kiểu vệt, cùng khoảng cách**. Nếu vệt dê biến thành vệt gà thì đó là bằng chứng chắc chắn.
- Vệt chỉ tính từ vị trí mà ai cũng thấy. Máy chủ không gửi thêm gì, và danh sách vệt không chứa mã con vật.
- Quanh chỗ vừa đổi lốt và chỗ con thú nằm lâu có khoảng 1,5 m không có vệt.
- Tuyết rơi 12 giây thay cho sự kiện "Vòi tưới" và xóa sạch mọi vệt.

Đo thử bằng mô phỏng, mỗi trại một lượt: 45–48 % đàn đang di chuyển, tạo 82–149 vệt mỗi giây. Máy lần theo vệt từ 6 giây sau khi con vật rời đi thì đúng con khoảng 60 %, từ 12 giây thì khoảng một nửa. Vậy vệt là gợi ý, chưa phải câu trả lời. Người thật có thể lần giỏi hơn.

### G5. Thứ tự làm

**Bản 1: nhìn thấy bốn mùa**

| # | Việc | Cỡ | Đạt khi |
|---|---|---|---|
| 1 | **Số mùa.** Tên mùa do máy chủ gửi, bảng chủ sân, báo trước mùa kế tiếp ở màn kết quả | S | Hai phòng khác mùa chạy cùng lúc không lẫn nhau. Người vào muộn thấy đúng mùa. Cùng một ván cho kết quả y hệt ở cả bốn mùa |
| 2 | **Cây, cỏ, ánh sáng.** Đổi màu ngay trong lúc vẽ, không vẽ lại mặt đất. Tán lá tách riêng để mùa đông trơ cành | M | Đổi mùa không khựng quá 20 ms. Mỗi mùa chậm hơn hiện nay không quá 5 %. Chủ phòng bấm mùa nào thì sảnh đổi ngay |
| 3 | **Mặt đông.** Trắng ở chỗ ngửa lên trời, không trắng dưới mái. Mép hồ có băng | M | Cả 40 bộ lông nhìn rõ trên bốn loại nền ở 10 m và 30 m |
| 4 | **Không khí.** Cánh hoa, mưa, lá, tuyết chung một lớp vẽ | S | Một lượt vẽ. Mức hình nào cũng thấy như nhau |
| 5 | **Âm thanh, chữ, hai món đồ mỗi mùa** | M | Tiếng bụng réo vẫn nghe rõ như nay. 9 trên 10 người nhìn ảnh không chữ đoán đúng mùa. Lần tải đầu không nặng thêm |

Lần tải đầu hiện là 3,05 MB, đúng sát trần khoảng 3 MB. Con cáo đã tải sau màn hình đầu, đồ vật theo mùa cũng phải làm vậy.

**Bản 2: chơi theo mùa.** Nên bắt đầu sau khi có một nhóm bạn thật chơi thử việc vặt và sự kiện.

| # | Việc | Cỡ | Đạt khi |
|---|---|---|---|
| 6 | **Thói quen theo mùa** | M | Không con nào kẹt. Tỉ lệ thú thật làm mỗi việc vặt lệch không quá 25 % |
| 7 | **Bot biết nhìn dấu vết**, giải đấu bot nhận thêm mùa | M | Có mốc 400 ván cho mỗi số người, chưa bật luật mùa |
| 8 | **Vết trong sương** | M | Không tốn thêm băng thông. Người và thú đi cùng đường thì vệt giống hệt. Nông Dân chỉ lần theo vệt thắng dưới 50 % |
| 9 | **Đống lá** | M | Con nào cũng chụp được từ 1,5 m và khuất từ 6 m. Ai nằm lì trong lá cả ván thắng dưới 10 % |
| 10 | **Mưa rào** | S–M | Hai phe nghe cùng một tầm. Không cơn mưa nào bắt đầu trong vòng 4 giây trước hoặc sau sự kiện cần nghe |
| 11 | **Chốt số** bằng giải đấu bot, 400 ván mỗi mùa và mỗi số người | M | Nông Dân thắng 35–65 % ở mọi mùa. Hai mùa lệch nhau không quá 10 điểm |

Mùa đông làm trước thu và xuân vì rủi ro nhất và đáng chờ nhất. Nếu thiếu thời gian, bản 1 cộng việc số 6 đã đủ để trại có bốn mùa thật.

### G6. Những chỗ làm khác kế hoạch

| Kế hoạch | Đã làm | Lý do |
|---|---|---|
| Bản 2 chờ một buổi chơi thật | Làm cả hai bản một lượt | Bạn bảo làm trọn đợt. Mỗi luật có công tắc riêng trong `src/shared/season.ts`, chơi thật thấy luật nào dở thì tắt luật đó, cảnh vẫn giữ |
| Thú nằm quanh thùng sắt đốt lửa | Thùng lửa đặt ngoài hàng rào. Trong sân, chỗ thú nằm, là bếp lửa nhỏ quây đá; cổng và chuồng treo đèn bão | Đồ vật giờ toàn là thứ một nông trại phương Tây bày ra |
| Nhìn sâu 0,7 m vào đống lá | 0,65 m, và con nhỏ lún xuống tới 26 cm | Đầu gà ló ra trên đống lá, đứng đâu cũng thấy |
| Ít nhất 20 % mỗi loài không theo mùa | Đúng như vậy, và là những con cố định suốt ván. Thêm khoảng một phần tám không bao giờ sợ mưa | Con vật cứ đổi ý thì trông giống người |
| Ngỗng ngẩng đầu khi ngỗng trời bay qua | Cả trại cùng nghe, nhiều loài cùng ngẩng lên, thành một chuyện nhỏ riêng | Nếu không thì chỉ có mỗi tiếng kêu |
| Mỗi phút khoảng 18 giây mưa | 14 giây, khoảng hai phút một trận, và ván dài thêm 12 giây (30 giây trên bản đồ của đợt H) | Trú mưa lâu quá thì phe trốn (bot) không kịp làm việc vặt, Nông Dân thắng tới 65–70 % |
| Mùa đông tuyết rơi thay vòi tưới | Mùa xuân cũng không có vòi tưới | Trời mưa mà tưới cỏ thì vô lý |
| Cánh hoa, lá, sương chung một lượt vẽ | Một lượt cho không khí, hai lượt cho mọi đồ vật của mùa | Phần phát sáng trong tối cần chất liệu riêng |

**Việc vặt.** Thú thật vẫn làm mỗi loại việc vặt nhiều như trước, lệch không quá 25 %, trừ một việc: chốt cổng bị nghịch ít hơn khoảng một phần ba.

**Chưa chứng minh được.** Mỗi mùa tốn thêm dưới 5 % thời gian mỗi khung hình (đo ra từ −6 đến +3 %, nhưng lúc đó máy đang bận việc khác), và 9 trên 10 người nhìn ảnh gọi đúng tên mùa, vì chưa hỏi ai. Số đo: [PLAYTEST.md](PLAYTEST.md).

### G7. Để sau, và không làm

- **Để sau:** trâu mặc áo bao tải (có thật: dưới 12 °C người ta may áo cho trâu bằng bao tải hoặc chăn), ruộng lúa đổi màu ngoài hàng rào, băng đi được trên hồ.
- **Không làm:** mùa theo lịch thật, đổi mùa giữa ván, mỗi loài một kiểu dấu chân, thú thở dốc khi phơi nắng (chỉ người đang làm việc mới bị), tuyết mù che tầm nhìn (máy người chơi ngay thẳng mới bị mù), pháo, bàn thờ, ông già Noel.

### G8. Điều còn chưa biết

- Bot không thấy màu lông, sương hay cành trơ. Giải đấu bot có thể báo cân bằng trong khi người thật thấy lệch. Độ tương phản của bộ lông với mặt đất mới được tính bằng máy, chưa có người nhìn thử.
- Người thật lần theo vệt giỏi tới đâu, và có thấy vui không.

## 10. Đợt H: bản đồ rộng hơn, vẫn là nông trại phương Tây

**Trạng thái 2/1/2027:** chủ dự án bác phong cách của bản thử đầu tiên (đình làng, tre, sen, ruộng nước nằm lạc trong một nông trại kiểu Tây), rồi duyệt cả plan dưới đây, kể cả đổi trâu thành bò sữa. Sáu mẫu chính và bò sữa đã được duyệt qua ảnh cùng ngày. Bước 1 đến 6 đã xong trên bản ghép với bốn mùa. Cân bằng: 90 ván cho mỗi cỡ bàn và mỗi mùa, Nông Dân thắng từ 36 % tới 64 %. Để đạt mức đó, ván của bàn 6–7 người dài 250 giây, bàn 8 người 255 giây, và mùa xuân dài thêm 30 giây vì phải trú mưa. Tải lần đầu 2,70 MB. Số đo đầy đủ nằm trong `PLAYTEST.md`. Bước 7: chủ dự án duyệt lần 2 tối cùng ngày.

### H1. Plan ban đầu

Đợt C đặt ra một trại duy nhất mở ba cỡ (48 × 38, 76 × 60, 96 × 76 m), gồm sân giữa, chuồng lớn mái đỏ, chuồng gà, bãi rơm, hố bùn, vườn rau, vườn táo, hồ và suối, ruộng ngô, cối xay gió, chợ phiên, bãi máy cũ, hang thỏ. Tất cả đều là nông trại phương Tây.

Đợt này chỉ cần ba việc: **rộng hơn, chỉn chu hơn, đẹp hơn**. Không có yêu cầu nào đổi bối cảnh. Bản thử đầu lấy bố cục làng Việt làm mẫu chỉ vì chữ trong game là tiếng Việt. Đó là suy diễn sai.

### H2. Đánh giá bản thử

| Mặt | Nhận xét |
|---|---|
| **Phong cách** | Hỏng. 97 trên 715 đồ vật trong sân là đồ phương Đông, và chúng chiếm gần hết phần đất mới phía tây và phía bắc. Núi đá vôi, xóm mái ngói, cọ và tre bao quanh chân trời nên đứng ở đâu cũng thấy |
| **Bố cục** | Dùng được. Ba cỡ sân, lối đi vòng, cây cầu thứ ba, chỗ nấp và va chạm đều chạy đúng. Giữ nguyên |
| **Mật độ thú** | Loãng. Sân lớn từ 73 m² một con thành 110 m² một con, vì diện tích tăng 51 % mà đàn vẫn 100 con |
| **Đường đi** | Băng ngang sân lớn: chạy bộ từ khoảng 20 lên 25 giây, xe đạp từ 12 lên 15 giây. Chấp nhận được, không nên rộng thêm nữa |
| **Cây cối** | Lặp. Một mẫu cây táo dùng 32 lần trong sân và dùng lại cả ngoài rào. Lá hướng dương trông như cục đất xanh |
| **Ngoài rào** | Có chiều sâu hơn hẳn trước, nhưng ruộng một màu vàng và đống rơm giống hệt nhau |
| **Tốc độ** | Tốt. 118–120 FPS với 107 con thú, RTX 3060 Ti, 1920 × 1080, chất lượng cao |
| **Tải lần đầu** | 3,29 MB, quá mức khoảng 3 MB |
| **Cân bằng** | Chưa kết luận được. Bot mới đấu 47 ván cho sáu cỡ phòng, Nông Dân thắng 40–63 % |

### H3. Luật phong cách

**Một câu để thử mọi thứ:** đặt nó cạnh chuồng đỏ và cối xay gió, nó có cần giải thích không? Cần thì bỏ.

- **Mẫu chung:** nông trại gỗ kiểu New England. Chuồng đỏ, nhà ván trắng, rào gỗ, tường đá thấp, phong và vân sam, đồi thoải.
- **Không dùng:** mái cong, cổng tam quan, tre, cau, chuối, cọ, đa, sen, ruộng nước, núi đá vôi, chum sành, nhà tranh vách đất, cây rơm có cọc, thuyền tam bản.
- **Chữ trong game vẫn là tiếng Việt.** Chỉ hình ảnh theo phương Tây.

Nguồn cho danh sách này: hồ sơ cảnh quan nông nghiệp [bang Michigan](https://www.miplace.org/4aa9a1/contentassets/2ffaed1087314174b767633a78b31c1e/agricultural-landscape-of-michigan.pdf) kể nhà chính, chuồng, nhà phụ, ruộng, lối đi, hàng cây ranh, cây mốc và khoảnh rừng. [Cơ quan bảo tồn NRCS](https://www.nrcs.usda.gov/conservation-basics/land/forests/agroforestry-systems/farmstead-windbreak) mô tả hàng cây chắn gió trồng dày sát nhà. [Ảnh nông trại Vermont](https://newengland.com/travel/vermont/red-and-white/) cho cặp chuồng đỏ và nhà trắng. Nhóm làm [New World](https://www.creativebloq.com/3d/video-game-design/designing-the-creative-cultural-mix-of-new-world-aeternums-environments-has-meant-its-developers-have-to-be-magicians) cho mỗi vùng một bảng màu, ánh sáng và hình dáng riêng để bản đồ đa dạng mà vẫn liền mạch.

### H4. Đổi từng khu

Vị trí, kích thước va chạm và đường đi giữ gần như cũ, nên không phải làm lại luật chơi.

| Chỗ | Đang có | Đổi thành | Dùng trong trò chơi |
|---|---|---|---|
| Tây | Đình làng | **Nhà chính của Nông Dân**: ván trắng, cửa chớp xanh, ống khói gạch, hiên rộng đi vào được | Hiên là chỗ nấp có mái. Mốc cao của phía tây |
| Tây | Cổng làng | **Cổng trại bằng gỗ**, biển treo, hoa hồng leo | Lối vào khu nhà chính |
| Tây | Ao sen | **Ao vịt**: cầu gỗ ngắn, thuyền chèo, liễu rủ, cỏ nến, bông súng | Vịt, ngỗng bơi và lặn |
| Tây | Cây đa | **Cây sồi già** có xích đu lốp xe | Bóng râm, chỗ thú tụ |
| Tây | Hai nhà tranh | **Nhà kính** và **nhà gỗ chứa củi** | Che tầm nhìn |
| Tây | Chuối, cau, chum, giếng đá | **Bụi cẩm tú cầu, dương cao, bình sữa nhôm, bơm nước tay** | Chỗ nấp nhỏ |
| Tây bắc | Rừng tre | **Rừng vân sam và bạch dương**, gốc cây cưa, nấm | Cành rủ sát đất che người đứng sau, như bụi tre hiện giờ |
| Bắc | Ruộng lúa nước | **Ruộng lúa mì** khô, vàng, có bù nhìn | Con nhỏ khuất nửa người, ngọn rung |
| Bắc | Silo, tháp nước, bao | Giữ | Mốc cao phía bắc |
| Đông bắc | Hướng dương | Giữ, làm lại lá | Chỗ nấp cao |
| Đông | Luống chè | **Luống oải hương** tím cạnh tổ ong | Luống thấp, màu riêng của phía đông |
| Đông nam | Bằng lăng | **Vườn phong** đỏ cam, xô hứng nhựa trên thân | Màu riêng của góc đông nam, đổi theo mùa |

### H5. Ngoài hàng rào

| Đang có | Đổi thành |
|---|---|
| Xóm mái ngói | **Thị trấn nhỏ**: nhà ván trắng, chuồng đỏ, một tháp chuông nhà thờ trắng làm mốc |
| Tre, cọ | Hàng dương chắn gió, phong, sồi |
| Núi đá vôi | Núi xanh lam thoải nhiều lớp |
| Ruộng nước | Lúa mì, ngô, đồng cỏ có tường đá thấp |
| Trâu | Bò sữa và cừu, chỉ đặt từ 26 m trở ra để không bị nhầm với thú trong sân |
| Cây rơm có cọc, thuyền tam bản | Cuộn cỏ khô tròn, xe ngựa kéo |
| Cò, diều | Én bay, ngỗng trời xếp chữ V, một khinh khí cầu |
| Dây điện, khói bếp, lúa đứng | Giữ |

### H6. Đẹp và chỉn chu hơn

1. Bốn mẫu cây trong sân thay cho một: táo, sồi, phong, vân sam. Mỗi mẫu xoay và đổi sắc.
2. Hoa dại và cỏ cao mọc thành đám ở góc tường, chân rào, mép nước. Giữa đồng để trống.
3. Tường đá và hàng cây chia khu, để người chơi biết mình đang ở đâu mà không cần bản đồ.
4. Ruộng ngoài rào ba màu xen nhau, có bờ và lối xe. Không đống rơm nào đứng hai lần trong một khung nhìn.
5. Năm góc nhìn "bưu thiếp" phải đẹp khi chụp: hiên nhà chính, ao vịt, rừng vân sam, ruộng lúa mì, chòi canh nhìn về thị trấn.

### H7. Các bước

| # | Việc | Xong khi |
|---|---|---|
| 1 | **Dọn.** Gỡ hết đồ phương Đông khỏi bản đồ, mẫu 3D, cảnh xa, tài liệu | Không còn mẫu nào trong danh sách cấm |
| 2 | **Sáu mẫu chính:** nhà chính, cổng trại, sồi, vân sam, lúa mì, phong | **Bạn xem ảnh và duyệt lần 1** |
| 3 | **Các mẫu còn lại**, ao vịt, oải hương, lá hướng dương, cảnh ngoài rào | Đủ bảng H4 và H5 |
| 4 | **Trang trí** theo H6 | Năm góc bưu thiếp đạt |
| 5 | **Lối chơi:** tăng đàn sân lớn từ 100 lên khoảng 120 con, mỗi khu mới có ít nhất hai việc vặt | Bot đấu từ 60 ván mỗi cỡ, Nông Dân thắng 35–65 % |
| 6 | **Kiểm tra:** test, chơi thử bằng trình duyệt, FPS, dung lượng, ghép với bốn mùa | Từ 110 FPS ở máy trên, tải lần đầu không quá 3,2 MB |
| 7 | **Bạn chơi thử bản đầy đủ và duyệt lần 2**, rồi mới merge | Bạn đồng ý |

### H8. Đã quyết

Đồ vật bốn mùa cũng chuyển sang phương Tây, phần đó làm trong đợt G. Ba cây nhiệt đới gần cổng (phượng mùa hè, gạo đỏ mùa xuân, bàng lá đỏ mùa đông) được thay khi ghép: mùa hè là anh đào sai quả, mùa xuân là mộc lan, mùa đông là thanh lương trà trĩu quả đỏ. Hoa sen thành hoa súng. Theo mùa, vân sam luôn xanh và chỉ bám chút sương ở ngọn, còn phong xanh non mùa xuân, đổi màu mùa thu, trụi lá mùa đông.

Loài trâu nước thành bò sữa: đổi hình, tên, biểu tượng và tiếng kêu, giữ nguyên luật, kích thước và tốc độ. Trong mã nguồn và tên file nó vẫn là `buffalo`, người chơi không thấy chỗ nào.

## 11. Đợt I: hai Nông Dân, ván Tay Không, bốc vai và bốc loài

Chủ dự án yêu cầu ngày 2/1/2027. **Chưa làm gì, chờ duyệt plan này.** Trước đây "tóm tận tay" nằm trong danh sách không làm vì sợ mất tấm ảnh. Nay làm, và ván Máy Ảnh giữ nguyên bên cạnh nên tấm ảnh vẫn còn.

Bổ sung cùng ngày: tối đa hai Nông Dân, thêm Nông Dân nữ, và ai làm Nông Dân hay súc vật đều do bốc thăm. Sau đó là góp ý của bạn và team sau khi chơi thử, xem I5. Phần góp ý làm trước, vì nó sửa bản đang chạy.

### I1. Bạn đã chọn

| Câu hỏi | Quyết định |
|---|---|
| Chọn loài | Chỉ đầu ván là ngẫu nhiên. Trong ván vẫn giữ `Q` để đổi sang loài tùy ý |
| Bị ôm trúng rồi có thoát được không? | Không. Trúng là bị bắt |
| Ôm nhầm thú thật | Mất một phần sức, hết sức là Nông Dân thua |
| Cutscene | Cả phòng cùng xem, ván tạm dừng |
| Khi nào có hai Nông Dân? | Từ 6 người. Bàn 2 tới 5 người vẫn một |
| Nông Dân nữ | Ván hai người luôn một nam một nữ. Ván một người thì bốc ngẫu nhiên. Mạnh như nhau, chỉ khác hình và tiếng |
| Hai Nông Dân nói chuyện | Bộ đàm, Kẻ Trốn đứng gần nghe lỏm được. Loa cho cả trại là phím riêng |
| Ai làm Nông Dân | Ngẫu nhiên hoàn toàn, mỗi ván bốc lại từ đầu |
| Tập một mình | Vẫn chọn được vai. Con thú và kiểu ván thì ngẫu nhiên |
| Cỡ sân | Giảm khoảng một phần ba, về đúng cỡ trước khi mở rộng |
| Hết giờ | Giữ luật: thanh chung chưa đầy thì phe trốn thua. Báo rõ hơn |
| Giờ chơi | 6 tới 10 phút theo số người |
| Một buổi | 4 ván, chủ sân đổi được |

### I2. Một ván Tay Không

Mỗi ván rút một trong hai kiểu: **Máy Ảnh** (như hiện tại) hoặc **Tay Không**. Cả phòng biết kiểu nào ngay khi vào chuẩn bị.

1. **Rình.** Giữ chuột phải: Nông Dân giơ hai tay, đi chậm còn một nửa, tiếng ủng chỉ nghe tới 5 m thay vì 14 m.
2. **Vồ.** Bấm chuột trái: lao tới 1,6 m rồi chụp lấy con gần tâm nhất trong tầm tay 1,2 m. Hụt thì loạng choạng 0,9 giây, không mất sức.
3. **Giãy.** Con nào bị ôm cũng giãy đành đạch đúng 1,5 giây. Thú thật và người chơi giãy y hệt nhau, nên chưa ai biết kết quả.
4. **Lộ ra.**
   - *Thú thật:* nó đánh trả, Nông Dân ngã ngồi, choáng 6 giây, mất một phần sức. Cả phòng thấy tại chỗ, ván không dừng.
   - *Người chơi:* cutscene, rồi người đó thành hồn ma như hiện tại.

| Luật | Ván Máy Ảnh | Ván Tay Không |
|---|---|---|
| Tầm bắt | 10 m, ngắm 0,45 giây | khoảng 2,8 m tính cả cú lao |
| Số lần được nhầm | 3 tới 8 kiểu phim | 3 tới 8 phần sức |
| Nhầm | kẹt phim 6 giây | choáng 6 giây |
| Số người phải bắt, việc nhà nông, giờ, điểm | như nhau | như nhau |
| Ảnh cả nhà (`G`) | có | không có, vì không có máy ảnh |
| Thóc, xe đạp, chòi canh, hai máy bẫy | có | có, không vồ được khi đang ở trên xe hay chòi |
| Thẻ Vả Một Phát | hết kẹt phim | hết choáng |
| Thẻ Dị Ứng Rơm | bụi chắn ảnh | bụi chặn cú vồ, Nông Dân hắt xì |
| Nơ Đỏ, Còi Tan Ca, Vọng Tiếng, Kéo Bầy | như cũ | như cũ |

Chỗ leo cao nhất hiện nay là thùng gỗ 1,5 m, nên tay với tới hết. Chỉ lúc ở trong hang hoặc đang bị đĩa bay hút mới không bắt được.

**Rút kiểu ván:** mỗi kiểu một nửa, không quá hai ván liền cùng kiểu. Hai lượt đấu đôi luôn cùng kiểu, và ván bị hủy được chơi lại đúng kiểu cũ. Chủ sân ghim được một kiểu trên bảng nội quy, như ghim mùa.

### I3. Bốc vai và bốc loài

Áp dụng cho cả hai kiểu ván. Đầu ván mỗi người lật hai lá: lá đầu là **Nông Dân** hay **súc vật**, lá sau là con gì.

**Bốc vai.** Mỗi ván bốc lại từ đầu, ai cũng có cơ hội như nhau, không nhớ ván trước. Hiện tại game chỉ bốc trong những người ít làm Nông Dân nhất. Đổi luật này kéo theo bốn chỗ:

- **Độ dài một buổi.** "Đi hết một vòng trại" hiện kết thúc khi ai cũng đã làm Nông Dân một lần. Luật đó không dùng được nữa. Thay bằng số ván cố định: 4 ván, đủ bốn mùa. Chủ sân chọn được 2, 4, 6 hay 8 ván trên bảng nội quy. Đổi tên thành "Một ngày ở trại".
- **Điểm.** Số lần làm Nông Dân không còn đều nhau, nên điểm trung bình mỗi ván của hai vai phải bằng nhau. Bot sẽ đo rồi chỉnh.
- **Hai người đấu đôi.** Lượt đầu bốc ngẫu nhiên, lượt sau đổi vai như hiện tại. Đấu đôi so ai bắt nhanh hơn, nên mỗi người phải làm Nông Dân đúng một lần.
- **Bàn có bot.** Nông Dân đầu tiên luôn là người thật, Nông Dân thứ hai bốc trong tất cả, kể cả bot. Nếu chỉ bốc trong người thật thì hai người chơi với bốn bot sẽ mãi mãi là hai Nông Dân. Một người chơi với bot thì nửa này nửa kia.

**Bốc loài.** Bỏ bảng mười con ở đầu ván. Thay vào đó mười tấm thẻ xáo lên rồi dừng ở con của bạn, khoảng 2 giây.

- **Không ai bị kẹt.** Nếu bốc hoàn toàn ngẫu nhiên thì 25 tới 43 % số lần sẽ ra con không làm được việc nào trong danh sách. Vì vậy chỉ bốc trong những con làm được ít nhất một việc của bạn.
- **Không lặp.** Không ra lại con của ván trước.
- **`Q` khóa tới lúc bắt đầu săn.** Nếu không, ai cũng đổi ngay trong 15 giây chuẩn bị và việc bốc thành vô nghĩa. Đổi lúc đang săn thì có tiếng và bụi vàng như hiện tại.
- Ở sảnh vẫn đổi loài tự do.

### I4. Hai Nông Dân

| Người | Nông Dân | Kẻ Trốn | Cần bắt | Phim hoặc sức của cả phe |
|---:|---:|---:|---:|---:|
| 2 tới 5 | 1 | 1 tới 4 | như nay | như nay |
| 6 | 2 | 4 | 2 | 6 |
| 7 | 2 | 5 | 3 | 7 |
| 8 | 2 | 6 | 3 | 8 |

Đây là con số khởi đầu, giữ theo số người ở bàn như hiện tại. Bước 11 sẽ chỉnh bằng bot.

- **Chung:** phim hoặc sức, số người cần bắt, thắng thua. Một người phí thì cả hai chịu. Làm chung để không ai hết phần mình rồi ngồi chơi không.
- **Riêng:** thẻ, thóc, lúc kẹt phim hay choáng. Một người đang choáng thì người kia vẫn đi bắt.
- **Cùng vồ một con:** ai tới trước thì được, người kia hụt.
- **Vồ trúng đồng đội:** hai người cùng ngã, không mất sức.
- **Thấy nhau:** tên và hướng của đồng đội hiện ở mép màn hình.
- **Rớt mạng:** một người rớt thì người kia chơi tiếp, sân không dừng. Cả hai cùng rớt thì sân mới đứng lại như hiện tại.

**Nói chuyện ở ván hai Nông Dân**

| Phím | Ai nghe |
|---|---|
| Giữ `V`: bộ đàm | Đồng đội, hồn ma, và Kẻ Trốn nào đang ở trong 8 m quanh người nói |
| Giữ `B`: loa | Cả trại |

Máy chủ quyết định ai nghe được, nên trình duyệt của người đứng xa không nhận gì. Ván một Nông Dân giữ nguyên: `V` là loa.

**Nông Dân nữ.** Cùng chiều cao tầm mắt, tốc độ, tầm với và chỗ va chạm với người nam. Kiểu nông trại phương Tây: khăn rằn buộc đầu, tóc bím, áo ca rô xắn tay, quần yếm, ủng cao su. Dáng và màu phải khác hẳn người nam để nhìn từ xa là biết ai. Hai người dùng chung bộ xương, nên mọi cử động và cutscene làm một lần là chạy cho cả hai.

### I5. Sửa theo buổi chơi thử

Các con số "nay" đo ngày 2/1/2027 bằng ván mô phỏng, ở bàn 5 và bàn 8 người.

| Góp ý | Nay | Sẽ thành |
|---|---|---|
| Nông trại quá rộng | 120 × 92 m ở bàn 6 tới 8 người, 85 × 69 m ở bàn 3 tới 5 người | 96 × 76 m và 76 × 60 m. Sân hai người giữ nguyên |
| Thú dồn vào giữa, có thức ăn là lao tới | Chỗ đông nhất có 23 tới 26 con trong vòng 5 m. Gần như lúc nào cũng có một đám từ 15 con | Bỏ xe thóc. Chỉ bỏ xe thôi đã còn 9 tới 11 con |
| Xe thóc chen vào lúc ban đêm | Cứ 15 giây một hồi chuông. Sự kiện nào cũng bị xe chạy ngang, không trừ cái nào | Không còn xe chạy |
| Không xong việc thì thua | Đã là luật, nhưng khó nhận ra | Giữ luật, báo rõ |
| Hai Nông Dân khi 6 tới 8 người | Chưa có | Xem I4 |
| Ván 6 tới 10 phút | Khoảng 4 phút | 6 tới 10 phút |
| Sự kiện quá gần nhau | Yên được 16 giây giữa hai sự kiện | Yên 45 tới 60 giây |
| Sự kiện đè lên nhau | Xe thóc đè lên tất cả. Mưa rào mùa xuân cũng trùng với một phần sự kiện | Một lịch chung, mỗi lúc một chuyện |

**Bỏ xe thóc.** Hai chiếc xe, chuông và thóc rơi dọc đường bỏ hẳn. Sự kiện **Lật Xe Thóc** vẫn còn, vì mỗi ván nhiều nhất một lần, nhưng đổi chỗ: lật ở một góc bất kỳ của trại chứ không ở đường giữa sân.

**Giãn đàn thú**

- **Mỗi đống thức ăn chỉ gọi tối đa 8 con.** Con khác thấy đông thì bỏ qua. Áp dụng cho cả thóc Nông Dân rải và Lật Xe Thóc.
- **Chia nhà theo khu.** Kể cả khi không có xe, khu giữa vẫn đông gấp 1,8 lần phần diện tích của nó. Mức mới là không khu nào quá 1,5 lần.
- **Đói chậm hơn.** Bụng réo sau 70 giây thay vì 40, rồi cứ 15 giây một lần thay vì 10. Nếu giữ như cũ thì ván 10 phút phải ăn 15 bữa.
- **Bớt thú theo sân.** Khởi điểm: 60, 66, 72 con ở bàn 3, 4, 5 người và 80, 85, 90 con ở bàn 6, 7, 8 người. Nay là 70 tới 84 và 100 tới 120.

**Một lịch chung cho mọi chuyện**

- Mười sự kiện, mưa rào, ngỗng trời và trò quậy xếp chung một hàng. Chuyện này xong và yên 45 tới 60 giây rồi mới tới chuyện kế.
- Chuyện đầu tiên tới sau khoảng 40 giây thay vì 25.
- Ván 6 phút có khoảng 5 chuyện, ván 10 phút khoảng 9. Bộ bài có mười sự kiện nên không cái nào lặp lại trong một ván.
- Đang chiếu cutscene hay sân đang dừng thì lịch cũng dừng.
- Đồ nghề và thẻ của người chơi không nằm trong lịch, vì người chơi tự chọn lúc dùng.

**Giờ chơi và số việc**

| Người | Giờ săn | Việc mỗi người | Đủ, trên tổng |
|---:|---:|---:|---:|
| 2 | 6 phút | 4 | 4 trên 4 |
| 3 | 7 phút | 5 | 7 trên 10 |
| 4 | 7 phút | 5 | 10 trên 15 |
| 5 | 8 phút | 5 | 15 trên 20 |
| 6 | 9 phút | 6 | 18 trên 24 |
| 7 | 9 phút | 6 | 22 trên 30 |
| 8 | 10 phút | 7 | 30 trên 42 |

Từ 6 người đã tính hai Nông Dân. Tới khi có Nông Dân thứ hai thì giữ cùng tỉ lệ. Không danh sách nào có hai việc cùng loại.

**Báo hết giờ.** Còn 2 phút và còn 1 phút thì dải chữ của phe trốn ghi: "Còn 1 phút, thiếu 4 việc". 30 giây cuối đồng hồ đổi màu và có tiếng tích tắc. Màn kết quả ghi rõ: "Hết giờ, còn thiếu 4 việc. Phe trốn thua." Nông Dân chỉ thấy đồng hồ, thanh việc của họ vẫn trễ 10 giây như nay.

**Thu nhỏ sân.** Nhà chính, ao vịt và một ruộng lúa mì dời vào trong rào, vì chúng có tác dụng trong lúc chơi. Rừng vân sam, hoa hướng dương, oải hương và vườn phong thành cảnh ngoài rào: vẫn thấy, không tới được. Sân nhỏ lại chỉ còn 7 luống cà rốt và 4 chỗ lặn, đủ cho hai người và một người, nên phải thêm chỗ cho hai việc này.

### I6. Cutscene

Dài khoảng 5 giây, dựng bằng cảnh 3D thật ngay tại chỗ bị bắt. Cả phòng bấm `Space` thì bỏ qua. Mọi cutscene có cùng một trò chung, lấy từ tên game: **cái đuôi giả tuột ra trong tay Nông Dân**.

| Giây | Cảnh |
|---|---|
| 0 tới 0,8 | Đứng hình. Hai bên nhìn nhau |
| 0,8 tới 3,2 | Trò riêng của loài, bảng dưới |
| 3,2 tới 4,2 | Đuôi tuột ra. Cả hai nhìn cái đuôi, rồi nhìn nhau |
| 4,2 tới 5 | Bảng gỗ rơi xuống: "**Tí**, khai là con heo". Hồn ma bay lên |

| Loài | Trò riêng |
|---|---|
| Gà | Lông nổ tung như gối vỡ. Còn lại con gà trụi mặc quần đùi chấm bi, đứng che ngực |
| Vịt | Bị bóp thì kêu chút chít như vịt cao su. Nông Dân bóp thêm hai cái cho chắc |
| Heo | Trơn như xà phòng. Tuột lên trời ba lần, lần cuối rơi gọn vào lòng |
| Dê | Bình thản nhai mũ rơm, rồi tay áo, rồi cái yếm của Nông Dân |
| Ngỗng | Cổ dài ra, quấn quanh Nông Dân hai vòng rồi tự thắt nơ |
| Cừu | Bộ lông tuột ra như áo len. Cừu trụi run cầm cập |
| Bò | Nông Dân nhấc mãi không nổi. Bò chán quá, bế luôn Nông Dân lên |
| Chó | Liếm mặt Nông Dân tới ướt sũng, rồi tự ngậm dây dắt đưa cho |
| Mèo | Kéo mãi không hết, dài ra như bột nhão |
| Thỏ | Bị lôi ra từ mũ rơm như ảo thuật. Nông Dân cúi chào, không ai vỗ tay |

Bốn cảnh kết thay nhau: hồn ma có cánh, xe cút kít chở đi, đóng dấu lên trán, chụp ảnh căn cước cạnh thước đo. Mười loài nhân bốn cảnh kết là 40 tổ hợp, mỗi ván nhiều nhất ba lần. Nông Dân nào bắt được thì người đó lên hình.

**Ôm nhầm** cũng có trò ngắn tại chỗ: gà, vịt, ngỗng tát cánh; dê, cừu, bò đá hậu; heo húc ngã ngồi; chó liếm; mèo giật mũ; thỏ đạp bụng rồi vọt đi.

Không dùng dê ngất và chó giả chết, vì đó là nét riêng của game khác.

### I7. Làm thế nào

- **Máy chủ** rút kiểu ván và quyết định trúng hay nhầm, trình duyệt chỉ diễn lại. Dùng lại phần tua ngược thời gian của máy ảnh để mạng chậm vẫn vồ trúng thứ mình thấy.
- **Giữ bí mật:** trong 1,5 giây giãy, không gói tin nào được nói đó là người. Có kiểm thử riêng cho việc này.
- **Tạm dừng** dùng lại cơ chế có sẵn khi Nông Dân rớt mạng: đồng hồ, bụng đói, mưa và sự kiện đều đứng lại. Việc đang làm dở không mất tiến độ. Hết cutscene có 1,5 giây để trở lại.
- **Hai người bắt trúng cùng lúc** thì hai cutscene chiếu nối nhau. Người đang giãy dở được giữ nguyên trong lúc chiếu.
- **Hai Nông Dân trong code:** luật chơi, màn hình, bot, phần đoán trước chuyển động và tiếng nói hiện đều viết cho đúng một Nông Dân, ở khoảng 20 file. Đây là phần việc nặng nhất của đợt này, nên làm trước ván Tay Không.
- **Góc máy:** thử nhiều góc quanh chỗ bắt và chọn góc không bị tường hay cây che. Không có góc nào thì hạ một tấm màn bố làm phông.
- **Cử động mới** dựng bằng Blender như các đợt trước: Nông Dân rình, vồ, ôm, ngã, đứng dậy; mười loài mỗi loài một kiểu giãy và một trò. File cutscene tải sau màn hình đầu, không làm chậm lúc mở game.
- **Ảnh cuối ván** vẫn có: lúc giãy mạnh nhất được chụp lại từ bên ngoài, vào dải ảnh như cũ.
- **Bot** phải học vồ, học tránh vồ, và học chia sân với đồng đội, nếu không thì không cân bằng được và chế độ tập một mình cũng hỏng.
- **Lời văn:** khoảng 50 câu mỗi ngôn ngữ đang nói về ảnh, phim, máy. Mỗi câu cần thêm một bản cho ván Tay Không.

### I8. Các bước

Bước 1 tới 4 sửa bản đang chạy và được phát hành ngay khi xong, không chờ phần còn lại.

| # | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 1 | **Bỏ xe thóc, một lịch chung**, giới hạn số con mỗi đống thức ăn | M | 1.000 ván mô phỏng không có hai chuyện nào trùng nhau hay cách nhau dưới 45 giây. Đám đông nhất trung bình không quá 10 con |
| 2 | **Thu nhỏ sân, giãn đàn** | L | Không khu nào đông quá 1,5 lần phần diện tích của nó. **Bạn xem ảnh sân mới từ trên cao rồi mới phát hành** |
| 3 | **Ván 6 tới 10 phút:** số việc, cơn đói, báo hết giờ | M | Bot chơi hết giờ ở mọi cỡ bàn. Ai thua vì hết giờ cũng đọc được vì sao |
| 4 | **Bốc vai và bốc loài**, 4 ván một buổi, chỉnh điểm | M | Ai cũng có cơ hội như nhau. Không ai nhận con vô dụng. Điểm trung bình hai vai lệch không quá 1 mỗi ván |
| 5 | **Đo mốc mới.** Cân bằng của ván Máy Ảnh, 400 ván mỗi ô. Thay cho lần đo còn nợ từ đợt H, vì sân, giờ và đàn đều đã đổi | S | Nông Dân thắng 35–65 %. Hai mùa lệch nhau không quá 10 điểm |
| 6 | **Hai Nông Dân:** luật, bộ đàm, bot. Tạm dùng người nam, hai màu áo | L | Bàn 6 tới 8 người chơi được trọn ván. Người đứng xa không nhận gói tiếng nào của bộ đàm |
| 7 | **Luật Tay Không** và bot, chưa có hình đẹp | L | Chơi được trọn ván, không lộ bí mật |
| 8 | **Cử động:** rình, vồ, giãy, ngã, và một cutscene mẫu là con heo | L | **Bạn xem clip, phác thảo Nông Dân nữ và phác thảo chín loài còn lại, duyệt lần 1** |
| 9 | **Nông Dân nữ, chín cutscene còn lại**, bốn cảnh kết, tiếng động | L | Đủ bảng I6 với cả hai Nông Dân. Máy quay không bị che ở mọi chỗ trên bản đồ |
| 10 | **Chữ và màn hình:** thanh sức, đồng đội, bộ đàm, hướng dẫn, kết quả, bảng nội quy, hai ngôn ngữ | M | Không chỗ nào còn nói "ảnh" trong ván Tay Không, hay nói như chỉ có một Nông Dân trong ván hai người |
| 11 | **Cân bằng** hai kiểu ván, bốn mùa, mọi cỡ bàn | M | Nông Dân thắng 35–65 %. Hai kiểu lệch nhau không quá 10 điểm ở cùng cỡ bàn |
| 12 | **Kiểm tra** rồi **bạn chơi thử và duyệt lần 2** | M | Từ 110 FPS ở máy trên, tải lần đầu không quá 3,2 MB (nay 2,70). Bạn đồng ý rồi mới merge |

### I9. Điều còn chưa biết

1. **Nông Dân có yếu đi không?** Phải tới gần thay vì đứng cách 10 m, và mèo, chó, thỏ chạy nhanh hơn Nông Dân. Nhưng chạy trốn cũng là tự lộ. Bot sẽ trả lời ở bước 11. Chỗ chỉnh đầu tiên là cú lao và số sức, không phải số việc.
2. **Ván có bị ngắt quá nhiều không?** Nhiều nhất ba lần 5 giây ở bàn 7 và 8 người. Nếu thấy dài thì từ lần thứ hai trong ván rút còn 3 giây.
3. **Cười được bao lâu?** 40 tổ hợp vẫn sẽ quen. Cảnh kết thêm sau thì rẻ, trò của loài thì đắt.
4. **Có người không bao giờ được làm Nông Dân?** Bốc hoàn toàn ngẫu nhiên thì có. Trong một buổi 4 ván, khả năng một người không được lần nào là 20, 32 và 41 % ở bàn 3, 4 và 5 người, rồi 20, 26 và 32 % ở bàn 6, 7 và 8 người. Nếu nhóm bạn thấy chán thì đổi sang ngẫu nhiên nhưng chia đều là một sửa đổi nhỏ.
5. **Hai Nông Dân có quá mạnh không?** Chưa biết. Có thêm một người đi bắt, nhưng bớt một Kẻ Trốn và hai người xài chung phim hoặc sức. Đã thử bot ngày 2/1/2027 nhưng mỗi cỡ bàn chỉ được vài ván, quá ít để kết luận. Bước 11 đo lại đàng hoàng.
6. **Ván dài có còn căng không?** Sân nhỏ hơn, giờ dài hơn và ít thú hơn đều có lợi cho Nông Dân. Nhiều việc hơn cũng vậy. Bước 5 đo, và nếu lệch thì chỉnh số việc cần đủ trước, rồi mới tới số thú.
7. **Bỏ xe thóc thì Kẻ Trốn mất gì?** Mất đám đông để lẫn vào và mất vật chắn biết chạy. Nếu phe trốn yếu hẳn đi thì thêm chỗ núp, không đưa xe trở lại.

## 12. Những thứ vẫn không lấy

| Thứ | Lý do |
|---|---|
| Họp và bỏ phiếu kiểu Among Us | Chỉ có một người đi bắt, không có ai để tranh cãi |
| Voice to nhỏ theo khoảng cách | Chỉ đích danh con nào là người |
| Gom mọi loài về các điểm hẹn cùng lúc, dê ngất, chó giả chết, máy cày nổ | Là nét riêng của game kia |

## 13. Rủi ro lớn nhất

1. **Máy yếu.** 107 con thú gần gấp ba hiện tại. Thử tải ở A6 cho câu trả lời trước khi tốn công vẽ loài mới.
2. **Quá nhiều thứ phải nhớ.** 10 loài, 12 việc và 10 sự kiện là nhiều với người mới. Ván đầu của mỗi nhóm chỉ có năm sự kiện dễ nhất, nhìn sân là biết phải làm gì.
3. **Cân bằng làm lại từ đầu.** Các số đo thắng thua cũ không còn đúng. Bot phải học việc vặt, loài mới và sự kiện, nếu không chế độ tập một mình cũng hỏng.
4. **Bí mật.** Việc vặt, voice, bóng ma và ping đều có thể vô tình làm lộ ai là người. Mỗi thứ cần kiểm thử riêng.

**Mức đạt khi phát hành:** mỗi phe thắng 35–65 % ở mọi số người, đo ít nhất 150 ván bot mỗi hàng; quan sát kỹ thắng hơn hẳn chụp bừa; trốn im một chỗ gần như không thắng; các kiểm thử hiện có vẫn đạt.

## 14. Đã quyết

| Câu hỏi | Quyết định |
|---|---|
| Hết giờ thì ai thắng? | Nông Dân, kể từ đợt D |
| Voice chạy ở đâu? | Trên cụm của bạn, qua máy chủ game |
| "Nói là phải kêu" | Bật sẵn, chủ phòng tắt được |
| Sáu loài mới | Ngỗng, cừu, trâu, chó, mèo, thỏ |

## 15. Bạn bổ sung ở đây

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

**Bốn mùa**, đọc ngày 2/1/2027. Chỉ ghi các nguồn đã mở ra đọc:
1. [PUBG: than phiền mỏi mắt vì tuyết trắng và cách chỉnh](https://www.pubg.com/en-asia/news/1357)
2. [Project Winter: người chơi dùng chính dấu chân để đổ tội cho người khác](https://wccftech.com/review/project-winter-paranoia-keep-you-warm/)
3. [Hunt: Showdown: mưa che tiếng chân cho cả hai bên](https://huntshowdown.com/news/behind-the-storm-technical-design-of-thundershower-in-hunt-showdown)
4. [Don't Starve Together: chủ phòng chọn mùa](https://dontstarve.wiki.gg/wiki/World_Customization/Don't_Starve_Together)
5. [Company of Heroes 2: bão tuyết ngẫu nhiên và tuyết sâu bị ghét](https://www.coh2.org/topic/41297/title/post/402254)
6. [Tạp chí Khoa học ĐHSP Hà Nội: số ngày sương muối ở Sơn La trong 40 năm](https://vjol.info.vn/DHSPHN/article/download/83331/71777/)
7. [Đại Đoàn Kết: áo ấm cho trâu bò khi dưới 12 °C](https://daidoanket.vn/nhung-ngay-gia-ret-10174915.html)
8. [VTC News: 12 mùa hoa ở Hà Nội](https://vtcnews.vn/12-mua-hoa-ruc-ro-o-ha-noi-ar899990.html)
9. [RSPCA: thỏ mùa đông hay chạy nhảy hơn](https://www.rspca.org.uk/adviceandwelfare/pets/rabbits/winter)
