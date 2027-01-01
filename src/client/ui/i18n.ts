// All interface text. Vietnamese is the original; English is written alongside, not derived.
import type { Lang } from '../../shared/protocol.ts';
export { caption } from './captions.ts';

const VI = {
  game: 'Lộ Đuôi!',
  farmer: 'Nông Dân', hider: 'Kẻ Trốn',
  'sp.0': 'Gà', 'sp.1': 'Vịt', 'sp.2': 'Heo', 'sp.3': 'Dê', 'sp.4': 'Ngỗng', 'sp.5': 'Cừu', 'sp.6': 'Trâu', 'sp.7': 'Chó', 'sp.8': 'Mèo', 'sp.9': 'Thỏ',

  // title
  name: 'Tên ở trại', nameHint: 'Gõ tên vào đây', dice: 'Đặt tên giùm',
  host: 'Mở sân', hostSub: 'rủ cả hội vào phá',
  join: 'Vào sân', code: 'Mã sân', go: 'Vào',
  practice: 'Tập một mình',
  settings: 'Cài đặt', help: 'Cách chơi', lang: 'Ngôn ngữ',
  'err.noRoom': 'Không có sân nào mang mã này. Coi lại từng chữ thử.',
  'err.full': 'Sân chật cứng rồi. Tám mạng là hết chỗ.',
  'err.badName': 'Tên này gọi không ra tiếng. Đặt tên khác nha.',
  'err.version': 'Bản game của bạn cũ rồi. Tải lại trang là xong.',
  'err.expired': 'Đi lâu quá, gà chiếm chỗ rồi. Vào lại từ đầu nha.',
  'err.busy': 'Máy chủ đang đông nghẹt. Lát nữa thử lại.',
  'err.offline': 'Gọi máy chủ không ai bắt máy. Coi lại mạng rồi thử lần nữa.',
  'err.kicked': 'Bạn vừa mở game ở chỗ khác rồi. Qua bên đó chơi nha.',

  // lobby
  yardCode: 'Mã sân', copy: 'Chép link', present: 'Có mặt {n}/8', practiceYard: 'Sân tập',
  isHost: 'chủ sân', you: 'bạn', bot: 'máy', offline: 'rớt mạng', nextRound: 'chờ ván sau', wins: 'thắng {n}',
  start: 'Bắt đầu', needTwo: 'Cần thêm ít nhất một người nữa. Chép link rủ đi.', waitStart: 'Đợi {n} bấm bắt đầu.', leave: 'Rời sân',
  lobbyHint: 'Cứ quậy thử đi, chưa ai chụp đâu.', lobbyMouse: 'Bấm vào sân để ngó quanh, Esc để lấy lại chuột.',

  // loading, waiting
  'load.0': 'Đang lùa thú vào sân…', 'load.1': 'Đang dặn lũ dê đừng ăn hàng rào…', 'load.2': 'Đang đếm gà. Đếm lại từ đầu…', 'load.3': 'Đang đổ nước vào ao…',
  waiting: 'Ván này đang chạy. Bạn vào ván sau.', waitingSec: 'chừng {s} giây nữa',

  // prep
  pick: 'Hôm nay làm con gì?',
  pickHelp: 'làm được việc của bạn',
  'blurb.0': 'Bới đất cả ngày. Nghe thóc rơi là chạy.', 'blurb.1': 'Đi hàng một. Dưới nước thì lanh, trên bờ thì thôi.', 'blurb.2': 'Thấy bùn là lăn. Thắng không ăn.', 'blurb.3': 'Leo đống rơm, đứng trên đó khinh người.',
  'blurb.4': 'Đi thẳng tới Nông Dân mà xì. Không né ai hết.', 'blurb.5': 'Cả bầy đi đâu nó đi đó. Đứng một mình là thấy tội lỗi.', 'blurb.6': 'Nhai hoài một miếng. Bự đủ cho bạn bè núp ké.', 'blurb.7': 'Chạy theo Nông Dân, vẫy đuôi. Nó coi đó là nghề.', 'blurb.8': 'Nằm phơi nắng. Trại cháy cũng kệ.', 'blurb.9': 'Nghe động là đứng im như tượng. Có hang để chui.',
  brief: 'Làm cho xong việc, cứ nửa phút ăn một lần như thú thật, và đừng lọt vào ống kính của {n}.',
  briefGoal: 'Cả phe xong {t} việc là thắng. Lộ {n} đứa, hoặc hết giờ, là thua.',
  darkGoal: 'Cần {n} tấm chụp trúng người. Trật {m} tấm là hết phim.', darkChores: 'Tụi nó làm xong {t} việc là bạn thua. Hết giờ thì bạn thắng.',
  dark: 'Phòng rửa ảnh', darkSub: '{n} kẻ trốn đang chọn bộ lông. Cấm nhìn.', darkDoor: 'mở cửa sau', darkCard: 'Thẻ của bạn', darkNoCard: 'Ván này không có thẻ. Tự tin lên.',
  'joke.0': 'Ngoài kia im lặng lạ thường. Chắc không sao đâu.', 'joke.1': 'Gà thật không bao giờ tự khai mình là gà.', 'joke.2': 'Phim 24 kiểu. Hết 23 kiểu là ngón tay cái.',
  'joke.3': 'Khay này là thuốc rửa ảnh. Không phải nước chấm.', 'joke.4': 'Heo thật không nhìn lén. Heo giả thì nhìn hoài.', 'joke.5': 'Mấy tấm kia là ảnh cưới con dê. Đừng hỏi.',

  // cards
  spent: 'Xài rồi',
  'card.echo': 'Vọng Tiếng', 'card.entourage': 'Kéo Bầy', 'card.hayfever': 'Dị Ứng Rơm', 'card.quickfix': 'Vả Một Phát', 'card.quitting': 'Còi Tan Ca',
  'cardx.echo': 'Giữ F để ngắm, thả ra là có tiếng đổi lốt giả ở chỗ đó. Xa nhất 12 mét.',
  'cardx.entourage': 'Tối đa ba con cùng loài gần đó lẽo đẽo theo bạn trong 4 giây.',
  'cardx.hayfever': 'Tung bụi rơm mù mịt 2 giây. Đứa hắt xì là bạn, nên đừng đứng lại đó.',
  'cardx.quickfix': 'Máy kẹt phim thì vả một phát, chạy lại liền.',
  'cardx.quitting': 'Thổi còi là thú thật trong 12 mét ngoái về cửa chuồng. Vài con lì thì không bao giờ. Ai ngó lơ thì coi chừng.',

  // hud
  need: 'tấm nữa là lộ', need1: 'tấm nữa là lộ', film: 'Còn {n} kiểu phim', film1: 'Kiểu phim cuối!',
  'verb.0.1': 'Mổ', 'verb.0.2': 'Bới', 'verb.0.3': 'Cục tác',
  'verb.1.1': 'Rỉa lông', 'verb.1.2': 'Mò tôm', 'verb.1.3': 'Cạp cạp',
  'verb.2.1': 'Ủi đất', 'verb.2.2': 'Lăn bùn', 'verb.2.3': 'Ụt ịt',
  'verb.3.1': 'Nhai', 'verb.3.2': 'Nhảy', 'verb.3.3': 'Be be',
  'verb.4.1': 'Xì', 'verb.4.2': 'Rỉa cỏ', 'verb.4.3': 'Quàng quạc',
  'verb.5.1': 'Gặm cỏ', 'verb.5.2': 'Rũ lông', 'verb.5.3': 'Be hé hé',
  'verb.6.1': 'Nhai lại', 'verb.6.2': 'Đằm bùn', 'verb.6.3': 'Nghé ọ',
  'verb.7.1': 'Ăn', 'verb.7.2': 'Chổng mông', 'verb.7.3': 'Gâu gâu',
  'verb.8.1': 'Liếm', 'verb.8.2': 'Rửa / nhảy', 'verb.8.3': 'Meo',
  'verb.9.1': 'Gặm', 'verb.9.2': 'Ngó / chui', 'verb.9.3': 'Giậm chân',
  morph: 'Đổi lốt', foodHere: 'Ăn được!', foodSame: 'Chỗ cũ rồi',
  hunger1: 'Bụng sắp réo!', hunger1x: 'Kiếm gì ăn lẹ đi.', hunger2: 'Bụng đang réo!', hunger2x: 'Cả chuồng nghe thấy rồi.',
  'cam.ready': 'Sẵn sàng', 'cam.wind': 'Đang lên phim', 'cam.jam': 'Kẹt phim', aim: 'ngắm', shoot: 'chụp', grain: 'Rải thóc',
  jam: 'Kẹt phim!', 'jam.0': 'Đang gỡ bằng tay không.', 'jam.1': 'Đang gỡ bằng răng.', 'jam.2': 'Gần được rồi. Đừng ai nhìn.',
  'cam.ride': 'Đang chạy xe', 'camx.ride': 'Xuống xe mới chụp được.', 'cam.tower': 'Trên đây chỉ để ngó', binos: 'ống nhòm',
  'hand.off': 'xuống xe', 'hand.bike': 'lên xe đạp', 'hand.up': 'leo chòi canh', 'hand.down': 'leo xuống', 'hand.fix': 'xoay máy bẫy lại cho ngay',
  traps: 'Máy bẫy', trap: 'Máy {n}', trapSky: 'Máy {n} chỉ thấy trời', trapAskew: 'bị xoay',

  // chores
  bar: 'Việc nhà nông', barLate: 'tin tới trễ', mine: 'Việc của bạn', metres: '{n} m',
  'job.egg': 'Đẻ trứng', 'jobx.egg': 'Vào ổ rơm, giữ E.',
  'job.carrots': 'Nhổ trộm cà rốt', 'jobx.carrots': 'Ba luống, mỗi luống một củ.',
  'job.rope': 'Gặm dây cổng', 'jobx.rope': 'Gặm tới khi nó chịu thua.',
  'job.post': 'Xô cọc rào', 'jobx.post': 'Dựa vô mà đẩy, giữ E.',
  'job.key': 'Tha chìa khoá', 'jobx.key': 'Lấy ở hiên nhà, tha ra cổng.',
  'job.dive': 'Lặn mò đồ', 'jobx.dive': 'Ba chỗ dưới hồ. Hít sâu vô.',
  'job.mud': 'Hoá trang bùn', 'jobx.mud': 'Lăn bùn, qua ba điểm trước khi khô.',
  'job.guard': 'Đứng gác', 'jobx.guard': 'Leo lên chỗ cao, giữ E.',
  'job.flock': 'Dẫn bầy cừu', 'jobx.flock': 'Gọi ba con, dắt tới bảng hẹn.',
  'job.dig': 'Đào hang', 'jobx.dig': 'Hai lượt, cùng một chỗ.',
  'job.wagon': 'Kéo xe rơm', 'jobx.wagon': 'Kéo cho nó chắn ngang đường.',
  'job.bells': 'Hai chuông một lúc', 'jobx.bells': 'Canh với đứa kia, lệch dưới 3 giây.',
  'use.nest': 'đẻ trứng', 'use.bed': 'nhổ cà rốt', 'use.rope': 'gặm dây', 'use.post': 'xô cọc', 'use.porch': 'ngoạm chìa khoá', 'use.latch': 'mở chốt cổng', 'use.deep': 'lặn xuống', 'use.wallow': 'quậy bùn', 'use.print': 'in dấu bùn', 'use.high': 'đứng gác', 'use.meet': 'điểm danh cừu', 'use.dig': 'đào', 'use.wagon': 'kéo xe rơm', 'use.bell': 'kéo chuông', 'use.trap': 'xoay máy bẫy đi', 'use.stick': 'ngoạm que', 'use.herd': 'gọi bầy cừu',
  forShow: 'làm cảnh thôi', keepOn: 'Cứ giữ E. Buông ra là làm lại từ đầu.', 'pull.l': 'Kẹt rồi! Kéo qua trái', 'pull.r': 'Kẹt rồi! Kéo qua phải', inMouth: 'đang ngậm', 'mouth.1': 'Cái que', 'mouth.2': 'Chìa khoá',
  ghost: 'Chuyện còn dang dở', ghostx: 'Bạn là hồn ma. Bay tới chỗ việc rồi giữ E. Chậm gấp đôi, được cái khỏi mặc lông.', ghostDone: 'Xong hết rồi. Bay chơi đi, ma cũng có giờ nghỉ.',
  'react.0': 'Vỗ móng', 'react.1': 'Liếc', 'react.2': 'Toát mồ hôi', 'react.3': 'Bể trứng', 'react.4': 'Úp xô', 'react.5': 'Nhất làng', reactions: 'Bình phẩm',

  // wheel
  wheelHint: 'Kéo chuột chọn, thả Q là biến', wheelCancel: 'Thôi',
  'block.same': 'đang mặc', 'block.cooldown': 'lông chưa khô', 'block.busy': 'đang dở tay', 'block.fit': 'chật quá', 'block.water': 'không biết bơi',

  // photos
  busted: 'Lộ đuôi!', bustedSub: 'Nụ cười này sẽ được lồng khung.', wrongTag: 'Trật',

  // toasts
  'toast.joined': '{n} vác xác tới rồi', 'toast.left': '{n} về nhà rồi', 'toast.dropped': '{n} rớt mạng', 'toast.back': '{n} quay lại rồi',
  'toast.voidFarmer': 'Nông Dân bỏ trại đi mất. Ván này huỷ.', 'toast.voidEmpty': 'Không còn ai trốn. Ván này huỷ.',
  'toast.cardFail': 'Chỗ này xài thẻ không được.', 'toast.echoFar': 'Xa quá, hết hơi.', 'toast.noFriends': 'Quanh đây không có ai cùng loài để rủ.', 'toast.noJam': 'Máy đang ngon, vả chi tội nó.',
  'toast.sameFood': 'Vừa ăn ở đây rồi. Đổi chỗ khác.', 'toast.newHost': '{n} lên làm chủ sân', 'toast.needPlayers': 'Cần ít nhất hai người.', 'toast.autoPick': 'Lâu quá, trại chọn giùm bạn rồi.',
  'toast.morphSame': 'Đang là nó rồi còn gì.', 'toast.morphCooldown': 'Lông chưa kịp khô. Đợi chút.', 'toast.morphBusy': 'Làm cho xong việc đang làm đã.', 'toast.morphFit': 'Chỗ này chật, biến ra là kẹt.', 'toast.morphWater': 'Con đó xuống nước là chìm.',
  'toast.jammed': 'Kẹt rồi. Bấm mạnh hơn cũng vậy.', 'toast.echoSent': 'Đã gửi tiếng đổi lốt đi.', 'toast.echoHold': 'Giữ F để ngắm đã, thả ra mới kêu.', 'toast.cardUsed': 'Mỗi ván một thẻ. Hết rồi.', 'toast.copied': 'Chép rồi đó. Dán cho cả hội đi.',
  'toast.moving': 'Máy chủ sắp thay bản mới. Hết ván này cả bàn được dời qua, mã sân giữ nguyên.', 'toast.moved': 'Cả bàn dời qua máy chủ mới rồi.', 'toast.lastFilm': 'Nông Dân chỉ còn đúng một kiểu phim.',
  hold: 'Cả sân đứng hình', holdx: '{n} rớt mạng. Đợi thêm {s} giây nữa.', holdMine: 'Cầm máy lên', holdMinex: 'Bạn quay lại rồi. Sân chạy tiếp ngay đây.',
  'net.title': 'Đường truyền', 'net.ping': 'Ping', 'net.jitter': 'Lên xuống', 'net.late': 'Gói tin tới trễ', 'net.fps': 'Hình mỗi giây', 'net.none': 'không dùng mạng', 'net.net': 'Mạng đang chậm.', 'net.gpu': 'Máy đang đuối. Thử giảm chất lượng hình.', 'net.gpuMin': 'Máy đang đuối. Đóng bớt thẻ khác thử.',
  connLost: 'Rớt mạng. Đang nối lại…', 'toast.connBack': 'Nối lại được rồi.', 'toast.hungry': 'Bụng sắp réo!', 'toast.ateSame': 'Ăn hoài một chỗ không no đâu.', 'toast.noGrain': 'Chưa hốt kịp thóc.',
  'toast.saddle': 'Hai tay đang cầm lái. Xuống xe rồi chụp.', 'toast.tower': 'Trên đây chỉ để ngó. Muốn chụp thì leo xuống.', 'toast.ghost': 'Lên ảnh rồi thì thành ma. Bay đi làm nốt việc.',

  // sound cues
  'cue.bell': 'chuông xe', 'cue.morph': 'sột soạt', 'cue.growl': 'bụng réo', 'cue.call': 'tiếng kêu', 'cue.splash': 'tõm', 'cue.flap': 'đập cánh', 'cue.hooves': 'lộp cộp',
  'cue.printer': 'in ảnh', 'cue.shutter': 'tách', 'cue.sneeze': 'hắt xì', 'cue.grain': 'rải thóc', 'cue.whistle': 'còi', 'cue.steps': 'tiếng ủng', 'cue.ring': 'chuông sân', 'cue.flash': 'đèn chớp', 'cue.bike': 'xe đạp',

  // results
  and: ' và ', gang: 'Cả đám này',
  farm: 'Nông trại Ba Giờ Chiều', report: 'Biên bản cuối ngày', photoTitle: 'Tấm ảnh để đời', toReport: 'Xem biên bản',
  'why.photos': 'Đủ {n} tấm trúng người.', 'why.time': 'Hết giờ, việc mới xong {d}/{t}.', 'why.film': 'Hết sạch phim, mới được {n}/{m} tấm.', 'why.chores': 'Việc nhà nông xong sạch, đủ {t} việc.', 'why.empty': 'Không còn ai để tìm.',
  farmerWins: 'Nông Dân thắng', hidersWin: 'Kẻ Trốn thắng', youWon: 'Bạn thắng rồi đó.', youLost: 'Phe bạn thua. Chuyện thường ở trại.', lensMan: 'Người cầm máy: {n}',
  caughtH: 'Bị chụp trúng', freeH: 'Trót lọt', claimed: 'khai là {sp}', at: 'lúc {t}', gone: 'bỏ trại về', nobodyCaught: 'Không một ai.', nobodyFree: 'Không sót đứa nào.',
  shots: 'Bấm {s} tấm, trật {m}.', shotsNone: 'Không bấm tấm nào. Một sự kiềm chế.', shotsClean: 'Bấm {s} tấm, trúng hết. Đáng sợ.',
  leg1: 'Lượt đi', leg2: 'Lượt về', legCatch: '{n} cầm máy, thắng sau {t}', legMiss: '{n} cầm máy, để xổng', legNext: 'Giờ đổi vai. Ai cầm máy mà thắng nhanh hơn thì ăn.', legPending: 'chưa đá',
  duelWin: '{n} thắng chung cuộc', duelDraw: 'Hoà. Hai đứa đáng nghi như nhau.', stampWinF: 'Lộ hết!', stampWinH: 'Trót lọt!', 'stamp.photos': 'Lộ hết!', 'stamp.time': 'Hết giờ!', 'stamp.film': 'Hết phim!', 'stamp.chores': 'Xong việc!', 'stamp.empty': 'Vắng hoe', stampLeg: 'Còn lượt về', stampDraw: 'Hoà',
  rematch: 'Chơi ván nữa', rematchLeg: 'Đá lượt về', ready: 'Sẵn sàng', waitHost: 'Đợi {n} bấm…', waitReady: 'Đợi cả hội sẵn sàng…', readyCount: '{n}/{m} sẵn sàng', swapRole: 'Đổi vai', toLobby: 'Về sân', quit: 'Nghỉ chơi',

  // curtain, modals
  paused: 'Bấm để chơi', pausedSub: 'Lũ thú vẫn đang chạy. Không ai dừng lại đợi bạn đâu.',
  close: 'Đóng', done: 'Xong',
  'set.sound': 'Âm thanh', 'set.master': 'Tổng', 'set.sfx': 'Tiếng động', 'set.ambience': 'Tiếng sân trại', 'set.music': 'Nhạc', 'set.voice': 'Giọng bạn bè',
  'set.play': 'Điều khiển', 'set.sensitivity': 'Độ nhạy chuột', 'set.invertY': 'Đảo chuột lên xuống',
  'set.comfort': 'Dễ chịu', 'set.reducedShake': 'Bớt rung', 'set.reducedFlash': 'Bớt chớp sáng', 'set.cues': 'Hiện hướng tiếng động',
  'set.look': 'Hình ảnh', 'set.quality': 'Chất lượng', 'q.auto': 'Tự động', 'q.low': 'Nhẹ', 'q.medium': 'Vừa', 'q.high': 'Đẹp', 'set.netInfo': 'Hiện ping và FPS',
  'help.h': 'Bạn là người. Đừng để ai biết.', 'help.f': 'Trong đám thú có đứa là người.',
  'help.move': 'đi', 'help.run': 'chạy', 'help.acts': 'làm trò thú', 'help.call': 'kêu', 'help.hold': 'giữ', 'help.morph': 'đổi lốt', 'help.card': 'xài thẻ, mỗi ván một lần', 'help.aim': 'ngắm', 'help.shoot': 'chụp', 'help.grain': 'rải thóc dụ thú', 'help.use': 'làm việc ở chỗ có đánh dấu', 'help.pull': 'việc bị kẹt thì kéo qua bên đó', 'help.hand': 'xe đạp, chòi canh, máy bẫy', 'help.net': 'coi mạng nhanh hay chậm', 'help.talk': 'nói với phe mình, mà con thú cũng kêu theo', 'help.horn': 'nói loa, cả trại nghe',
  'talk.title': 'Nói chuyện', 'talk.off': 'Tắt mic', 'talk.hold': 'Giữ V', 'talk.open': 'Mở luôn',
  'talk.asking': 'Trình duyệt đang hỏi xin mic. Bấm cho phép.', 'talk.wait': 'Đang nối đường tiếng…', 'talk.listen': 'Bạn nghe được mọi người. Mic đang tắt.', 'talk.closed': 'Chủ sân đã tắt nói chuyện.', 'talk.allow': 'Cho cả sân nói chuyện', 'talk.each': 'Chỉnh tiếng từng người', 'talk.mute': 'tắt',
  'talk.key': 'giữ để nói', 'talk.hornKey': 'giữ để bắc loa', 'talk.openNow': 'Mic đang mở',
  'talk.to.all': 'Cả phòng nghe bạn', 'talk.to.pair': 'Người kia nghe bạn', 'talk.to.team': 'Phe trốn nghe. Con thú của bạn cũng kêu.', 'talk.to.ghosts': 'Chỉ hồn ma nghe bạn', 'talk.to.farm': 'Cả trại nghe loa', 'talk.to.bench': 'Chỉ người ngồi chờ nghe bạn',
  'talk.x.denied': 'Trình duyệt chặn mic. Cho phép ở ổ khóa cạnh địa chỉ.', 'talk.x.none': 'Không tìm thấy mic nào.', 'talk.x.gone': 'Mic vừa bị rút ra.', 'talk.x.browser': 'Trình duyệt này cũ quá, chỉ nghe được thôi.', 'talk.x.http': 'Trang phải có https mới xin mic được.',
  'help.h1': 'Gần đồ ăn thì nút ăn sáng lên. Nhịn 40 giây là bụng réo to.', 'help.h2': 'Cả phe làm đầy thanh việc, hoặc Nông Dân hết phim, là thắng. Hết giờ là thua, nên ngồi im không cứu được ai.', 'help.h3': 'Bị chụp thì thành ma: bay đi làm nốt việc, chậm gấp đôi.',
  'help.f1': 'Chụp trúng thú thật là mất một kiểu phim và kẹt máy 6 giây. Hết phim là thua.', 'help.f2': 'Đủ số tấm ghi ở trên đầu là thắng, hết giờ cũng thắng. Tụi nó làm xong việc trước thì thua.', 'help.f3': 'Hai máy bẫy cứ 20 giây tự chụp một tấm. Bị ai xoay đi thì tới xoay lại.',
  'help.rules': 'Luật chơi', 'help.chores': 'Mười hai việc', 'help.herd': 'Mười con', 'help.chores1': 'Mỗi người một danh sách riêng. Việc nào cũng kén con, nên kiểu gì cũng phải đổi lốt. Làm xong là để lại dấu vết, mà thú thật cũng để lại y như vậy.', 'help.herd1': 'Mỗi con một tật. Mặc lông nào thì mang luôn tật đó.', 'help.anyone': 'con nào cũng được',
} as const;

