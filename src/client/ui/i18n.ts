// All interface text. Vietnamese is the original; English is written alongside, not derived.
import type { Lang } from '../../shared/protocol.ts';
export { caption } from './captions.ts';

const VI = {
  game: 'Lộ Đuôi!',
  
  farmer: 'Nông Dân', hider: 'Kẻ Trốn',
  'sp.0': 'Gà', 'sp.1': 'Vịt', 'sp.2': 'Heo', 'sp.3': 'Dê',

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
  pick: 'Hôm nay làm con gì?', picked: 'Hợp đó. Còn đổi ý được.',
  'blurb.0': 'Nhỏ, lẹ, chui lọt lỗ rào.', 'blurb.1': 'Biết bơi. Đi thì lạch bạch.', 'blurb.2': 'To con. Thắng không ăn.', 'blurb.3': 'Leo được đống rơm. Hay khinh người.',
  brief: 'Sống như thú thật, cứ nửa phút kiếm gì ăn một lần, và đừng lọt vào ống kính của {n}.',
  briefGoal: 'Lộ {n} đứa là thua cả phe. Nông Dân chụp trật {m} tấm là hết phim.',
  darkGoal: 'Cần {n} tấm chụp trúng người. Trật {m} tấm là hết phim, khỏi chụp nữa.',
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
  morph: 'Đổi lốt', foodHere: 'Ăn được!', foodSame: 'Chỗ cũ rồi',
  hunger1: 'Bụng sắp réo!', hunger1x: 'Kiếm gì ăn lẹ đi.', hunger2: 'Bụng đang réo!', hunger2x: 'Cả chuồng nghe thấy rồi.',
  'cam.ready': 'Sẵn sàng', 'cam.wind': 'Đang lên phim', 'cam.jam': 'Kẹt phim', aim: 'ngắm', shoot: 'chụp', grain: 'Rải thóc',
  jam: 'Kẹt phim!', 'jam.0': 'Đang gỡ bằng tay không.', 'jam.1': 'Đang gỡ bằng răng.', 'jam.2': 'Gần được rồi. Đừng ai nhìn.',
  lens: 'Ống kính của {n}', lensSub: 'Bạn lên ảnh rồi, giờ ngồi coi.',
  'react.0': 'Vỗ móng', 'react.1': 'Liếc', 'react.2': 'Toát mồ hôi', 'react.3': 'Bể trứng', 'react.4': 'Úp xô', 'react.5': 'Nhất làng', reactions: 'Bình phẩm',

  // wheel
  wheel: 'Đổi lốt', wheelHint: 'Kéo chuột chọn, thả Q là biến', wheelCancel: 'Thôi',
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

  // sound cues
  'cue.bell': 'chuông xe', 'cue.morph': 'sột soạt', 'cue.growl': 'bụng réo', 'cue.call': 'tiếng kêu', 'cue.splash': 'tõm', 'cue.flap': 'đập cánh', 'cue.hooves': 'lộp cộp',
  'cue.printer': 'in ảnh', 'cue.shutter': 'tách', 'cue.sneeze': 'hắt xì', 'cue.grain': 'rải thóc', 'cue.whistle': 'còi', 'cue.steps': 'tiếng ủng',

  // results
  and: ' và ', gang: 'Cả đám này',
  farm: 'Nông trại Ba Giờ Chiều', report: 'Biên bản cuối ngày', photoTitle: 'Tấm ảnh để đời', toReport: 'Xem biên bản',
  'why.photos': 'Đủ {n} tấm trúng người.', 'why.time': 'Hết giờ, mới được {n}/{m} tấm.', 'why.film': 'Hết sạch phim, mới được {n}/{m} tấm.', 'why.empty': 'Không còn ai để tìm.',
  farmerWins: 'Nông Dân thắng', hidersWin: 'Kẻ Trốn thắng', youWon: 'Bạn thắng rồi đó.', youLost: 'Phe bạn thua. Chuyện thường ở trại.', lensMan: 'Người cầm máy: {n}',
  caughtH: 'Bị chụp trúng', freeH: 'Trót lọt', claimed: 'khai là {sp}', at: 'lúc {t}', gone: 'bỏ trại về', nobodyCaught: 'Không một ai.', nobodyFree: 'Không sót đứa nào.',
  shots: 'Bấm {s} tấm, trật {m}.', shotsNone: 'Không bấm tấm nào. Một sự kiềm chế.', shotsClean: 'Bấm {s} tấm, trúng hết. Đáng sợ.',
  leg1: 'Lượt đi', leg2: 'Lượt về', legCatch: '{n} cầm máy, tóm được sau {t}', legMiss: '{n} cầm máy, để xổng', legNext: 'Giờ đổi vai. Ai tóm nhanh hơn thì thắng.', legPending: 'chưa đá',
  duelWin: '{n} thắng chung cuộc', duelDraw: 'Hoà. Hai đứa đáng nghi như nhau.', stampWinF: 'Lộ hết!', stampWinH: 'Trót lọt!', stampLeg: 'Còn lượt về', stampDraw: 'Hoà',
  rematch: 'Chơi ván nữa', rematchLeg: 'Đá lượt về', ready: 'Sẵn sàng', waitHost: 'Đợi {n} bấm…', waitReady: 'Đợi cả hội sẵn sàng…', readyCount: '{n}/{m} sẵn sàng', swapRole: 'Đổi vai', toLobby: 'Về sân', quit: 'Nghỉ chơi',

  // curtain, modals
  paused: 'Bấm để chơi', pausedSub: 'Lũ thú vẫn đang chạy. Không ai dừng lại đợi bạn đâu.',
  close: 'Đóng', done: 'Xong',
  'set.sound': 'Âm thanh', 'set.master': 'Tổng', 'set.sfx': 'Tiếng động', 'set.ambience': 'Tiếng sân trại', 'set.music': 'Nhạc', 'set.voice': 'Giọng bạn bè',
  'set.play': 'Điều khiển', 'set.sensitivity': 'Độ nhạy chuột', 'set.invertY': 'Đảo chuột lên xuống',
  'set.comfort': 'Dễ chịu', 'set.reducedShake': 'Bớt rung', 'set.reducedFlash': 'Bớt chớp sáng', 'set.cues': 'Hiện hướng tiếng động',
  'set.look': 'Hình ảnh', 'set.quality': 'Chất lượng', 'q.auto': 'Tự động', 'q.low': 'Nhẹ', 'q.medium': 'Vừa', 'q.high': 'Đẹp', 'set.netInfo': 'Hiện ping và FPS',
  'help.h': 'Bạn là người. Đừng để ai biết.', 'help.f': 'Trong đám thú có đứa là người.',
  'help.move': 'đi', 'help.run': 'chạy', 'help.acts': 'làm trò thú', 'help.call': 'kêu', 'help.hold': 'giữ', 'help.morph': 'đổi lốt', 'help.card': 'xài thẻ, mỗi ván một lần', 'help.aim': 'ngắm', 'help.shoot': 'chụp', 'help.grain': 'rải thóc dụ thú', 'help.net': 'coi mạng nhanh hay chậm', 'help.talk': 'nói với phe mình, mà con thú cũng kêu theo', 'help.horn': 'nói loa, cả trại nghe',
  'talk.title': 'Nói chuyện', 'talk.off': 'Tắt mic', 'talk.hold': 'Giữ V', 'talk.open': 'Mở luôn',
  'talk.asking': 'Trình duyệt đang hỏi xin mic. Bấm cho phép.', 'talk.wait': 'Đang nối đường tiếng…', 'talk.listen': 'Bạn nghe được mọi người. Mic đang tắt.', 'talk.closed': 'Chủ sân đã tắt nói chuyện.', 'talk.allow': 'Cho cả sân nói chuyện', 'talk.each': 'Chỉnh tiếng từng người', 'talk.mute': 'tắt',
  'talk.key': 'giữ để nói', 'talk.hornKey': 'giữ để bắc loa', 'talk.openNow': 'Mic đang mở',
  'talk.to.all': 'Cả phòng nghe bạn', 'talk.to.pair': 'Người kia nghe bạn', 'talk.to.team': 'Phe trốn nghe. Con thú của bạn cũng kêu.', 'talk.to.ghosts': 'Chỉ hồn ma nghe bạn', 'talk.to.farm': 'Cả trại nghe loa', 'talk.to.bench': 'Chỉ người ngồi chờ nghe bạn',
  'talk.x.denied': 'Trình duyệt chặn mic. Cho phép ở ổ khóa cạnh địa chỉ.', 'talk.x.none': 'Không tìm thấy mic nào.', 'talk.x.gone': 'Mic vừa bị rút ra.', 'talk.x.browser': 'Trình duyệt này cũ quá, chỉ nghe được thôi.', 'talk.x.http': 'Trang phải có https mới xin mic được.',
  'help.h1': 'Gần đồ ăn thì nút ăn sáng lên. Nhịn 40 giây là bụng réo to.', 'help.h2': 'Hết giờ, hoặc Nông Dân hết phim, là phe trốn thắng.',
  'help.f1': 'Chụp trúng thú thật là mất một kiểu phim và kẹt máy 6 giây. Hết phim là thua.', 'help.f2': 'Không cần chụp đủ mặt. Số tấm cần có nằm ở góc trên.',
} as const;

