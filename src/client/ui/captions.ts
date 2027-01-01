// What the printer writes under a photo. Each language is written for itself, not translated.
// {n} = nickname, {sp} = species, {sps} = plural (English only).
import type { Lang } from '../../shared/protocol.ts';
import type { Species } from '../../shared/species.ts';

export type CaptionKind = 'wrong' | 'caught' | 'survivor' | 'trap' | 'group';

const WRONG: Record<Lang, readonly (readonly string[])[]> = {
  vi: [
    [ // gà
      'Đây là con gà. Nó làm gà toàn thời gian.',
      'Gà thật. Gà chính chủ.',
      'Căn cước ghi rõ: Gà. Quê quán: trứng.',
      'Nhìn gian vậy thôi chứ gà thật đó.',
      'Nó chỉ đi ngang qua. Tự nhiên lên báo.',
      'Nó hỏi chụp xong có được trả cát-xê không.',
      'Không tiền án. Chỉ có vài quả trứng.',
      'Con gà này đang đi làm. Đừng làm phiền.',
    ],
    [ // vịt
      'Vịt. Kiểm tra cả hai mặt rồi, vẫn là vịt.',
      'Đi lạch bạch đâu phải cái tội.',
      'Ảnh thẻ bị trả về vì không thấy tai.',
      'Nó có nhân chứng. Nhân chứng cũng là vịt.',
      'Nó đang nghĩ về nước. Chỉ nước thôi.',
      'Vịt không giận. Vịt chỉ buồn.',
      'Mặt nó lúc nào cũng vậy. Mặt vịt mà.',
    ],
    [ // heo
      'Lịch sự từ bao giờ thành cái tội vậy?',
      'Heo nguyên chất. Không pha người.',
      'Nó đang bận. Bận nằm.',
      'Con heo này từ chối bình luận.',
      'Bụng bự không phải là bằng chứng.',
      'Góc nào của nó cũng là góc đẹp.',
      'Bạn vừa làm trễ lịch của một con heo.',
    ],
    [ // dê
      'Dê thật. Cái mặt khinh người có sẵn từ nhỏ.',
      'Nó đòi gặp luật sư, rồi ăn luôn tấm danh thiếp.',
      'Râu thật. Giật thử rồi.',
      'Nhìn đểu không phạm luật.',
      'Nó biết bạn tìm ai. Nó không nói.',
      'Tấm này nó sẽ nhai trước bữa tối.',
      'Dê. Hàng thật, tính tình cũng thật.',
    ],
    [ // ngỗng
      'Ngỗng thật. Nó đang hỏi ai cho bạn vào đây.',
      'Không phải người. Người không ai dữ vậy.',
      'Nó không trốn. Bạn mới là đứa nên trốn.',
      'Con này giữ sân từ trước khi bạn mua máy ảnh.',
      'Nó sẽ nhớ mặt bạn. Cổ dài, nhớ lâu.',
      'Ngỗng. Chức vụ: bảo vệ. Lương: không ai dám hỏi.',
      'Ảnh hơi rung. Người chụp vừa chụp vừa lùi.',
    ],
    [ // cừu
      'Cừu thật. Nó đồng ý với con đứng trước.',
      'Nó ở đây vì cả bầy ở đây.',
      'Hỏi ý kiến rồi. Nó không có.',
      'Lông thật. Người giả không chịu nóng nổi vậy.',
      'Con này là con thứ mười bốn. Đếm tới đây thì ngủ quên.',
      'Nó tưởng mọi người đang xếp hàng mua gì.',
      'Áo len nguyên bản, chưa qua tay thợ đan.',
    ],
    [ // trâu
      'Trâu thật. Đang nhai bữa trưa hôm qua.',
      'To vậy mà bạn còn nghi là người, cũng lạ.',
      'Nó về hưu rồi. Tới đây vì quen đường.',
      'Trâu không trốn. Trâu đứng đó, bạn nhìn không ra thôi.',
      'Nó đã suy nghĩ kỹ. Câu trả lời là cỏ.',
      'Chụp một nửa thôi mà hết cả khung hình.',
      'Đầu cơ nghiệp đây. Làm ơn nói nhỏ tiếng.',
    ],
    [ // chó
      'Chó thật. Nó tưởng bạn kêu nó.',
      'Ai là chó ngoan? Câu này nó trả lời được.',
      'Nó chạy theo vì thích bạn. Giờ thì hết thích.',
      'Nhân viên duy nhất ở trại yêu nghề.',
      'Cái đuôi đó không ai diễn nổi đâu.',
      'Nó sẽ tha thứ. Chừng ba giây nữa.',
      'Chó nhà mình mà cũng chụp.',
    ],
    [ // mèo
      'Mèo thật. Bạn vừa đánh thức bà chủ.',
      'Nó thấy đèn chớp. Nó không quan tâm.',
      'Giấy tờ đất đứng tên con này.',
      'Nó bận. Lịch hôm nay: nằm.',
      'Mèo không có gì để giấu. Nó chỉ không kể.',
      'Người không ai nằm đẹp được vậy.',
      'Khiếu nại xin gửi vào chén cơm của nó.',
    ],
    [ // thỏ
      'Thỏ thật. Nó đứng im là vì sợ bạn.',
      'Nó thấy hết. Nó sẽ không ra làm chứng.',
      'Tai dài vậy mà không nghe ai kêu là người.',
      'Con này có bốn mươi hai đứa em làm chứng.',
      'Ảnh nét. Con thỏ thì đang run.',
      'Cà rốt ở đâu ra thì đừng hỏi nó.',
      'Thỏ. Chụp xong là nó dọn nhà.',
    ],
  ],
  en: [
    [
      "That's a chicken. It works full time as a chicken.",
      'Born a chicken. Stayed a chicken.',
      "It crossed the road. That's all it did.",
      'Shifty eyes, yes. Also a chicken.',
      'No priors. Several eggs.',
      'It would like to know which newspaper this is for.',
      'Staff photo. Department: eggs.',
    ],
    [
      'Duck. We checked both sides.',
      'Walking funny is not evidence.',
      'It has an alibi. The alibi is also a duck.',
      'Passport photo rejected: no visible ears.',
      'It was thinking about water. Only water.',
      'Looks like a duck. There is a reason for that.',
      'Not angry. Just disappointed, and a duck.',
    ],
    [
      'Since when are manners a crime?',
      'Pure pig. No human added.',
      'It was busy. It was lying down.',
      'The pig has declined to comment.',
      'Being round is not suspicious.',
      "That's its good side. They all are.",
      'You have interrupted a pig with a schedule.',
    ],
    [
      'Real goat. The contempt comes standard.',
      'It asked for a lawyer, then ate the business card.',
      'The beard is real. We pulled it.',
      'Judging you is not against the rules.',
      "It knows who you're after. It won't say.",
      'This photo will be eaten by Tuesday.',
      'It knows everything. Still just a goat.',
    ],
    [
      'Real goose. It would like to see your permit.',
      'People are never this angry on purpose.',
      'It was not hiding. You should be.',
      'Head of security. Nobody hired it.',
      'The blur is the photographer, leaving.',
      'It has your face now, and a long memory.',
      'Genuine goose. Complaints go to the goose.',
    ],
    [
      'Real sheep. It agrees with the one in front.',
      'It was here because the others were here.',
      'Asked for a statement. It said what the last one said.',
      'Number fourteen. Nobody has stayed awake past that.',
      'Pure wool. Dry clean only.',
      'It thought this was the queue for something.',
      'No opinion on the matter, and it stands by that.',
    ],
    [
      'Real buffalo. That is still yesterday’s lunch.',
      'Half a ton, and you suspected a costume.',
      'Retired. Comes in because it knows the way.',
      'It gave your question some thought. The answer is grass.',
      'The rest of the buffalo is in the next photo.',
      'It has seen Farmers come and go. Mostly go.',
      'It moved once today. You missed it.',
    ],
    [
      'Real dog. It thought you called.',
      'Who is a good boy? He is. That was the whole case.',
      'It followed you because it likes you. Liked.',
      'The only one here who enjoys the job.',
      'Nobody can fake a tail like that.',
      'You will be forgiven in about three seconds.',
      'You photographed your own dog.',
    ],
    [
      'Real cat. You have woken the management.',
      'It noticed the flash. It has moved on.',
      'The farm is in this one’s name.',
      'Fully booked today: lying down.',
      'It has nothing to hide. It just will not tell you.',
      'Nobody human has ever been this comfortable.',
      'It will allow one copy.',
    ],
    [
      'Real rabbit. It stood still because of you.',
      'It saw everything and will testify to nothing.',
      'Forty-two brothers and sisters confirm the story.',
      'The photo is sharp. The rabbit is trembling.',
      'Please do not ask where the carrots went.',
      'It moves house after every photo.',
      'Those ears heard you coming last week.',
    ],
  ],
};