export type Key = keyof typeof VI;

const EN: Record<Key, string> = {
  game: 'Barnyard Alibis',
  farmer: 'Farmer', hider: 'Hider',
  'sp.0': 'Chicken', 'sp.1': 'Duck', 'sp.2': 'Pig', 'sp.3': 'Goat', 'sp.4': 'Goose', 'sp.5': 'Sheep', 'sp.6': 'Buffalo', 'sp.7': 'Dog', 'sp.8': 'Cat', 'sp.9': 'Rabbit',

  name: 'Farm name', nameHint: 'Type a name', dice: 'Pick a name for me',
  host: 'Open a yard', hostSub: 'and invite your friends',
  join: 'Join', code: 'Yard code', go: 'Go in',
  practice: 'Solo practice',
  settings: 'Settings', help: 'How to play', lang: 'Language',
  'err.noRoom': 'No yard has that code. Check it letter by letter.',
  'err.full': 'That yard is full. Eight is the limit.',
  'err.badName': "Nobody can pronounce that. Try another name.",
  'err.version': 'Your copy is out of date. Reload the page.',
  'err.expired': 'You were gone too long. A hen has your spot. Join again.',
  'err.busy': 'The server is packed. Try again in a bit.',
  'err.offline': 'The farm is not picking up. Check your connection and try again.',
  'err.kicked': 'You just opened the game somewhere else. Play on over there.',

  yardCode: 'Yard code', copy: 'Copy link', present: 'Present: {n}/8', practiceYard: 'Practice yard',
  isHost: 'host', you: 'you', bot: 'bot', offline: 'offline', nextRound: 'next round', wins: '{n} won',
  start: 'Start', needTwo: 'Needs one more person. Send somebody the link.', waitStart: 'Waiting for {n} to start.', leave: 'Leave',
  lobbyHint: 'Mess about all you like. Nobody is taking photos yet.', lobbyMouse: 'Click the yard to look around, Esc gives the mouse back.',

  'load.0': 'Herding everyone in…', 'load.1': 'Asking the goats not to eat the fence…', 'load.2': 'Counting chickens. Starting over…', 'load.3': 'Filling the pond…',
  waiting: "A round is running. You're in the next one.", waitingSec: 'about {s} seconds',

  pick: 'Who are you today?',
  pickHelp: 'can do your chores',
  'blurb.0': 'Scratches about all day. Runs for grain.', 'blurb.1': 'Walks in single file. Swims, which goes better.', 'blurb.2': 'Sees mud, rolls in it. Brakes are a suggestion.', 'blurb.3': 'Climbs the hay to judge you from higher up.',
  'blurb.4': 'Walks up to the Farmer and hisses. Steps aside for no one.', 'blurb.5': 'Goes where the flock goes. Looks guilty on its own.', 'blurb.6': 'Chews one mouthful all afternoon. Friends fit behind it.', 'blurb.7': 'Follows the Farmer and wags. Considers it a career.', 'blurb.8': 'Sleeps in the sun. Does not attend events.', 'blurb.9': 'Freezes at every noise. Has holes to leave by.',
  brief: 'Get your chores done, eat every half minute like livestock, and stay out of {n}’s photos.',
  briefGoal: 'Finish {t} chores between you to win. Get {n} photographed, or run out of time, and you lose.',
  darkGoal: 'People to photograph: {n}. Out of film after {m} misses.', darkChores: 'They win with {t} chores. You win if time runs out.',
  dark: 'Darkroom', darkSub: 'Hiders getting dressed: {n}. No peeking.', darkDoor: 'door opens in', darkCard: 'Your card', darkNoCard: 'No card this round. Believe in yourself.',
  'joke.0': 'It is very quiet out there. Probably fine.', 'joke.1': 'A real chicken never claims to be a chicken.', 'joke.2': '24 exposures. 23 of them are your thumb.',
  'joke.3': 'This tray is developer. It is not soup.', 'joke.4': "Real pigs don't peek. Fake ones can't stop.", 'joke.5': "Those are the goat's wedding photos. Don't ask.",

  spent: 'Used',
  'card.echo': 'Echo', 'card.entourage': 'Entourage', 'card.hayfever': 'Hay Fever', 'card.quickfix': 'Quick Fix', 'card.quitting': 'Quitting Time',
  'cardx.echo': 'Hold F to aim, let go to fake the sound of a transformation there. Up to 12 metres away.',
  'cardx.entourage': 'Up to three nearby animals of your kind trail after you for 4 seconds.',
  'cardx.hayfever': 'A cloud of hay dust hides everything for 2 seconds. The one who sneezes is you, so do not stay for it.',
  'cardx.quickfix': 'Camera jammed? Slap it once. It works again.',
  'cardx.quitting': "Blow the whistle and most real animals within 12 metres look at the barn door. A few never listen. Note who doesn't.",

  need: 'photos to go', need1: 'photo to go', film: '{n} frames left', film1: 'Last frame!',
  'verb.0.1': 'Peck', 'verb.0.2': 'Scratch', 'verb.0.3': 'Cluck',
  'verb.1.1': 'Preen', 'verb.1.2': 'Dabble', 'verb.1.3': 'Quack',
  'verb.2.1': 'Root', 'verb.2.2': 'Roll', 'verb.2.3': 'Oink',
  'verb.3.1': 'Chew', 'verb.3.2': 'Hop', 'verb.3.3': 'Bleat',
  'verb.4.1': 'Hiss', 'verb.4.2': 'Graze', 'verb.4.3': 'Honk',
  'verb.5.1': 'Graze', 'verb.5.2': 'Shake', 'verb.5.3': 'Baa',
  'verb.6.1': 'Chew', 'verb.6.2': 'Wallow', 'verb.6.3': 'Low',
  'verb.7.1': 'Eat', 'verb.7.2': 'Play bow', 'verb.7.3': 'Bark',
  'verb.8.1': 'Lap', 'verb.8.2': 'Wash/jump', 'verb.8.3': 'Meow',
  'verb.9.1': 'Nibble', 'verb.9.2': 'Look/dive', 'verb.9.3': 'Thump',
  morph: 'Morph', foodHere: 'Food!', foodSame: 'Same spot',
  hunger1: 'Your stomach is about to talk', hunger1x: 'Eat something. Now.', hunger2: 'Your stomach is talking', hunger2x: 'The whole yard can hear it.',
  'cam.ready': 'Ready', 'cam.wind': 'Winding on', 'cam.jam': 'Jammed', aim: 'aim', shoot: 'shoot', grain: 'Grain',
  jam: 'Film jam!', 'jam.0': 'Fixing it by hand.', 'jam.1': 'Fixing it by teeth.', 'jam.2': 'Nearly. Look away.',
  'cam.ride': 'In the saddle', 'camx.ride': 'Get off to take photos.', 'cam.tower': 'Looking only', binos: 'binoculars',
  'hand.off': 'get off', 'hand.bike': 'get on the bicycle', 'hand.up': 'climb the watchtower', 'hand.down': 'climb down', 'hand.fix': 'straighten the trap camera',
  traps: 'Traps', trap: 'Camera {n}', trapSky: 'Camera {n}: only sky', trapAskew: 'turned away',

  bar: 'Farm chores', barLate: 'old news', mine: 'Your chores', metres: '{n} m',
  'job.egg': 'Lay an egg', 'jobx.egg': 'In a straw nest. Hold E.',
  'job.carrots': 'Steal carrots', 'jobx.carrots': 'Three beds, one carrot each.',
  'job.rope': 'Gnaw the gate rope', 'jobx.rope': 'Until the rope gives up.',
  'job.post': 'Tip a fence post', 'jobx.post': 'Lean on it. Hold E.',
  'job.key': 'Carry the key', 'jobx.key': 'From the porch to the gate.',
  'job.dive': 'Dive for junk', 'jobx.dive': 'Three spots in the lake. Breathe first.',
  'job.mud': 'Mud disguise', 'jobx.mud': 'Wallow, then three spots before it dries.',
  'job.guard': 'Stand guard', 'jobx.guard': 'Climb something high. Hold E.',
  'job.flock': 'Lead the flock', 'jobx.flock': 'Call three sheep, walk them to the sign.',
  'job.dig': 'Dig a burrow', 'jobx.dig': 'Two goes, same spot.',
  'job.wagon': 'Pull the hay wagon', 'jobx.wagon': 'Leave it where it is in the way.',
  'job.bells': 'Two bells at once', 'jobx.bells': 'With your partner, within 3 seconds.',
  'use.nest': 'lay an egg', 'use.bed': 'pull a carrot', 'use.rope': 'gnaw the rope', 'use.post': 'push the post', 'use.porch': 'take the key', 'use.latch': 'open the gate', 'use.deep': 'dive', 'use.wallow': 'stir the mud', 'use.print': 'leave a muddy print', 'use.high': 'stand guard', 'use.meet': 'count the sheep', 'use.dig': 'dig', 'use.wagon': 'pull the wagon', 'use.bell': 'ring the bell', 'use.trap': 'turn the camera away', 'use.stick': 'pick up the stick', 'use.herd': 'call the flock',
  forShow: 'just for show', keepOn: 'Keep holding E. Let go and you start over.', 'pull.l': 'Stuck! Pull left', 'pull.r': 'Stuck! Pull right', inMouth: 'carrying', 'mouth.1': 'A stick', 'mouth.2': 'The key',
  ghost: 'Unfinished business', ghostx: 'You are a ghost. Fly to a chore and hold E. Half the speed, but no costume needed.', ghostDone: 'All done. Haunt whoever you like.',
  'react.0': 'Slow clap', 'react.1': 'Side-eye', 'react.2': 'Sweating', 'react.3': 'Splat', 'react.4': "Can't look", 'react.5': 'Best in show', reactions: 'Heckle',

  wheelHint: 'Move the mouse, let go of Q', wheelCancel: 'Never mind',
  'block.same': "that's you", 'block.cooldown': 'still drying', 'block.busy': 'hands full', 'block.fit': 'too tight', 'block.water': "can't swim",

  busted: 'Busted!', bustedSub: 'This one is going in a frame.', wrongTag: 'Nope',

  'toast.joined': '{n} wandered in', 'toast.left': '{n} went home', 'toast.dropped': '{n} lost connection', 'toast.back': '{n} is back',
  'toast.voidFarmer': 'The Farmer walked off. Round cancelled.', 'toast.voidEmpty': 'Nobody is left hiding. Round cancelled.',
  'toast.cardFail': "Can't use your card here.", 'toast.echoFar': 'Too far. You ran out of breath.', 'toast.noFriends': 'Nobody of your kind around to recruit.', 'toast.noJam': "It isn't broken. Leave it alone.",
  'toast.sameFood': 'You just ate here. Try somewhere else.', 'toast.newHost': '{n} is the host now', 'toast.needPlayers': 'Needs at least two players.', 'toast.autoPick': 'You took too long. The farm picked for you.',
  'toast.morphSame': 'You already are one.', 'toast.morphCooldown': 'Your coat is still drying.', 'toast.morphBusy': "Finish what you're doing first.", 'toast.morphFit': 'Too tight here for that body.', 'toast.morphWater': 'That one sinks.',
  'toast.jammed': "Jammed. Pressing harder won't help.", 'toast.echoSent': 'Fake delivered.', 'toast.echoHold': 'Hold F to aim first, then let go.', 'toast.cardUsed': 'One card per round. That was it.', 'toast.copied': 'Copied. Go bother your friends.',
  'toast.moving': 'The server is about to be replaced. After this round the whole table moves over, same code.', 'toast.moved': 'The whole table moved to the new server.', 'toast.lastFilm': 'The Farmer is down to one frame of film.',
  hold: 'The yard holds its breath', holdx: '{n} lost connection. Waiting {s} more seconds.', holdMine: 'Pick up the camera', holdMinex: 'You are back. The yard goes on in a moment.',
  'net.title': 'Connection', 'net.ping': 'Ping', 'net.jitter': 'Swings', 'net.late': 'Packets that came late', 'net.fps': 'Frames per second', 'net.none': 'no network used', 'net.net': 'The network is slow.', 'net.gpu': 'This computer is struggling. Try a lower picture quality.', 'net.gpuMin': 'This computer is struggling. Try closing other tabs.',
  connLost: 'Connection lost. Reconnecting…', 'toast.connBack': 'Back online.', 'toast.hungry': 'Your stomach is about to talk!', 'toast.ateSame': "The same spot won't fill you up.", 'toast.noGrain': 'Still scooping more grain.',
  'toast.saddle': 'Both hands on the handlebars. Get off to take photos.', 'toast.tower': 'Up here you only look. Photos happen on the ground.', 'toast.ghost': 'Photographed, so now you haunt. Go and finish your chores.',

  'cue.bell': 'cart bell', 'cue.morph': 'rustling', 'cue.growl': 'stomach', 'cue.call': 'a call', 'cue.splash': 'splash', 'cue.flap': 'flapping', 'cue.hooves': 'hooves',
  'cue.printer': 'printing', 'cue.shutter': 'click', 'cue.sneeze': 'sneeze', 'cue.grain': 'grain', 'cue.whistle': 'whistle', 'cue.steps': 'boots', 'cue.ring': 'farm bell', 'cue.flash': 'flash', 'cue.bike': 'bicycle',

  and: ' and ', gang: 'This whole gang',
  farm: "Three O'Clock Farm", report: 'End-of-day report', photoTitle: 'Photo of the day', toReport: 'See the report',
  'why.photos': 'Photos of people: {n}. That is enough.', 'why.time': 'Time ran out with {d} of {t} chores done.', 'why.film': 'The film ran out at {n} of {m} photos.', 'why.chores': 'The chores got done, all {t} of them.', 'why.empty': 'There was nobody left to look for.',
  farmerWins: 'The Farmer wins', hidersWin: 'The Hiders win', youWon: 'That includes you.', youLost: 'That does not include you.', lensMan: 'Behind the camera: {n}',
  caughtH: 'Photographed', freeH: 'Got away', claimed: 'claimed to be a {sp}', at: 'at {t}', gone: 'went home', nobodyCaught: 'Not a soul.', nobodyFree: 'Nobody at all.',
  shots: 'Photos: {s}. Of actual livestock: {m}.', shotsNone: 'No photos taken. Admirable restraint.', shotsClean: 'Photos: {s}. Mistakes: none. Unsettling.',
  leg1: 'First leg', leg2: 'Return leg', legCatch: '{n} on camera: won in {t}', legMiss: '{n} on camera: they got away', legNext: 'Now swap roles. Fastest win behind the camera takes it.', legPending: 'not played yet',
  duelWin: '{n} takes the duel', duelDraw: 'A draw. You are equally suspicious.', stampWinF: 'Busted!', stampWinH: 'Got away!', 'stamp.photos': 'Busted!', 'stamp.time': 'Time’s up!', 'stamp.film': 'No film!', 'stamp.chores': 'All done!', 'stamp.empty': 'Deserted', stampLeg: 'Half time', stampDraw: 'Draw',
  rematch: 'Play again', rematchLeg: 'Return leg', ready: 'Ready', waitHost: 'Waiting for {n}…', waitReady: 'Waiting for everyone…', readyCount: '{n}/{m} ready', swapRole: 'Swap roles', toLobby: 'Back to the yard', quit: 'Leave',

  paused: 'Click to play', pausedSub: 'The animals did not stop. They never do.',
  close: 'Close', done: 'Done',
  'set.sound': 'Sound', 'set.master': 'Overall', 'set.sfx': 'Effects', 'set.ambience': 'Yard', 'set.music': 'Music', 'set.voice': 'Friends’ voices',
  'set.play': 'Controls', 'set.sensitivity': 'Mouse speed', 'set.invertY': 'Invert vertical',
  'set.comfort': 'Comfort', 'set.reducedShake': 'Less shake', 'set.reducedFlash': 'Softer flashes', 'set.cues': 'Show where sounds come from',
  'set.look': 'Picture', 'set.quality': 'Quality', 'q.auto': 'Auto', 'q.low': 'Light', 'q.medium': 'Medium', 'q.high': 'High', 'set.netInfo': 'Show ping and FPS',
  'help.h': 'You are a person. Tell no one.', 'help.f': 'Some of these animals are people.',
  'help.move': 'walk', 'help.run': 'run', 'help.acts': 'animal business', 'help.call': 'call', 'help.hold': 'hold', 'help.morph': 'morph', 'help.card': 'card, once per round', 'help.aim': 'aim', 'help.shoot': 'shoot', 'help.grain': 'throw grain, lure animals', 'help.use': 'do a chore at a marked spot', 'help.pull': 'pull that way when the work sticks', 'help.hand': 'bicycle, watchtower, trap cameras', 'help.net': 'see how the connection is doing', 'help.talk': 'talk to your side, while your animal mutters along', 'help.horn': 'megaphone, for the whole farm',
  'talk.title': 'Talking', 'talk.off': 'Mic off', 'talk.hold': 'Hold V', 'talk.open': 'Always on',
  'talk.asking': 'Your browser is asking for the microphone. Allow it.', 'talk.wait': 'Connecting voices…', 'talk.listen': 'You hear everybody. Your mic is off.', 'talk.closed': 'The host has switched talking off.', 'talk.allow': 'Let people talk here', 'talk.each': 'Volume per person', 'talk.mute': 'off',
  'talk.key': 'hold to talk', 'talk.hornKey': 'hold for the megaphone', 'talk.openNow': 'Your mic is open',
  'talk.to.all': 'Everybody in the room hears you', 'talk.to.pair': 'The other one hears you', 'talk.to.team': 'The hiders hear you. Your animal mutters too.', 'talk.to.ghosts': 'Only the ghosts hear you', 'talk.to.farm': 'The whole farm hears the megaphone', 'talk.to.bench': 'Only those who wait hear you',
  'talk.x.denied': 'The browser blocks the mic. Allow it at the padlock next to the address.', 'talk.x.none': 'No microphone found.', 'talk.x.gone': 'The microphone was unplugged.', 'talk.x.browser': 'This browser is too old to talk. You can still listen.', 'talk.x.http': 'A microphone needs a page with https.',
  'help.h1': 'Near food, the eating key lights up. Skip meals for 40 seconds and your stomach tells everyone.', 'help.h2': 'You all win when the chore bar is full, or when the Farmer is out of film. When time runs out you lose, so sitting still saves nobody.', 'help.h3': 'Photographed? You become a ghost and finish your chores at half speed.',
  'help.f1': 'A photo of a real animal costs one frame and jams the camera for 6 seconds. No film left means you lose.', 'help.f2': 'You win with the number of photos at the top, or when time runs out. You lose if they finish their chores first.', 'help.f3': 'Two trap cameras take a picture every 20 seconds. If somebody has turned one away, go and turn it back.',
  'help.rules': 'Rules', 'help.chores': 'The chores', 'help.herd': 'The animals', 'help.chores1': 'Everybody has a private list. Every chore is picky about species, so you will have to change. Finished work leaves a trace, and real animals leave the same ones.', 'help.herd1': 'Every animal has a habit. Wear the coat and the habit comes with it.', 'help.anyone': 'any animal',
};

const DICT: Record<Lang, Record<Key, string>> = { vi: VI, en: EN };
export type Vars = Record<string, string | number>;
let current: Lang = 'vi';

export function setLang(lang: Lang): void {
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function t(key: Key, lang: Lang = current, vars?: Vars): string {
  const s: string = DICT[lang][key] ?? VI[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Nicknames handed out to people who cannot be bothered. */
export const NAMES: Record<Lang, readonly string[]> = {
  vi: ['Út Rơm', 'Bảy Cám', 'Tư Thóc', 'Sáu Mương', 'Chín Chuồng', 'Ba Khía', 'Năm Gà Gáy', 'Hai Lúa', 'Mười Trứng', 'Tám Bùn'],
  en: ['Turnip', 'Hay Dale', 'Old Mudge', 'Barley', 'Gus Trough', 'Peg Coop', 'Silo Jim', 'Oats', 'Bale Mary', 'Clod'],
};
