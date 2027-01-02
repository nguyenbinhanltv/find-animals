# Lộ Đuôi! (Barnyard Alibis): đặc tả trò chơi

**Tiếng Việt** · [English](GAME_SPECS.en.md)

[Chơi trên trình duyệt máy tính](https://find-animals.alandev.io.vn) · 2–8 người bạn · phòng riêng · 1 nông trại, ba cỡ · 4 mùa · 10 loài · tiếng Việt và tiếng Anh

Cập nhật ngày 2/1/2027: đủ tám đợt A tới H của plan, giao thức mạng số 7. Bản này tả trò chơi đúng như mã nguồn đang chạy, không phải như dự định. Dự định và lý do nằm ở [UPGRADE_PLAN.md](UPGRADE_PLAN.md). Số đo ở [PLAYTEST.md](PLAYTEST.md), cách đưa lên máy chủ ở [DEPLOY.md](DEPLOY.md), mẫu 3D ở [ART.md](ART.md). Ba file đó viết bằng tiếng Anh.

**Ý chính.** Một người làm Nông Dân, cầm máy ảnh. Mỗi người còn lại là một con thú, lẫn giữa tối đa 120 con thú thật, trong một nông trại có hồ nước, ruộng ngô và chợ phiên. Mỗi Kẻ Trốn có một danh sách việc nhà nông riêng, toàn những việc thú thật cũng hay làm. Phe trốn thắng khi làm xong đủ số việc. Nông Dân phải chụp trúng đủ kẻ giả dạng trước lúc đó. Chụp trật thì kẹt phim và mất một kiểu. Con thú nào không chịu ăn thì bụng réo to.

## 1. Diễn biến một ván

| Giai đoạn | Dài | Có gì |
|---|---|---|
| Sảnh | không giới hạn | Ai cũng là một con thú chạy quanh sân, có bảng tên, đổi loài thoải mái. Có 34 con thú máy cho vui. Chưa ai bị chụp. Chủ sân bấm bắt đầu. |
| Tải | tối đa 12 giây | Xong ngay khi mọi người đang có mạng đã tải xong. |
| Chuẩn bị | 15 giây | Kẻ Trốn xem danh sách việc và chọn loài trong 5 giây, không kịp thì trại chọn giùm một con làm được việc đầu tiên. Ai cũng bắt đầu cạnh những con cùng loài, đi lại, diễn và đổi lốt được ngay. Chưa bắt tay vào việc được, nên đây là lúc tìm đường tới chỗ việc đầu tiên. Nông Dân đợi trong phòng rửa ảnh và không nhận được gì từ ngoài sân. |
| Săn | 220 tới 255 giây, mùa xuân thêm 30 giây | Xem bảng bên dưới. |
| Kết quả | không giới hạn | Tấm ảnh của ván hiện tối đa 8 giây (ai cũng bỏ qua được phần của mình), rồi tới biên bản. |

Trong phòng rửa ảnh, Nông Dân chỉ biết: đồng hồ, mùa, số Kẻ Trốn, số việc, số ảnh cần chụp trúng, số phim, đang ở vòng thứ mấy, hai thẻ của mình, và ai đang ở trong phòng.

**Ai thắng.**

| Phe thắng | Khi nào |
|---|---|
| Kẻ Trốn, cả phe, tính luôn người đã bị chụp | Thanh việc đầy, hoặc Nông Dân hết phim |
| Nông Dân | Chụp trúng đủ số người, hết giờ, hoặc mọi Kẻ Trốn đã bỏ về |

Vì vậy ngồi im không phải là cách thắng.

- **Thanh việc.** Từ ba người trở lên, thanh đầy trước khi mọi danh sách xong, để một danh sách xui không làm hỏng cả buổi. Ván hai người thì Kẻ Trốn phải làm hết danh sách. Tắt sự kiện thì bàn từ năm người phải làm thêm một hoặc hai việc, vì có nhiều thời gian hơn.
- **Phim.** Chỉ ảnh trật và ảnh cả nhà mới tốn phim. Ảnh cả nhà không bao giờ lấy mất kiểu cuối cùng.
- **Bỏ về giữa chừng.** Người bỏ về không tính là một ảnh, kể cả khi đã bị chụp trước đó. Việc họ làm xong vẫn nằm trên thanh, việc chưa xong thì thôi không tính nữa. Nông Dân không bao giờ cần nhiều ảnh hơn số Kẻ Trốn còn lại.

| Người chơi | Kẻ Trốn | Việc mỗi người | Đủ, trên tổng | Đủ khi tắt sự kiện | Ảnh cần | Phim | Thú thật | Giờ săn | Sân |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 2 | 1 | 3 | 3 trên 3 | 3 | 1 | 3 | 50 | 220 giây | nhỏ |
| 3 | 2 | 3 | 4 trên 6 | 4 | 1 | 3 | 70 | 220 giây | vừa |
| 4 | 3 | 3 | 6 trên 9 | 6 | 1 | 4 | 77 | 240 giây | vừa |
| 5 | 4 | 3 | 9 trên 12 | 10 | 2 | 5 | 84 | 240 giây | vừa |
| 6 | 5 | 3 | 11 trên 15 | 12 | 2 | 6 | 100 | 250 giây | lớn |
| 7 | 6 | 3 | 13 trên 18 | 15 | 3 | 7 | 110 | 250 giây | lớn |
| 8 | 7 | 3 | 15 trên 21 | 17 | 3 | 8 | 120 | 255 giây | lớn |

**Ai làm Nông Dân.** Bốc ngẫu nhiên trong những người ít làm Nông Dân nhất, và không trúng một người hai lần liền nếu còn người khác tới lượt. Có từ hai người thật trở lên thì bot luôn đi trốn. Ai chơi một mình với bot thì làm Nông Dân trước, sau đó người và bot thay phiên.

**Hai người: đấu đôi.** Hai lượt, đổi vai. Ai bắt được nhanh hơn thì thắng. Bắt được một lần ăn đứt không bắt được. Nông Dân thắng chỉ nhờ hết giờ thì xếp sau mọi lần bắt được, trước Nông Dân bị thua. Hai lượt cùng thua, hoặc cùng thời gian, là hòa.

**Sau một tấm chụp trúng.** Kẻ Trốn bị nêu tên cho cả phòng rồi thành hồn ma: không ai thấy, vẫn giữ danh sách việc cũ.

- **Bay.** 7 m/giây, giữ `Shift` thì 12 m/giây.
- **Làm việc.** Ma làm được mọi việc mà khỏi cần mặc lông, tốc độ bằng nửa, và vẫn phải kéo khi bị kẹt. Việc của ma để lại dấu vết y như thường. Ma khỏi lăn bùn và khỏi gom cừu: ở những chỗ còn lại của hai việc này, ma giữ `E` 5 giây mỗi chỗ.
- **Bình phẩm.** Sáu kiểu, phím `1` tới `6`. Chỉ các hồn ma khác thấy.

**Kết quả.** Phe nào thắng và vì sao (ảnh, hết giờ, việc, phim, hay mọi người đã về), thanh việc tới đâu, ai bị chụp, lúc nào và đang là con gì, ai trót lọt và đang là con gì, bấm bao nhiêu tấm và trật mấy tấm. Ván hai người có thêm tình hình đấu đôi. Một tấm ảnh được dựng lại bằng 3D, có ghi tên:

1. tấm trật có nhiều Kẻ Trốn lọt vào khung nhất, ghi tên tất cả;
2. không có thì lần chụp trúng cuối cùng, chỉ ghi tên người bị bắt;
3. không có nữa thì ảnh chân dung một người trót lọt.

**Dải ảnh trong ngày.** Bên dưới có tối đa sáu tấm nhỏ xếp theo thứ tự: ảnh của Nông Dân, ảnh cả nhà, và ảnh máy bẫy, nhưng ảnh máy bẫy chỉ có mặt khi tình cờ dính Kẻ Trốn. Tối đa hai chỗ được dành cho ảnh máy bẫy, nhiều hơn nếu Nông Dân chụp ít. Trong ảnh trật, ảnh máy bẫy và ảnh cả nhà, mọi Kẻ Trốn không bị ai để ý đều được khoanh và ghi tên. Trong ảnh trúng thì chỉ khoanh người bị bắt. Ảnh xem lớn, chép và lưu được. Ảnh vẽ ngay trong trình duyệt và không rời khỏi đó.

**Đi hết một vòng trại.** Từ ba người trở lên, một cuộc chơi kéo dài tới khi mỗi người ở bàn đã làm Nông Dân một lần. Điểm cộng dồn. Ván bị hủy thì chơi lại, không ai mất điểm. Người mới vào cũng có lượt. Nếu chỉ còn hai người, hai người đó chơi tiếp tới lúc trao giải chứ không chuyển sang đấu đôi. Bot ngồi ghế trống và cũng có điểm, nhưng không bao giờ tới lượt: hai người cộng với bot thì cuộc chơi có hai ván. Một người với bot thì chơi từng ván lẻ.

| Được điểm vì | Điểm |
|---|---:|
| Nông Dân: mỗi Kẻ Trốn bị chụp | 2 |
| Nông Dân: thắng nhờ ảnh / thắng nhờ hết giờ hoặc mọi người đã về | 4 / 2 |
| Kẻ Trốn: mỗi việc của mình làm xong | 1 |
| Kẻ Trốn: không bị chụp | 2 |
| Kẻ Trốn: phe trốn thắng | 3 |

Hết vòng cuối là lễ trao giải, có điểm của mọi người trong một bảng. Ai nhiều điểm nhất thì nhất trại, bằng điểm thì đồng hạng nhất. Chủ sân tắt phần này được để chơi từng ván lẻ.

**Giải tếu.** Sau mỗi ván, trừ đấu đôi, trao tối đa ba giải. Hết cuộc chơi thì giải tính cho cả cuộc. Không ai nhận hai giải, và bằng nhau thì không ai được. Giải sau mỗi ván chỉ dành cho Kẻ Trốn.

| Giải | Cho người nhiều nhất về | Ít nhất |
|---|---|---:|
| Vai Phụ Xuất Sắc | số ảnh trật mình lọt vào mà không ai hay | 1 |
| Nhân Viên Kiểu Mẫu | số việc làm xong | 2 |
| Tủ Đồ Di Động | số lần đổi lốt | 3 |
| Loa Phường | số tiếng kêu | 5 |
| Vận Động Viên Làng | số mét đã đi | 150 |
| Tượng Đài Xã | số giây đứng im liền một mạch | 15 |
| Cái Bụng Biết Nói | số lần bụng réo | 2 |

**Chơi tiếp.** Hết 8 giây của tấm ảnh là chủ sân mở được ván kế. Nếu mọi khách đã sẵn sàng mà chủ sân không làm gì, ván tự bắt đầu sau 10 giây nữa. Chủ sân cũng đưa cả bàn về sảnh được. Làm vậy là cuộc "đi hết một vòng trại" chấm dứt và mất điểm. Chỉ đấu đôi được nhớ: lượt về vẫn còn đó. Ở sảnh, cạnh mỗi tên có số ván người đó đã thắng, ở phe nào cũng tính.

## 2. Điều khiển và di chuyển

| Phím | Kẻ Trốn | Nông Dân |
|---|---|---|
| `WASD` hoặc mũi tên | đi, theo hướng máy quay | như bên trái |
| `Shift` | chạy | chạy, trừ lúc đang ngắm |
| Chuột | ngó quanh. Con thú chỉ xoay theo khi đang đi | ngó quanh |
| `1` `2` | hai trò của loài | |
| `3` | kêu | |
| Giữ `Q` | vòng chọn loài: kéo chuột tới một con, thả ra là đổi lốt. Thả ở giữa thì thôi | |
| `E` | giữ ở đúng chỗ: làm việc. Bị kẹt thì `A` hoặc `D` | rải thóc |
| `R` | | lên xuống xe đạp, leo chòi canh, xoay máy bẫy lại cho ngay |
| Chuột phải | | giữ để ngắm; trên chòi canh là ống nhòm |
| Chuột trái | | chụp, khi đã lấy nét |
| `F` | thẻ, mỗi ván một lần. Vọng Tiếng: giữ để ngắm, thả ra để dùng. Trước giờ săn: đổi sang thẻ kia | như bên trái |
| `G` | | ảnh cả nhà |
| `4` `5` | chọn trò quậy, khi được mời chọn một trong hai | |
| `V` | nói | bắc loa nói |
| `Tab` | giữ để xem đường truyền | như bên trái |
| `Esc` | lấy lại chuột. Ván vẫn chạy | như bên trái |

- **Lúc chuẩn bị.** Bấm chuột, hoặc phím `1` tới `9` và `0`, để chọn loài. Ở đó và trên vòng chọn đều có dấu cho biết loài nào làm được việc của bạn.
- **Hồn ma.** `WASD` và `Shift` để bay, `E` để làm việc, `1` tới `6` để bình phẩm. Lúc được mời chọn trò quậy thì `4` và `5` dùng để chọn trò.

Kẻ Trốn nhìn từ sau lưng con thú. Nông Dân nhìn bằng mắt mình, thấy hai tay và máy ảnh. Trong ván thì chuột bị giữ lại trong game, với Kẻ Trốn là từ lúc chọn loài xong. Ở sảnh chuột tự do cho tới khi bấm vào sân hoặc mở vòng chọn.

### Các loài

| | Đi / chạy, m/giây | Bán kính, m | `1` | `2` | `3` | Chỉ loài này |
|---|---|---:|---|---|---|---|
| Gà | 1,45 / 4,1 | 0,20 | **Mổ** | Bới | Cục tác | chui lọt lỗ ở vài hàng rào |
| Vịt | 1,3 / 3,3, bơi 2,35, bơi nhanh 2,7 | 0,23 | Rỉa lông | **Mò tôm** | Cạp cạp | biết bơi |
| Heo | 1,35 / 4,5 | 0,40 | **Ủi đất** | Lăn bùn | Ụt ịt | trượt khi hãm lại, và lấm bùn 45 giây sau khi lăn trong hố bùn |
| Dê | 1,65 / 4,7 | 0,36 | **Nhai** | Nhảy | Be be | nhảy lên những chỗ thấp |
| Ngỗng | 1,35 / 3,6, bơi 2,6, bơi nhanh 3,0 | 0,26 | Xì | **Rỉa cỏ** | Quàng quạc | biết bơi |
| Cừu | 1,4 / 4,2 | 0,38 | **Gặm cỏ** | Rũ lông | Be hé hé | gom được bầy cừu bằng `E`. Tiếng kêu ở phím `3` không gom được |
| Bò | 1,15 / 3,6 | 0,62 | **Nhai lại** | Nằm bùn | Ụm bò | no lâu gấp 1,5 lần, che được con khác phía sau, có lấm bùn |
| Chó | 1,7 / 5,0 | 0,30 | **Ăn** | Chổng mông | Gâu gâu | ngậm đồ trong miệng |
| Mèo | 1,5 / 5,2 | 0,20 | **Liếm** | Rửa mặt, hoặc nhảy lên | Meo | leo cao hơn dê, chui lọt lỗ rào, ngậm đồ, no lâu gấp 1,4 lần |
| Thỏ | 1,5 / 5,6 | 0,19 | **Gặm** | Ngó quanh, hoặc chui hang | Giậm chân | xuống một hang, lên ở hang cặp với nó, chui lọt lỗ rào |

Chữ đậm là trò ăn. Mỗi lần ăn mất 1,6 tới 2,4 giây.

- **Leo trèo.** Dê lên được kiện rơm lẻ, lốp xe, gốc cây, tường đá, bao bột và mũi máy cày, nhảy từ xa tối đa 2,1 m. Mèo lên được tất cả những chỗ đó, thêm thùng gỗ, chồng kiện rơm, đống củi và thùng sữa.
- **Hang.** Chui hang mất 2 giây, bắt đầu khi cách miệng hang không quá 1 m. Trong đó có 1,2 giây không ai thấy hay chụp được con thỏ.
- **Ngậm đồ.** Chó và mèo nhặt que dưới gốc cây bằng cách giữ `E` 1 giây, rồi ngậm 30 tới 60 giây.

Con nào cũng di chuyển bằng cùng một hàm, dù bên trong là người, thú máy hay bot. Nên những tật sau áp dụng cho tất cả:

- Mũi hướng đâu thì đi tới đó. Tăng tốc, hãm lại và quay đầu theo nhịp của từng loài.
- Muốn diễn trò thì phải đứng hẳn lại, và con thú tự dừng giùm bạn. Chạy là trò đang diễn bị cắt ngang, con thú giật mình.
- Đứng yên quá 0,6 giây rồi chạy vọt thì khựng 0,25 giây trước đã. Đang ngồi mà đứng dậy cũng mất 0,25 giây, nhưng không khựng.
- Đứng yên 8 giây thì ngồi xuống.
- Mỗi con có một trong bốn bộ lông, to nhỏ từ 93 tới 108 %.

Nông Dân đi hướng nào cũng được, không có những tật này.

### Đổi lốt

Đổi lốt mất 0,8 giây, đứng tại chỗ. Trong 0,4 giây tiếp theo, con thú vừa đổi đã đi và chạy được, chỉ chưa diễn trò được. Lần đổi kế tiếp phải cách lúc bắt đầu lần trước 12 giây. Mỗi lần đổi để lại một chùm bụi vàng và một tiếng kêu lai hai loài, vang xa khoảng 17 m.

Vòng chọn nói trước vì sao không đổi được:

- đang là loài đó rồi, hoặc lần đổi trước chưa quá 12 giây;
- đang nhảy dở, đang ở trong hang, hoặc đang bị đĩa bay hút;
- chỗ quá chật. Đang đứng trên đồ vật thì chỉ loài biết leo mới hiện ra được: dê và mèo đổi qua lại được trên những chỗ thấp như kiện rơm, ngoài ra thì không;
- đang ở dưới nước mà loài mới không biết bơi. Vịt và ngỗng đổi qua lại được khi đang bơi.

Đổi lốt xong là hết lấm bùn. Đồ đang ngậm thì rơi, trừ khi chó đổi thành mèo hay ngược lại, và chìa khóa bị rơi sẽ về lại móc cũ. Đang ăn, đang diễn hay đang ngồi đều đổi được, trò dở dang bị cắt ngang.

## 3. Đói và ăn

Con nào cũng có bụng, người và thú máy như nhau. Giờ săn bắt đầu thì bụng tính lại từ đầu. Thú máy được lệch ngẫu nhiên tới 12 giây để khỏi réo cùng lúc.

| Kể từ bữa cuối | Bò | Mèo | Chuyện gì |
|---|---:|---:|---|
| 35 giây | 52,5 giây | 49 giây | Cảnh báo riêng trên màn hình Kẻ Trốn |
| 40 giây | 60 giây | 56 giây | Bụng réo. Ai trong khoảng 15 m đều nghe được tiếng từ đâu |
| cứ thêm 10 giây | 15 giây | 14 giây | Réo nữa |

Đổi lốt không làm no. Thời gian vẫn chạy tiếp và tính theo sức ăn của loài mới, nên con bò nhịn 50 giây mà đổi thành gà là réo ngay.

Một bữa được tính khi làm trọn trò ăn ở chỗ có đồ ăn hợp với loài đó **và không phải chỗ vừa ăn lần trước**. Gần đồ ăn thì phím ăn sáng lên, hoặc báo "Chỗ cũ rồi". Game chỉ nhớ đúng một chỗ, là chỗ bạn vừa ăn xong, kể cả khi đã đổi lốt, nên hai chỗ cạnh nhau là đủ. Đồ ăn không bao giờ hết.

| Đồ ăn | Cho loài |
|---|---|
| Máng, thóc rải, thóc rơi từ xe | mọi loài trừ mèo |
| Khay cho gà | gà, vịt, ngỗng, thỏ |
| Cỏ | gà, dê, ngỗng, cừu, bò, thỏ |
| Đất | gà, heo |
| Rơm | dê, cừu, bò, thỏ |
| Luống rau | heo, dê, thỏ |
| Tô | chó, mèo |
| Nước | vịt |

Sân nhỏ có 33 chỗ ăn, sân vừa 84, sân lớn 136. Chỉ những chỗ đó mới tính, không phải cứ có cỏ có nước là ăn được: đám cỏ ba lá có hoa trắng nhỏ, khoảnh đất trơ, rơm vãi, còn vịt thì bờ nước, dòng suối và các xô nước. Phải đứng trong vòng 1 tới 2 m. Mèo có ít chỗ nhất, 4, 7 và 12 tô, rồi tới chó với 7, 13 và 22 chỗ. Thỏ nhiều nhất, 17, 51 và 82 chỗ.

## 4. Việc nhà nông

Mỗi người có ba việc, không ai khác thấy. Mũi tên trên danh sách chỉ hướng và khoảng cách. Vòng vàng trên đất đánh dấu chỗ làm, nhưng chỉ trong 45 m và chỉ khi bạn đang là loài làm được việc đó. Không thì danh sách ghi loài nào làm được. Danh sách nào cũng cần ít nhất hai loài, nên ai cũng phải đổi lốt, mà đổi lốt thì có tiếng.

**Cách làm.** Tới đúng chỗ, đúng loài, giữ `E`. Con thú làm một động tác mà thú thật ở đó cũng hay làm. Tầm nhìn hẹp lại. Mỗi bước bị kẹt tối đa ba lần, hay gặp nhất ở việc gặm dây và kéo xe, không bao giờ kẹt khi đứng gác hay kéo chuông. Kẹt thì giữ `A` hoặc `D` theo màn hình trong 0,2 giây. Buông tay là mất phần đang làm của bước này, không mất các bước đã xong.

| Việc | Loài | Một bước mất, không tính lúc kẹt | Để lại gì |
|---|---|---|---|
| Đẻ trứng vào ổ | gà, vịt, ngỗng | 5 giây | một quả trứng ấm |
| Nhổ trộm cà rốt ở ba luống | heo, dê, thỏ | 3 giây mỗi luống | lỗ trên luống |
| Gặm dây cổng | dê, thỏ | 6 giây | sợi dây sờn |
| Xô cọc rào | heo, dê, bò | 5 giây | cây cọc nghiêng |
| Tha chìa khóa từ hiên nhà kho phía tây ra cổng chính, khoảng 40 m | chó, mèo | 2 giây + đường đi + 3 giây | ổ khóa đã mở. Chìa khóa thấy rõ trong miệng |
| Lặn mò đồ ở ba chỗ dưới hồ, sân lớn thì có thể ở ao vịt | vịt, ngỗng | 3 giây mỗi chỗ | bong bóng |
| Hóa trang bùn: lăn bùn rồi qua ba điểm trước khi bùn khô | heo, bò | tổng cộng 45 giây | vệt bùn |
| Đứng gác trên cao | dê, mèo | 8 giây | không có gì, nhưng ai cũng thấy |
| Dẫn bầy cừu: gọi ba con, dắt tới biển hẹn | cừu | 2,5 giây + đường đi | cả bầy đã dời chỗ |
| Đào hang | heo, chó, thỏ | 2 × 5 giây | một ụ đất, rồi một cái hang thỏ dùng được |
| Kéo xe rơm chắn ngang đường | bò | 6 giây | chiếc xe nằm chỗ khác, chắn cả đường đi lẫn tầm nhìn |
| Hai chuông một lúc: hai người kéo lệch nhau dưới 3 giây | loài nào cũng được, từ 3 người | 1,2 giây | cả trại nghe |

- **Ván hai người** chỉ có chín trong mười hai việc: sân nhỏ không có chìa khóa, xe rơm và hai cái chuông.
- **Bùn.** Bấm `2` trong hố bùn, rồi chỉ cần đi ngang qua ba điểm.
- **Cừu.** Lúc giữ `E` để gọi phải có ít nhất ba con cừu khác trong 9 m. Tối đa bốn con sẽ theo bạn 45 giây. Tới biển hẹn cùng ba con là xong việc. Lâu quá thì gọi lại. Đổi lốt giữa đường là chúng bỏ đi.
- **Đứng gác.** Không riêng chỗ đánh dấu: kiện rơm lẻ, chồng lốp xe hay mũi máy cày nào cũng tính, với mèo thì thêm thùng gỗ. Gốc cây, tường đá, bao bột, chồng kiện rơm, đống củi và thùng sữa thì không tính.
- **Chuông.** Khoảng hai phần ba số ván có việc này, luôn nằm trong danh sách của hai người. Hai chuông cách nhau 87 m. Nếu những người trốn khác đã bỏ về hết thì một chuông là đủ.
- **Không đụng nhau.** Không có hai người bị gửi tới cùng một ổ, luống, dây, cọc, chỗ lặn hay chỗ đào. Chỉ chìa khóa, hố bùn, xe rơm và biển hẹn có thể nằm trong nhiều danh sách.
- **Làm cảnh.** Con nào đúng loài cũng làm được dù việc đó không có trong danh sách. Dấu vết để lại y hệt nhưng không được tính, và màn hình báo trước điều đó. Riêng ở hiên nhà kho thì chỉ có cây que, không có chìa khóa.
- **Làm việc có tiếng.** Gặm, đào và xô nghe được tới khoảng 9 m, lúc xong việc nghe tới khoảng 14 tới 17 m, chiếc xe lăn nghe tới 25 m.

**Thú thật cũng làm.** Chúng đẻ trứng, tựa cọc, đào đất. Khoảng một phần năm tới một phần tư số dấu vết là của chúng, nên dấu vết là gợi ý mạnh mà chưa phải bằng chứng. Chìa khóa là ngoại lệ duy nhất: chó mèo thật tới đó chỉ lấy que, nên chìa khóa trong miệng, chìa khóa biến mất hay ổ khóa mở luôn là do Kẻ Trốn.

**Thanh việc.** Ai cũng thấy thanh chung nhích lên ngay, trừ Nông Dân. Bản của Nông Dân cứ 10 giây mới cập nhật một lần, để lúc thanh nhảy không chỉ thẳng vào con nào. Không ai được báo người nào vừa làm gì.

## 5. Xe thóc

Có hai xe chạy hai tuyến, sân nhỏ chỉ có một. Xe thứ nhất đi từ chuồng lớn ngang giữa sân tới giếng, xe thứ hai đi dọc bờ đông của hồ. Hai tuyến chỉ dài khoảng 23 và 20 m, sân nào cũng vậy; phần rìa trại không có xe.

Chuông xe thứ nhất reo lúc 8 giây sau khi bắt đầu săn rồi cứ 30 giây một lần, xe thứ hai trễ hơn 15 giây. Sau đó xe chạy một chiều mất 13 giây, lần sau chạy ngược lại. Xe chắn cả đường đi lẫn tầm nhìn. Mỗi chuyến đổ thóc ba lần. Mỗi đống nằm 21 tới 25 giây, loài nào cũng ăn được trừ mèo.

- **Chuông reo.** Đa số con trong vòng 19 m tính từ giữa tuyến sẽ để ý và kéo lại đó. Vịt đi hàng một. Dê hay leo kiện rơm đứng coi. Thỏ đa số đứng im. Con nào đang nằm thì hơn một nửa nằm luôn. Mèo không quan tâm.
- **Chuông gọi được bao nhiêu con.** Một hồi chuông có tác dụng với khoảng nửa đàn ở sân nhỏ, một phần tư tới một phần ba ở sân vừa, và chừng một phần sáu ở sân lớn. Con nào ở xa hơn thì cứ sống như trước.
- **Đổ thóc.** Đa số con trong 12 m tới ăn. Gà thì thường chạy ào tới.

Không con nào bắt buộc phải tới, nhưng ở gần tuyến xe mà không thèm ngó lên thì nổi bật.

## 6. Mười sự kiện

Trong game, sự kiện mang tên "Chuyện trong ngày". Cái đầu tiên tới sau khoảng 25 giây, rồi cứ 28 tới 35 giây một lần, rút từ bộ bài: sự kiện nào cũng ra một lần rồi mới có sự kiện lặp lại. Không sự kiện nào bắt đầu trong 12 giây cuối, nên ván chạy hết giờ có sáu tới tám sự kiện, mùa xuân từ sáu người trở lên thỉnh thoảng có chín, không bao giờ đủ mười. Loa báo cho mọi người nghe. Đa số thú thật biết phải làm gì, mỗi loài một kiểu, và vài con không bao giờ làm. Lỡ một lần là gợi ý, chưa phải bằng chứng. Ván đầu tiên của một bàn chỉ có năm sự kiện dễ hiểu: Đĩa Bay, Gió Lớn, Vòi Nước, Cơm Khét, Lật Xe Thóc.

**Dải chữ trên cùng** nói trong một dòng loài của bạn nên làm gì bây giờ, còn mấy giây, và biển hẹn, đống thóc hay vòi nước gần nhất nằm hướng nào. Lúc Gió Lớn nó chỉ hướng gió, lúc Nhạc Đồng Quê nó chỉ nhịp. Dải chữ của Nông Dân nói nên để ý điều gì.

| Sự kiện | Dài | Có gì | Kẻ Trốn nên |
|---|---:|---|---|
| **Ba Giờ Đúng** | 7 giây | Chuông gõ ba tiếng, rồi máy ảnh phơi sáng cả sân 1,5 giây. Ai nhúc nhích thì nhòe trong ảnh, cả phòng đều thấy | Đứng im từ tiếng thứ ba. Diễn trò, làm việc và đổi lốt đều tính là nhúc nhích, trừ trò đã bắt đầu từ trước |
| **Điểm Danh** | 18 giây | Loa gọi một loài ra biển hẹn. Hết giờ cả phòng nghe có bao nhiêu con không tới, không nói con nào | Nếu là loài đó thì có mặt trong vòng 6 m quanh biển |
| **Cúp Điện** | 20 giây | Trời tối. Kẻ Trốn thấy xa khoảng 20 m, Nông Dân 9 m và tới 24 m trong luồng đèn pin | Nằm xuống, hoặc tranh thủ làm việc |
| **Đĩa Bay** | 15 giây | 4 giây sau khi loa báo, nó hút con gần nhất bên dưới nếu có con nào trong 3,4 m, rồi thả xuống cách đó 12 tới 38 m ở giây 11,5 | Ngó lên, né hay không tùy bạn. Bị hút thì diễn tiếp ở chỗ mới |
| **Cáo Vô Sân** | 8 tới 36 giây, thường là 13 ở sân nhỏ, 17 ở sân vừa, 19 ở sân lớn | Chạy ngang càng nhiều thú nhỏ càng tốt. Con nào đứng lì trên đường nó thì xù lông | Con nhỏ thì chạy, con lớn áp lại và quay mặt về phía nó. Ngỗng đứng lại xì, chó rượt, mèo leo lên cao |
| **Nhạc Đồng Quê** | 17 giây | 100 nhịp một phút, bảy ô nhịp. Cả bầy nhún vào tiếng "một" | Nghe ô nhịp đầu, rồi cứ tới tiếng "một" thì bấm `2` hoặc `3`. Một tiếng chỉ mình bạn nghe cho biết trúng nhịp hay không |
| **Gió Lớn** | 12 giây | Chong chóng quay trước 3 giây rồi gió mới tới | Xoay lưng lại gió |
| **Vòi Nước** | 13 giây | Ba chỗ, nước phun xa 4,2 m quanh mỗi vòi | Vịt, ngỗng, heo, bò chạy vô. Mèo, gà, cừu, thỏ chạy ra |
| **Cơm Khét** | 14 giây | Cả sân đói cùng lúc. Hết giờ là bụng réo | Ăn |
| **Lật Xe Thóc** | 20 giây | Một đống thóc trên đường xe chạy, loài nào cũng ăn được trừ mèo. Nó còn nằm đó thêm 6 giây | Tới ăn, hoặc thừa lúc đông mà làm việc |

**Trò quậy.** Khi thanh việc tới một phần ba và hai phần ba, người vừa làm xong việc đó được mời chọn một trong hai sự kiện, có 12 giây, hồn ma cũng được. Không chọn thì trại chọn giùm một trong hai. Sự kiện đó nổ vào lượt kế tiếp chứ không nổ ngay: sự kiện trái giờ sẽ mách Nông Dân rằng có người vừa xong việc. Không ai được báo đó là người nào. Gần hết giờ thì không mời nữa.

## 7. Đồ nghề của Nông Dân

| Đồ nghề | Luật |
|---|---|
| Máy ảnh | Giữ chuột phải để ngắm. Giữ một con ở giữa khung 0,45 giây trong vòng 10 m rồi bấm. Chỉ tính con gần nhất. Tường, rơm, ngô, xe, đám bụi mù và con thú khác đều che được. Ngô và lúa mì nhìn xuyên được 1,5 m, nên ai đứng ở rìa vẫn bị chụp. Không có con nào trong nét thì máy không bấm và không mất gì. Đang ngắm thì đi chậm còn một nửa. |
| Chụp trúng | Máy dùng lại được sau 1,2 giây. |
| Chụp trật | Kẹt phim 6 giây và mất một kiểu. Còn kiểu cuối thì cả phòng được báo. Con thú oan nhìn trân trân vào ống kính 2,6 giây. Đa số thú thật trong 8 m chạy tản ra, số còn lại ngó lên. |
| Ảnh cả nhà | Phím `G`, 20 giây một lần, tốn một kiểu nhưng không bao giờ là kiểu cuối. Phải có ít nhất bốn con trong khung, trong vòng 15 m. Nông Dân được biết trong đó có mấy người, không biết là con nào. |
| Thóc | Ném xa tới 8 m, 15 giây một lần, nằm 12 giây. Đang ở trên xe đạp hay chòi canh thì không ném được, và tường với đống rơm chặn đường ném. Thú thật trong 8 m có thể tới. Gà ham nhất, mèo không bao giờ tới. |
| Xe đạp | 8 m/giây. Kêu lạch cạch, ai trong khoảng 30 m đều nghe. Ngồi trên xe không chụp được. Xuống xe ở đâu thì xe nằm đó. |
| Chòi canh | Đứng cạnh cổng. Từ trên đó nhìn vượt qua đầu đống rơm và ruộng ngô, có ống nhòm, nhưng không chụp được. |
| Máy bẫy | Hai máy gắn trên cọc, sân nào cũng một cái bên hồ và một cái phía tây cổng. Tấm đầu tiên lúc 10 giây sau khi bắt đầu săn, rồi hai máy thay phiên cứ 10 giây, nên mỗi máy 20 giây chụp một tấm mờ gửi cho Nông Dân. Máy nhìn xa 17 m. Đèn chớp nhận ra được trong khoảng 34 m. Con nào cũng xoay lệch được máy trong 1,5 giây, thú thật thỉnh thoảng cũng làm vậy; khi đó máy chỉ thấy trời cho tới khi Nông Dân xoay lại. |

Nông Dân đi 2,7 m/giây, chạy 4,9 m/giây. Tiếng ủng nghe được tới khoảng 14 m, chạy thì to hơn. Chó, mèo và thỏ nhanh hơn. Xuống nước thì chậm còn một nửa, nên loài biết bơi thoát được ở đó.

Mỗi tấm ảnh chụp riêng được cho mọi người trong ván xem ngay. Ảnh máy bẫy và ảnh cả nhà chỉ Nông Dân thấy. Tình cờ có Kẻ Trốn trong đó thì không ai được báo là ai. Hết ván, tấm trật có nhiều Kẻ Trốn nhất được chiếu lớn kèm tên, và dải ảnh ghi tên họ ở các tấm còn lại.

## 8. Thẻ

Mỗi người được chia hai thẻ của phe mình và giữ một. Đổi qua lại được cho tới lúc bắt đầu săn. Mỗi thẻ dùng một lần. Vọng Tiếng, Kéo Bầy, Vả Một Phát và Nơ Đỏ không bị mất nếu lúc đó không dùng được. Chủ sân chơi không thẻ cũng được.

| Phe | Thẻ | Tác dụng |
|---|---|---|
| Kẻ Trốn | Vọng Tiếng | Giả tiếng đổi lốt, cả tiếng kêu lẫn tiếng bụp, ở một điểm trong 12 m mà con thú của bạn nhìn thấy. Không có bụi vàng, nên Nông Dân đang nhìn đúng chỗ đó thì biết là giả. |
| Kẻ Trốn | Kéo Bầy | Tối đa bốn con thú thật gần nhất trong 18 m đi theo bạn 14 giây. Cùng loài trước, thiếu thì lấy loài khác không to hơn bạn. Bạn mà đổi lốt thì chừng một giây sau chúng bỏ đi. |
| Kẻ Trốn | Dị Ứng Rơm | Một đám bụi bán kính 2,1 m nằm lại chỗ bạn tung, chắn mọi tấm ảnh xuyên qua nó trong 2 giây. Tiếng hắt xì vang xa 22 m. |
| Nông Dân | Vả Một Phát | Hết kẹt phim ngay. |
| Nông Dân | Nơ Đỏ | Buộc nơ cho con thú trước mặt, xa tối đa 12 m, không dùng được khi đang trên xe đạp hay chòi canh. Ai cũng thấy nơ trong một phút, hoặc tới khi Kẻ Trốn đang đeo nó bị bắt. Chụp nhầm thú thật thì nơ vẫn còn. Con đeo nơ mà đổi lốt thì nơ rớt lại tại chỗ 6 giây. |
| Nông Dân | Còi Tan Ca | Một tiếng còi. Đa số thú thật trong 12 m chạy vài bước về phía chuồng lớn và nhìn cửa chuồng đó. Vài con lì thì không bao giờ nghe. |

## 9. Đàn thú

Thú máy chỉ bấm được những phím mà người chơi có. Mỗi con có sức lực, sức ăn, độ bám bầy và độ lập dị riêng, và mỗi loài có một tật.

| Loài | Thú thật hay làm gì |
|---|---|
| Gà | bới đất, chạy tới thóc |
| Vịt | đi hàng một, rỉa lông, bơi |
| Heo | lăn bùn, ủi đất |
| Dê | leo đống rơm rồi ngó quanh |
| Ngỗng | đi tới trước mặt Nông Dân mà xì |
| Cừu | cả ngày ở cạnh cừu khác |
| Bò | nhai, nằm bùn, làm gì cũng từ từ |
| Chó | chạy theo Nông Dân, vẫy đuôi, tha que |
| Mèo | ngủ ngoài nắng, mặc kệ gần hết mọi chuyện |
| Thỏ | nghe động là đứng im, chui hang |

- **Mỗi loài mấy con.** Ván nào cũng đủ mười loài, nhưng số con bốc lại từng ván: 3 tới 7 con mỗi loài khi chơi hai người, thường 5 tới 12 khi ba tới năm người, 8 tới 14 khi sáu tới tám người. Nên đếm đầu thú không chứng minh được gì.
- **Ngày thường.** Chúng gặm cỏ, đứng một chỗ một lúc rồi nằm, đi theo một con quen, có việc riêng, và dạo chơi. Chúng sống thành nhóm quanh những chỗ quen.
- **Những trò tưởng chỉ có người thật mới làm.** Chúng cũng đi vòng tròn, tự nhiên chạy, quay ngoắt, kêu ba tiếng liền, hoặc nhìn chằm chằm Nông Dân. Đó là cố ý, để hành vi lạ chỉ là gợi ý, không bao giờ là bằng chứng.
- **Phản ứng.** Chúng để ý tiếng chuông, thóc đổ, thóc rải, ảnh trật và tiếng còi sau một độ trễ ngẫu nhiên 0,1 tới 2 giây. Lần nào cũng có một phần không thèm để ý. Chỉ ảnh trật là không con nào làm ngơ.
- **Tìm đường.** Có bản đồ đường đi theo từng cỡ thân, cộng một lực đẩy nhẹ để các con không chồng lên nhau.

Thú máy không bao giờ đổi lốt. Chúng không chạy trốn Nông Dân, nhưng đa số né ra khi Nông Dân chạy hoặc đạp xe tới. Bò thì không né, còn ngỗng quay lại xì.

## 10. Nông trại

| | Nhỏ, 2 người | Vừa, 3 tới 5 | Lớn, 6 tới 8 |
|---|---|---|---|
| Kích thước | 48 × 38 m | 85 × 69 m | 120 × 92 m |
| Số cặp hang | 1 | 2 | 4 |
| Số cầu | 2 | 2 | 3 |
| Có những gì | cổng, giếng, đống rơm, hố bùn, **hồ nước và dòng suối**, **chòi canh** | thêm chuồng lớn, chuồng gà, vườn cây ăn trái, vườn rau, **cối xay gió**, đồng cỏ, hai **ruộng ngô** | thêm **chợ phiên**, **bãi máy cũ**, và mười một chỗ trong bảng dưới |

Tất cả là một nông trại kiểu New England: chuồng đỏ, nhà ván trắng, rào gỗ, tường đá thấp. Ít người thì phần ngoài được rào tạm lại.

| Hướng | Chỗ nào | Trong trò chơi |
|---|---|---|
| Tây | **Nhà chính của Nông Dân**, ván trắng, cửa chớp xanh, sau một cổng riêng có hoa hồng | Hiên mở, có mái. Là ngôi nhà cao nhất phía tây |
| Tây | **Ao vịt**, có cầu gỗ ngắn, thuyền chèo và cây liễu | Vịt và ngỗng bơi, lặn |
| Tây nam | **Sân sau**: nhà kính, nhà chứa củi, bụi cẩm tú cầu, hai luống cà rốt | Che tầm nhìn |
| Tây bắc | **Rừng vân sam** với bạch dương và gốc cây cưa | Cành rủ sát đất, che ai đứng sau. Không con nào đi xuyên qua được |
| Bắc | **Silo**, dưới chân có bao bột, thùng phuy và thùng gỗ, và **tháp nước** | Cột mốc |
| Bắc | **Ruộng lúa mì** sau bức tường đá | Con nhỏ khuất tới cổ, ngọn lúa rung |
| Bắc | **Bãi cỏ của ong** bên suối | Trống trải |
| Đông bắc | **Hoa hướng dương** | Che được mọi loài |
| Đông | **Oải hương** | Luống thấp |
| Đông | **Tổ ong và bao bột** bên cối xay | Đồ nhỏ để đứng sau |
| Đông nam | **Vườn phong**, có xô hứng nhựa cây | Bóng râm, và một màu riêng |

- **Dòng suối** cắt trại làm đôi từ rào bắc xuống rào nam. Loài không biết bơi chỉ qua được bằng cầu, trừ thỏ: sân nào cũng có một cặp hang nối hai bờ. Vịt và ngỗng thì bơi, Nông Dân lội qua với nửa tốc độ.
- **Ngô và lúa mì.** Không con nào vướng vào. Ngô che kín con ở trong, nhưng ngọn rung khi có con di chuyển. Cả hai đều nhìn xuyên được 1,5 m.
- **Tầm nhìn.** Gần như mọi vật đặc đều che tầm nhìn tới đúng chiều cao của nó. Hàng rào chặn thân nhưng không chặn máy ảnh. Vài hàng rào có lỗ cho gà, mèo và thỏ.
- **Ngoài hàng rào** không ai tới được: ruộng đồng, trại hàng xóm, một thị trấn có tháp chuông trắng, bò và cừu nhà người ta (không bao giờ gần hơn khoảng 30 m, để không ai lấy chúng làm bình phong), và một chiếc xe cỏ khô. Trừ mùa đông, còn có một đàn ngỗng và một khinh khí cầu lượn đằng xa, và chim én lượn quanh các mái nhà.

## 11. Bốn mùa

Ván nào cũng có một mùa: hè, thu, đông, xuân, rồi quay lại. Hai lượt của đấu đôi cùng một mùa, và ván bị hủy được chơi lại đúng mùa của nó. Sảnh đã cho xem mùa kế tiếp. Trên bảng nội quy, chủ sân ghim được một mùa. Mùa không bao giờ đổi giữa ván, và không dính gì tới lịch thật.

| | Hè | Thu | Đông | Xuân |
|---|---|---|---|---|
| Ánh sáng | giữa trưa, xanh đậm | chiều vàng | sáng sớm, xanh lam và có sương | dịu, xám và hồng |
| Cây cối | tán sẫm, một cây anh đào trĩu quả, hoa súng | cam, nâu đỏ và vàng, cúc và thạch thảo | cành trơ, một cây thanh lương trà quả đỏ, những hàng bắp cải mùa đông | hoa táo và hoa anh đào, một cây mộc lan, tulip và thủy tiên vàng |
| Người bày ra | cỏ khô phơi thành hàng, thùng hứng nước mưa, quầy nước chanh | bí ngô khắc mặt sáng đèn trong tối, bó lúa mì, ngô | bếp lửa nhỏ trong vòng đá, đèn bão, giá để cỏ khô | xe bán hoa, thùng tulip, ấm đồng treo trên bếp |
| Trong không khí | không có gì | lá rơi | sương lấp lánh | cánh hoa, mưa bụi |
| Nghe thấy | ve kêu, thỉnh thoảng nín bặt cùng lúc. Không có nghĩa gì | dế, lá khô, ngỗng trời bay qua | tiếng gió khẽ, bếp lửa gần nhất | tiếng nhỏ giọt, ếch |

Đồ người ta bày ra chỉ để ngắm: không ai vướng vào hay núp sau được. Chỉ bếp lửa mùa đông là có ý nghĩa với đàn thú. Sân nhỏ có 3 bếp, sân vừa 6, sân lớn 7.

**Mùa đổi luật thế nào**

| Mùa | Luật |
|---|---|
| Mọi mùa | Thú thật sống theo mùa. Những con biết mùa (khoảng hai phần ba, không bao giờ là tất cả) lúc rảnh sẽ tới những chỗ của mùa đó. Không bao giờ quá 44 % đàn cùng lúc. Ít nhất một phần năm mỗi loài không bao giờ quan tâm, và suốt ván vẫn là những con đó. Ngoài ra mọi thứ như ngày thường |
| Thu | **Đống lá**: 5 ở sân nhỏ, 13 ở sân vừa, 19 ở sân lớn. Gà, vịt, mèo và thỏ nằm giữa đống lá là mất hút. Chúng lún xuống nên không thò đầu lên trên. Nhìn xuyên vào lá được 0,65 m: từ 6 m không thấy ai, từ 1,5 m thấy hết, và ai nằm lệch thì lòi ra một bên. Có con nhúc nhích bên trong thì đống lá rung, bất kể là ai. Không con nào vướng vào đống lá |
| Thu | **Ngỗng trời** bay qua lần đầu sau 14 tới 40 giây, rồi cứ 42 tới 85 giây một lần, không bao giờ trùng lúc có sự kiện. Ai cũng nghe, và nhiều con trong đàn ngước lên |
| Đông | **Dấu chân**: chỗ nào đất trắng thì bước chân nào cũng để dấu 20 giây. Đồng cỏ thì trắng. Lối đi, sân, đất dưới gốc cây và dưới mái thì không. Dấu không cho biết hướng đi hay loài, người và thú để lại y như nhau. Con nào đứng lại một lúc cũng làm tan một khoảnh quanh mình, nên không đọc được chỗ đổi lốt từ mặt đất. Ủng của Nông Dân không làm tan gì, nên dừng lại xem dấu cũng không xóa mất dấu. Vọng Tiếng không để lại khoảnh tan trên sương, và điều đó có thể làm lộ trò giả. Rớt mạng vào lại thì dấu vẫn còn |
| Đông | **Tuyết Rơi** thay cho Vòi Nước trong các sự kiện: trong 12 giây, dấu cũ biến mất và dấu mới không giữ lại |
| Xuân | **Mưa rào**: cơn đầu sau 16 tới 40 giây, rồi cứ 100 tới 115 giây một cơn, không cơn nào bắt đầu trong 6 giây cuối. Ván chạy hết giờ thường có ba cơn, bàn hai hoặc ba người thì có khi chỉ hai. Sấm báo trước 3 giây, mưa 14 giây. Tiếng đổi lốt, bụng réo và bước chân chỉ vang xa bằng 60 %, với mọi người. Đa số những con ghét nước chạy tìm mái, gốc cây cũng tính là mái. Vịt, ngỗng, heo và bò ở ngoài, và khoảng một phần tám số con còn lại cũng vậy, suốt ván vẫn là những con đó. Dải chữ trên cùng báo cho Kẻ Trốn lúc nào chạy, lúc nào ở yên, và chỗ đang đứng có khô không. Mùa này không có Vòi Nước, và không cơn mưa nào bắt đầu trong lúc Ba Giờ Đúng, Điểm Danh hay Nhạc Đồng Quê, hoặc cách chúng dưới 4 giây. Còn ba sự kiện đó thì có thể bắt đầu khi trời đang mưa. Chạy trú mưa mất thời gian, nên giờ săn dài thêm 30 giây |

**Những con sống theo mùa thì tới đâu**, không bao giờ xa quá 24 m:

| Loài | Hè | Thu | Đông | Xuân |
|---|---|---|---|---|
| Gà | bóng râm, bụi cây, chuồng lớn | đống rơm, đống lá | chuồng lớn, đống rơm, bếp lửa | đất trơ |
| Vịt | hồ, bờ nước | đống rơm, đống lá, bờ nước | hồ, bờ nước | bờ nước, hồ |
| Heo | bùn, bóng râm, chuồng lớn | bóng râm, đống lá | chuồng lớn, đống rơm, bếp lửa | đất trơ, bùn |
| Dê | chỗ cao, bóng râm | đống lá, chỗ cao | chỗ cao, đống rơm | mái hiên, bóng râm |
| Ngỗng | bờ nước, hồ | bãi trống, đống lá | bờ nước | ổ, bờ nước |
| Cừu | bóng râm, chuồng lớn | bãi cỏ, tản ra xa nhau | đống rơm, góc sân, đứng sát nhau | bóng râm, mái hiên |
| Bò | bùn, bóng râm, bờ nước | đống rơm | bếp lửa, đống rơm | bãi cỏ, bùn |
| Chó | bóng râm, chuồng lớn, bụi cây | đống lá, bóng râm | bãi trống, bếp lửa | bãi trống, đất trơ |
| Mèo | giếng và cối xay, chuồng lớn, chỗ cao | nệm phơi nắng, đống lá, chỗ cao | bếp lửa, chuồng lớn | mái hiên, chuồng lớn, bóng râm |
| Thỏ | hang, bụi cây, bóng râm | luống rau, đống lá | đống rơm, bãi cỏ | bãi cỏ, luống rau |

Chủ sân tắt sự kiện trên bảng thì không có Tuyết Rơi, nhưng ngỗng trời và mưa rào vẫn có. Từng luật tắt riêng được trong `src/shared/season.ts`. Cảnh thì giữ nguyên.

## 12. Hình, tiếng và màn hình

- **Hình.** Đồ chơi gỗ vẽ tay dưới ánh sáng của từng mùa. Thú, Nông Dân, nhà cửa, cây và hầu hết đồ vật dựng bằng script Blender trong repo này. Hoa trên cành, cành trơ, bụi hoa, đống lá, chim, mặt đất và vài thứ nhỏ dựng bằng mã. Mọi thứ dùng màu đỉnh hoặc họa tiết tính ngay trong trình duyệt: không tải file ảnh nào.
- **Tiếng.** Tất cả tổng hợp bằng mã. Tiếng của thú, xe và Nông Dân đặt đúng vị trí trong không gian và nhỏ dần theo khoảng cách. Chuông xe và chuông trại thì ở đâu cũng nghe. Nhạc có ở màn hình đầu, sảnh và kết quả, còn trong ván chỉ có lúc Nhạc Đồng Quê.
- **Giữ kín.** Trong ván không ai mang tên. Gói tin trạng thái không nói con nào là người, mã số bị xáo trộn, và chỉ mình bạn được báo con nào là của bạn.
- **Màn hình đầu.** Gõ tên tối đa 16 ký tự hoặc để xúc xắc đặt giùm, chọn ngôn ngữ, rồi mở sân, vào sân bằng mã, hoặc tập một mình.
- **Cách chơi.** Một tờ năm trang: luật, sự kiện, việc nhà nông, mười con và bốn mùa. Mở được từ màn hình đầu, ở sảnh và lúc tạm dừng.
- **Cài đặt.** Ngôn ngữ (mặc định tiếng Việt), năm thanh âm lượng riêng, độ nhạy chuột, đảo chuột lên xuống, bớt rung, bớt chớp sáng, hiện hướng tiếng động (mặc định tắt), hiện ping và FPS, và chất lượng hình (tự động, nhẹ, vừa, đẹp). Bớt rung và bớt chớp sáng bật sẵn từ đầu nếu hệ điều hành đang đặt chế độ giảm chuyển động. Mức tự động bắt đầu ở đẹp và chỉ hạ xuống: khi dưới 48 hình mỗi giây, rồi khi dưới 36.
- **Lời văn.** Hai ngôn ngữ viết riêng chứ không dịch, mỗi bên có câu chú thích ảnh của mình.

## 13. Tập một mình

Cùng luật với ba bot, làm Nông Dân hoặc Kẻ Trốn, chạy ngay trong trình duyệt. Luôn là bàn bốn người: sân vừa, 77 con thú thật, 240 giây (mùa xuân 270 giây), không đấu đôi. Cả mười sự kiện có thể tới ngay từ ván đầu. Không có điểm, không có giải, và ván kế bắt đầu ngay được. Bạn giữ vai của mình tới khi bấm đổi vai.

Mỗi ván sang mùa kế tiếp, và trình duyệt nhớ đang ở mùa nào. Thêm `?season=winter` (hoặc `summer`, `autumn`, `spring`) vào cuối địa chỉ thì ván tập nào cũng ở mùa đó. Thẻ trình duyệt bị ẩn thì game tạm dừng. Bot Nông Dân chỉ nhận được những gì một người ngồi ghế đó nhận. Chơi với bạn bè thì chủ sân cho bot ngồi ghế trống được, xem phần 15.

## 14. Nói chuyện

Mọi người nói chuyện được ngay trong game. Tiếng đi qua máy chủ của mình và không ghi âm gì. Vào phòng mới thì mic luôn tắt tới khi bạn bật: **giữ `V`** hoặc **mở luôn**. Bấm `V` lần đầu là chọn "giữ `V`", và trình duyệt hỏi xin mic. "Mở luôn" chỉ gửi khi trình duyệt nhận ra bạn đang nói, và ngừng 0,4 giây sau khi bạn nói xong. Chủ sân tắt phần nói chuyện của cả phòng được trên bảng nội quy ở sảnh.

| Ai nói | Khi nào | Ai nghe |
|---|---|---|
| Bất cứ ai | Sảnh, tải, kết quả | Mọi người |
| Một Kẻ Trốn | Chuẩn bị và săn | Các Kẻ Trốn khác và hồn ma, không bao giờ là Nông Dân |
| Kẻ Trốn duy nhất của ván, như khi chơi hai người | Chuẩn bị và săn | Nông Dân cũng nghe |
| Nông Dân | Chuẩn bị và săn, chỉ khi giữ `V` | Mọi người, như nói loa |
| Hồn ma | Tới màn kết quả | Các hồn ma khác |
| Người đang chờ ván sau | Trong ván | Những người cùng chờ |

**Nói là kêu.** Chủ sân tắt được. Khi bạn nói, ở sảnh cũng như trong ván, con thú của bạn há miệng lầm bầm, nghe được trong 8 m. Mọi con khác thỉnh thoảng cũng lầm bầm, khoảng 20 giây một lần, kể cả con của người không bao giờ nói. Vì vậy một con đang lầm bầm không chứng minh được gì, nhưng đáng để ngó.

**Ai quyết định.** Máy chủ, cho từng 20 mili giây, dựa trên đúng các vai mà luật chơi dùng. Từ hai Kẻ Trốn trở lên, trình duyệt của Nông Dân không bao giờ nhận giọng của Kẻ Trốn, và không có gì cho nó biết là có người đang nói. Đường tiếng mở bằng mã bí mật của từng ghế, và cửa sổ mới thay cửa sổ cũ. Một giây tiếng nói là 50 gói. Không ai gửi được quá 60 gói mỗi giây trong thời gian dài, một lúc tối đa 150 gói.

**Tiếng đi thế nào.** Giọng nói có đường WebSocket riêng (`/voice`), nên tiếng bị nghẽn không bao giờ làm chậm trò chơi. Tiếng nén bằng Opus, một kênh, khoảng 24 kbit/giây, cắt thành đoạn 20 mili giây. Máy chủ chỉ chuyển tiếp, không giải nén.

**Trên màn hình.** Một dòng ở góc cho biết bạn có đang được nghe không, ai nghe, và ai đang nói. Ở sảnh, màn kết quả và lúc tạm dừng có một tờ với các nút bật tắt và âm lượng của từng người, từ tắt hẳn tới to gấp đôi. Chỉnh ở đó thì rời trang là quên. Ai kéo âm lượng tổng hoặc giọng bạn bè về 0 trong cài đặt là đóng luôn đường tiếng: không nghe ai và không ai nghe mình.

**Giới hạn.** Tiếng đi thành một dòng theo thứ tự. Mạng xấu thì tiếng tới trễ thêm tối đa khoảng một phần năm giây, và sau khi nghẽn thì phần cũ bị bỏ qua. Muốn nói phải dùng Chrome, Edge hoặc trình duyệt khác có phần nén tiếng, và trang phải có https. Người khác vẫn nghe được nếu trình duyệt của họ giải nén được.

## 15. Phòng và kết nối

Phòng nào cũng riêng tư, có mã bốn chữ cái và một link mời. Không có tài khoản, và ngoài một dòng không tên sau mỗi ván (xem "Máy chủ giữ gì") thì máy chủ không lưu gì. Một phòng chứa tám người, tính cả người đang chờ ván sau; bot không tính. Tên đã có người dùng thì được thêm một con số.

**Bảng nội quy cạnh cổng.** Bảng nằm ở sảnh và chỉ chủ sân viết được. Màn kết quả không có bảng: muốn đổi gì giữa hai ván thì chủ sân đưa cả bàn về sảnh.

| Trên bảng | Ở phòng mới |
|---|---|
| Chơi thẻ, sự kiện (trên bảng ghi "Chuyện trong ngày"), nói chuyện bằng mic, nói là kêu, đi hết một vòng trại | có |
| Mùa | xoay tua; hoặc ghim một mùa |
| Máy ngồi ghế trống, cho đủ | không; hoặc bốn, sáu hay tám |

Bot ngồi vào khi chủ sân bấm bắt đầu, rời đi khi về sảnh, và nhường chỗ cho người vào sau. Có bot thì một người cũng chơi được trong phòng.

**Phút đầu tiên.** Người mới gặp ba bài tập nhỏ ở sảnh: ăn, đổi lốt, làm một việc. Sảnh nào cũng hiện lại cho tới khi làm đủ cả ba mà chưa tải lại trang giữa chừng. Xong rồi thì trình duyệt đó không hiện nữa.

**Quay lại.** Rớt mạng thì trình duyệt tự nối lại, tải lại trang cũng được. Trong 30 giây bạn lấy lại đúng ghế, con thú, thẻ và số ván thắng. Quá 30 giây thì mất ghế.

Đóng thẻ trình duyệt thì máy chủ biết ngay. Đang trong ván mà đường truyền của một Kẻ Trốn im 2,5 giây thì con thú tự sống tiếp cho tới khi đường truyền có tín hiệu lại. Đường truyền nào im 9 giây thì bị cắt. Với Nông Dân mất tín hiệu, tới lúc đó sân mới đứng lại. Trình duyệt thì sau 4 giây không nghe gì từ máy chủ là bỏ và gọi lại.

| Chuyện gì xảy ra | Kết quả |
|---|---|
| Có người vào giữa ván hoặc lúc xem kết quả | Họ chờ ván sau. Họ thấy đồng hồ, danh sách người chơi, mã sân, bảng nội quy và mùa kế tiếp, nhưng không thấy chuyện gì đang diễn ra trên sân. |
| Một Kẻ Trốn rớt mạng | Con thú sống tiếp như mọi con khác và vẫn bị chụp được, 30 giây mỗi ván, cộng dồn mọi lần rớt. Hết 30 giây thì nó đứng yên. Nông Dân không được báo là có người rớt mạng. Nếu 30 giây không ai quay lại thì mất ghế: cả phòng được báo người đó đã về nhà, và không tính là một ảnh. |
| Nông Dân rớt mạng lúc đang săn | Sân và đồng hồ đứng lại, ai cũng thấy lý do, tối đa 30 giây mỗi ván. Nông Dân quay lại thì 1,5 giây sau chạy tiếp. Không ai quay lại thì hủy ván, cả bàn về sảnh. |
| Có người tự rời đi | Như trên, nhưng không có 30 giây chờ. |
| Có người chỉ chuyển sang thẻ trình duyệt hay cửa sổ khác | Họ vẫn giữ ghế. Con thú, hoặc Nông Dân, đứng yên, còn ván vẫn chạy. |
| Thẻ trình duyệt bị nhân đôi, một ghế mở hai nơi | Thẻ trình duyệt mới hơn lấy ghế, thẻ cũ về màn hình đầu. |
| Kẻ Trốn cuối cùng đi mất trước khi bắt đầu săn | Hủy ván. |
| Chủ sân rời đi hoặc rớt mạng | Người kế tiếp đang có mạng lên làm chủ sân ngay. Chủ sân cũ quay lại kịp thì nhận lại vai. |
| Một người ngồi một mình ở sảnh 30 phút | Phòng đóng. |
| Mọi người đã đi hết | Phòng đóng ngay, hoặc trong 30 giây sau khi người cuối rớt mạng. Mã sân hết dùng được. |
| Máy chủ được thay bằng bản mới | Các ván đang chạy được chơi cho xong, tối đa 5 phút, quá thì bị ngắt. Bàn đang ở sảnh sang máy chủ mới ngay, bàn đang xem kết quả thì 16 giây sau khi hết ván. Mã sân giữ nguyên, và thường vẫn chủ sân cũ. Số ván thắng, điểm, bảng nội quy và thứ tự mùa tính lại từ đầu. |
| Máy chủ sập | Mất hết các phòng. |

**Đường truyền tốt không?** Góc màn hình hiện thời gian đi về tới máy chủ và số hình mỗi giây. Tắt được trong cài đặt. Giữ `Tab` để xem thêm: độ lên xuống và số gói tới trễ. Có trục trặc quá 3 giây thì tự hiện một dòng cho biết do mạng hay do máy: trên 200 mili giây, trên 15 % gói tới trễ, hoặc dưới 28 hình mỗi giây. Ở sảnh ai cũng thấy số của nhau. Trong ván thì không, vì mạng xấu có thể làm lộ một Kẻ Trốn.

**Gửi những gì.** Con thú trong 16 m quanh bạn được gửi 20 lần mỗi giây, xa hơn thì 10 lần, còn con nào chỉ làm đúng điều đã đoán trước thì 4 lần. Con nào là người không ảnh hưởng gì tới chuyện này.

**Máy chủ giữ gì.** Mỗi ván chơi xong, máy chủ ghi một dòng không có tên, địa chỉ hay mã sân: ngày giờ, mùa, số người, phe nào thắng và vì sao, dài bao lâu, số ảnh cần, đã chụp và trật, phim, số việc xong, từng Kẻ Trốn bị chụp lúc nào và đang là con gì, người trót lọt đang là con gì, mọi người giữ những thẻ nào và có dùng không, mấy người bỏ về, mấy lần rớt mạng, và sân đã đứng lại bao lâu. Ván bị hủy và ván tập không ghi gì.

**Trình duyệt giữ gì.** Tên của bạn, cài đặt, ba bài tập đã xong chưa, và mùa của ván tập gần nhất. Cái ghế thì chỉ nhớ khi thẻ trình duyệt còn mở.

**Công nghệ.** TypeScript từ đầu tới cuối. Trình duyệt dùng Three.js và Web Audio, máy chủ dùng Node và WebSocket. Một tiến trình chạy mọi phòng ở 20 bước mỗi giây và quyết định tất cả. Trình duyệt gửi phím bấm và hướng nhìn, tự đoán trước chuyển động của con thú mình, và vẽ mọi con khác trễ khoảng 0,1 giây, mạng chập chờn thì tới 0,35 giây. Máy chủ xét một tấm ảnh theo đúng những gì Nông Dân đã thấy, lùi lại tối đa 0,4 giây.

**Giới hạn.**

| Cái gì | Giới hạn |
|---|---:|
| Số phòng mỗi tiến trình | mặc định 200, trang đang chạy là 20 |
| Số phòng một địa chỉ mở cùng lúc | một phần mười số đó, ít nhất là 3. Vậy trang đang chạy là 3 |
| Số kết nối của một địa chỉ (mỗi người hai: game và tiếng nói) | 64 |
| Số lần gõ sai mã từ một địa chỉ | 10 mỗi phút |
| Số phòng mới từ một địa chỉ | 20 mỗi phút |
| Số tin trên một đường truyền | 90 mỗi giây, kéo dài thì bị cắt |

## 16. Con số nằm ở đâu

| Muốn đổi | Sửa file |
|---|---|
| Độ dài các giai đoạn, số thú, đói, đổi lốt mất bao lâu và bao lâu mới đổi lại được, xe thóc, máy ảnh, thóc rải, thẻ, nối lại | `src/shared/constants.ts` |
| Tốc độ, kích thước và trò của từng loài, tốc độ Nông Dân | `src/shared/species.ts` |
| Các cỡ sân, đồ ăn, chỗ làm việc, tuyến xe, hang, đống lá (`LEAVES`) | `src/shared/map.ts` |
| Việc nhà nông: loài nào, bao lâu, kẹt ở đâu, danh sách chia thế nào | `src/shared/chores.ts` |
| Những thứ thay đổi trên sân (trứng, lỗ, cọc, xe rơm, xe đạp) | `src/shared/props.ts` |
| Cách di chuyển và đổi lốt | `src/shared/body.ts` |
| Nhìn sâu vào ngô và lúa mì được bao nhiêu | `src/shared/collide.ts` |
| Ảnh chụp, bữa ăn, tác dụng của thẻ | `src/shared/world.ts`, `src/shared/sight.ts` |
| Sự kiện: bao lâu, ở đâu, con nào phản ứng ra sao. Lúc nào có mưa rào và ngỗng trời | `src/shared/happenings.ts`, `src/shared/npc.ts` |
| Hành vi thú máy | `src/shared/npc.ts` |
| Mùa: thứ tự, luật nào có hiệu lực, mưa dài bao lâu, giờ cộng thêm mùa xuân | `src/shared/season.ts` |
| Mỗi loài thích ở đâu trong mùa nào | `src/shared/habits.ts` |
| Dấu chân: bao lâu, dày cỡ nào, khi nào tan | `src/shared/tracks.ts`. Chỗ nào đất trắng: `src/shared/frost.ts` |
| Màu của từng mùa | `src/client/scene/seasons.ts` |
| Đồ người ta bày ra theo mùa | `src/client/scene/season-props.ts` |
| Cảnh vật và chim chóc ngoài hàng rào | `src/client/scene/land.ts`, `src/client/scene/outland.ts`, `src/client/scene/life.ts` |
| Mẫu 3D | `blender/*.py`, rồi chạy `npm run assets`. Xem [ART.md](ART.md) |
| Bot | `src/shared/bots.ts` |
| Thứ tự các giai đoạn, đấu đôi, điểm, giải, kết quả, số bot khi tập | `src/shared/room.ts`. Con số 8 giây của tấm ảnh cuối nằm ở đây **và** trong `constants.ts` |
| Thẻ của mỗi phe, bảng nội quy lúc mới mở, bot ngồi tới mấy ghế | `src/shared/protocol.ts` |
| Số phòng, khi nào cắt đường truyền im, ngồi một mình được bao lâu, bản mới chờ ván đang chạy bao lâu | `src/server/index.ts` |
| Phím bấm | `src/client/game.ts`, `src/client/ui/hud.ts`, `src/client/ui/prep.ts` |
| Cài đặt lúc đầu | `src/client/ui/settings.ts` |
| Chữ trong game | `src/client/ui/i18n.ts`, `src/client/ui/captions.ts` |
| Ai nghe được ai, và chất lượng tiếng | `src/shared/voice.ts` |
| Tiếng động vang xa bao nhiêu | `src/client/audio/ranges.ts`. Máy chủ cũng tự cắt tiếng đổi lốt, bụng réo và hắt xì trong `src/shared/world.ts` |

Kiểm tra: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run test:rematch`. Đo đạc: `npm run balance`, `npm run perf`, `npm run loadtest`.

## 17. Chỗ còn thiếu

- **Năm đống lá không nhìn thấy được.** Mùa thu ở sân lớn, luật chơi có 19 đống nhưng trình duyệt chỉ vẽ 14 đống đầu. Năm đống còn lại vẫn che ai nằm trong đó. Giới hạn này là `HEAPS` trong `src/client/scene/leaves.ts`.
- **Sân nhỏ thiếu một luống cà rốt.** Luống đó nằm sát rào tạm nên bị dọn đi cùng những thứ khác ở đó, trong khi chỗ ăn và chỗ làm việc vẫn còn. Sân nhỏ có đúng ba luống, nên ai có việc trộm cà rốt ở đó cũng bị chỉ tới một chỗ trống trơn. Cây cọc của một máy bẫy cũng bị như vậy: đi xuyên qua được. Cả hai do đoạn cuối danh sách đồ vật trong `src/shared/map.ts`.
- **Chưa biết cân bằng giữa người với người.** Số ảnh và số phim rút ra từ các ván bot đấu bot, xem [PLAYTEST.md](PLAYTEST.md).
- **Gian lận.** Con thú giữ nguyên mã số khi đổi lốt, mà thú máy thì không bao giờ đổi lốt. Ai sửa bản game trên máy mình có thể dựa vào đó để nhận ra người chơi.
- **Chưa thử:** nghe âm thanh bằng tai, laptop tầm trung, trình duyệt khác ngoài Chromium, điện thoại, và một nhóm bạn thật.
- **Chưa có:** ghép người lạ, trò chuyện bằng chữ, cấp độ, mở khóa ngoại hình, nút cảm ứng, nông trại thứ hai, mời một người ra khỏi phòng.