const CAUGHT: Record<Lang, readonly string[]> = {
  vi: [
    '{n} ơi, đuôi lòi ra kìa.',
    'Diễn sâu lắm. Mà sâu chưa tới.',
    'Con {sp} này đứng như đang thiếu tiền nhà.',
    'Khai mau: {sp} nhà ai?',
    'Bằng chứng số một: cái mặt này.',
    'Vở diễn rất hay. Hạ màn.',
    '{sp^} thật không ai tạo dáng vậy hết.',
  ],
  en: [
    '{n}, your tail is showing.',
    'Committed to the role. Not committed enough.',
    'That {sp} stands like it has rent due.',
    'No {sp} poses like that. Not one.',
    'Exhibit A: this face.',
    'Lovely performance. Curtain.',
  ],
};

const SURVIVOR: Record<Lang, readonly string[]> = {
  vi: [
    '{n} đứng ngay đó. Suốt từ đầu tới cuối.',
    'Nhân viên của tháng: {n}, bộ phận {sp}.',
    'Con {sp} này xứng đáng được tăng khẩu phần.',
    'Diễn đạt tới mức lũ {sp} đòi kết nạp.',
    'Tối nay {n} ngủ luôn trong chuồng cho tiện.',
  ],
  en: [
    '{n} was right there. The entire time.',
    'Employee of the month: {n}, {sp} department.',
    'This {sp} deserves a raise.',
    'So convincing, the {sps} held a vote.',
    '{n} may as well sleep in the barn now.',
  ],
};