export type Key = keyof typeof VI;

const EN: Record<Key, string> = {
  game: 'Barnyard Alibis',
  
  farmer: 'Farmer', hider: 'Hider',
  'sp.0': 'Chicken', 'sp.1': 'Duck', 'sp.2': 'Pig', 'sp.3': 'Goat',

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

  pick: 'Who are you today?', picked: 'Suits you. You can still change.',
  'blurb.0': 'Small, quick, fits through fence holes.', 'blurb.1': 'Can swim. Walks like an apology.', 'blurb.2': 'Large. Brakes are a suggestion.', 'blurb.3': 'Climbs hay bales. Judges you.',
  brief: 'Live like livestock, eat something every half minute, and stay out of {n}’s photos.',
  briefGoal: 'Photos of you that lose it for everyone: {n}. Wrong photos until the Farmer is out of film: {m}.',
  darkGoal: 'Photos of people you need: {n}. Wrong ones until you are out of film: {m}.',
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
  morph: 'Morph', foodHere: 'Food!', foodSame: 'Same spot',
  hunger1: 'Your stomach is about to talk', hunger1x: 'Eat something. Now.', hunger2: 'Your stomach is talking', hunger2x: 'The whole yard can hear it.',
  'cam.ready': 'Ready', 'cam.wind': 'Winding on', 'cam.jam': 'Jammed', aim: 'aim', shoot: 'shoot', grain: 'Grain',
  jam: 'Film jam!', 'jam.0': 'Fixing it by hand.', 'jam.1': 'Fixing it by teeth.', 'jam.2': 'Nearly. Look away.',
  lens: 'Through {n}’s lens', lensSub: "You're in the album now. Enjoy the show.",
  'react.0': 'Slow clap', 'react.1': 'Side-eye', 'react.2': 'Sweating', 'react.3': 'Splat', 'react.4': "Can't look", 'react.5': 'Best in show', reactions: 'Heckle',

  wheel: 'Morph', wheelHint: 'Move the mouse, let go of Q', wheelCancel: 'Never mind',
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

  'cue.bell': 'cart bell', 'cue.morph': 'rustling', 'cue.growl': 'stomach', 'cue.call': 'a call', 'cue.splash': 'splash', 'cue.flap': 'flapping', 'cue.hooves': 'hooves',
  'cue.printer': 'printing', 'cue.shutter': 'click', 'cue.sneeze': 'sneeze', 'cue.grain': 'grain', 'cue.whistle': 'whistle', 'cue.steps': 'boots',

  and: ' and ', gang: 'This whole gang',
  farm: "Three O'Clock Farm", report: 'End-of-day report', photoTitle: 'Photo of the day', toReport: 'See the report',
  'why.photos': 'Photos of people: {n}. That is enough.', 'why.time': 'Time ran out at {n} of {m} photos.', 'why.film': 'The film ran out at {n} of {m} photos.', 'why.empty': 'There was nobody left to look for.',
  farmerWins: 'The Farmer wins', hidersWin: 'The Hiders win', youWon: 'That includes you.', youLost: 'That does not include you.', lensMan: 'Behind the camera: {n}',
  caughtH: 'Photographed', freeH: 'Got away', claimed: 'claimed to be a {sp}', at: 'at {t}', gone: 'went home', nobodyCaught: 'Not a soul.', nobodyFree: 'Nobody at all.',
  shots: 'Photos: {s}. Of actual livestock: {m}.', shotsNone: 'No photos taken. Admirable restraint.', shotsClean: 'Photos: {s}. Mistakes: none. Unsettling.',
  leg1: 'First leg', leg2: 'Return leg', legCatch: '{n} on camera: got them in {t}', legMiss: '{n} on camera: they got away', legNext: 'Now swap roles. Fastest catch takes it.', legPending: 'not played yet',
  duelWin: '{n} takes the duel', duelDraw: 'A draw. You are equally suspicious.', stampWinF: 'Busted!', stampWinH: 'Got away!', stampLeg: 'Half time', stampDraw: 'Draw',
  rematch: 'Play again', rematchLeg: 'Return leg', ready: 'Ready', waitHost: 'Waiting for {n}…', waitReady: 'Waiting for everyone…', readyCount: '{n}/{m} ready', swapRole: 'Swap roles', toLobby: 'Back to the yard', quit: 'Leave',

  paused: 'Click to play', pausedSub: 'The animals did not stop. They never do.',
  close: 'Close', done: 'Done',
  'set.sound': 'Sound', 'set.master': 'Overall', 'set.sfx': 'Effects', 'set.ambience': 'Yard', 'set.music': 'Music', 'set.voice': 'Friends’ voices',
  'set.play': 'Controls', 'set.sensitivity': 'Mouse speed', 'set.invertY': 'Invert vertical',
  'set.comfort': 'Comfort', 'set.reducedShake': 'Less shake', 'set.reducedFlash': 'Softer flashes', 'set.cues': 'Show where sounds come from',
  'set.look': 'Picture', 'set.quality': 'Quality', 'q.auto': 'Auto', 'q.low': 'Light', 'q.medium': 'Medium', 'q.high': 'High', 'set.netInfo': 'Show ping and FPS',
  'help.h': 'You are a person. Tell no one.', 'help.f': 'Some of these animals are people.',
  'help.move': 'walk', 'help.run': 'run', 'help.acts': 'animal business', 'help.call': 'call', 'help.hold': 'hold', 'help.morph': 'morph', 'help.card': 'card, once per round', 'help.aim': 'aim', 'help.shoot': 'shoot', 'help.grain': 'throw grain, lure animals', 'help.net': 'see how the connection is doing', 'help.talk': 'talk to your side, while your animal mutters along', 'help.horn': 'megaphone, for the whole farm',
  'talk.title': 'Talking', 'talk.off': 'Mic off', 'talk.hold': 'Hold V', 'talk.open': 'Always on',
  'talk.asking': 'Your browser is asking for the microphone. Allow it.', 'talk.wait': 'Connecting voices…', 'talk.listen': 'You hear everybody. Your mic is off.', 'talk.closed': 'The host has switched talking off.', 'talk.allow': 'Let people talk here', 'talk.each': 'Volume per person', 'talk.mute': 'off',
  'talk.key': 'hold to talk', 'talk.hornKey': 'hold for the megaphone', 'talk.openNow': 'Your mic is open',
  'talk.to.all': 'Everybody in the room hears you', 'talk.to.pair': 'The other one hears you', 'talk.to.team': 'The hiders hear you. Your animal mutters too.', 'talk.to.ghosts': 'Only the ghosts hear you', 'talk.to.farm': 'The whole farm hears the megaphone', 'talk.to.bench': 'Only those who wait hear you',
  'talk.x.denied': 'The browser blocks the mic. Allow it at the padlock next to the address.', 'talk.x.none': 'No microphone found.', 'talk.x.gone': 'The microphone was unplugged.', 'talk.x.browser': 'This browser is too old to talk. You can still listen.', 'talk.x.http': 'A microphone needs a page with https.',
  'help.h1': 'Near food, the eating key lights up. Skip meals for 40 seconds and your stomach tells everyone.', 'help.h2': 'When time runs out, or the Farmer runs out of film, you all win.',
  'help.f1': 'A photo of a real animal costs one frame and jams the camera for 6 seconds. No film left means you lose.', 'help.f2': 'You do not need everybody. The number of photos you need hangs at the top.',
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
