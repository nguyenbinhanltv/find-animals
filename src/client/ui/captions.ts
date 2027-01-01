// What the printer writes under a photo. Each language is written for itself, not translated.
// {n} = nickname, {sp} = species, {sps} = plural (English only).
import type { Lang } from '../../shared/protocol.ts';
import type { Species } from '../../shared/species.ts';

export type CaptionKind = 'wrong' | 'caught' | 'survivor';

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

const SP: Record<Lang, readonly string[]> = { vi: ['gà', 'vịt', 'heo', 'dê'], en: ['chicken', 'duck', 'pig', 'goat'] };
const NOBODY: Record<Lang, string> = { vi: 'Bạn gì đó', en: 'Somebody' };

export function caption(kind: CaptionKind, sp: Species, index: number, lang: Lang, name?: string): string {
  const list = kind === 'wrong' ? WRONG[lang][sp] : (kind === 'caught' ? CAUGHT : SURVIVOR)[lang];
  const one = SP[lang][sp], n = list.length;
  return list[((Math.trunc(index) % n) + n) % n]
    .replace('{sp^}', () => one[0].toUpperCase() + one.slice(1)).replace('{sps}', () => `${one}s`).replace('{sp}', () => one)
    .replace('{n}', () => name?.trim() || NOBODY[lang]);
}