/** From the boxes on the posts: nobody composed these, and nobody knows what is in them. */
const TRAP: Record<Lang, readonly string[]> = {
  vi: ['Máy tự chụp. Máy không bình luận.', 'Chụp lúc không ai kịp chuẩn bị.', 'Nhân vật chính: cái hàng rào.', 'Hai mươi giây một tấm. Nghệ thuật cần kỷ luật.', 'Không ai tạo dáng. Vậy mới là nghệ thuật.', 'Hơi lệch. Cái cột nói tại gió.'],
  en: ['Taken by a box. The box has no comment.', 'Nobody was ready.', 'Starring: the fence.', 'One every twenty seconds. Art takes discipline.', 'Nobody posed. That is the charm of it.', 'Slightly crooked. The post blames the wind.'],
};
const GROUP: Record<Lang, readonly string[]> = {
  vi: ['Cả nhà đông đủ. Có đứa không phải người nhà.', 'Một, hai, ba, cười. Không ai cười.', 'Ảnh gia đình. Ai cũng nhắm mắt, như mọi năm.', 'Đứng sát vô. Sát nữa. Thôi, đủ rồi.', 'Treo phòng khách được. Phòng khách của người khác.', 'Họ hàng xa. Có đứa xa lắm.'],
  en: ['The whole family. Some of it is not family.', 'One, two, three, smile. Nobody smiled.', 'Family photo. Eyes shut, like every year.', 'Closer together. Closer. That will do.', 'Fit for the living room. Somebody else’s.', 'Distant relatives. Some very distant.'],
};

const SP: Record<Lang, readonly string[]> = { vi: ['gà', 'vịt', 'heo', 'dê', 'ngỗng', 'cừu', 'trâu', 'chó', 'mèo', 'thỏ'], en: ['chicken', 'duck', 'pig', 'goat', 'goose', 'sheep', 'buffalo', 'dog', 'cat', 'rabbit'] };
/** English plurals, for those that go their own way. */
const MANY: Record<string, string> = { goose: 'geese', sheep: 'sheep', buffalo: 'buffalo' };
const many = (one: string): string => MANY[one] ?? `${one}s`;
/** One of them, and lots of them, as they stand in the middle of a sentence. Vietnamese does not make a difference. */
export const spWords = (sp: Species, lang: Lang): { sp: string; sps: string } => ({ sp: SP[lang][sp], sps: lang === 'en' ? many(SP[lang][sp]) : SP[lang][sp] });
const NOBODY: Record<Lang, string> = { vi: 'Bạn gì đó', en: 'Somebody' };

export function caption(kind: CaptionKind, sp: Species, index: number, lang: Lang, name?: string): string {
  const list = kind === 'wrong' ? WRONG[lang][sp] : { caught: CAUGHT, survivor: SURVIVOR, trap: TRAP, group: GROUP }[kind][lang];
  const one = SP[lang][sp], n = list.length;
  return list[((Math.trunc(index) % n) + n) % n]
    .replace('{sp^}', () => one[0].toUpperCase() + one.slice(1)).replace('{sps}', () => many(one)).replace('{sp}', () => one)
    .replace('{n}', () => name?.trim() || NOBODY[lang]);
}
