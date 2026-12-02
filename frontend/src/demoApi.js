// Демо-режим: данные в памяти, повторяет ответы Django API. Только для просмотра.
import { parseLines as P } from './utils.js';

const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };

export function createDemoApi() {
  let n = 1000;
  const id = () => ++n;
  const now = () => new Date().toISOString();
  const db = {
    courses: [
      { id: 1, title: 'Арабский язык с нуля', level: 'Начальный', description: 'Основной курс школы: чтение, грамматика и разговор по главам.', sort: 1, show_in_catalog: true },
      { id: 2, title: 'Разговорный арабский', level: 'Средний', description: 'Живые диалоги на каждый день и практика в парах.', sort: 2, show_in_catalog: true },
      { id: 3, title: 'Курс для преподавателей', level: 'Продвинутый', description: 'Методика обучения арабскому с нуля для будущих преподавателей.', sort: 3, show_in_catalog: true },
      { id: 4, title: 'Индивидуальные занятия', level: 'Любой', description: 'Занятия один на один с преподавателем в удобное время.', sort: 4, show_in_catalog: true },
    ],
    users: [
      { id: 1, full_name: 'Амина Рашидова', login: 'director@darularqam.uz', phone: '+998 90 111 11 11', role: 'admin', group: null },
      { id: 2, telegram: true, full_name: 'Устаза Фатима', login: 'fatima@darularqam.uz', phone: '+998 90 222 22 22', role: 'teacher', group: null },
      { id: 3, full_name: 'Устаза Халима', login: 'halima@darularqam.uz', phone: '+998 90 333 33 33', role: 'teacher', group: null },
      { id: 10, telegram: true, full_name: 'Марьям Юсупова', login: 'maryam@mail.ru', phone: '+998 90 000 00 01', role: 'student', group: 1, date_joined: '2026-10-01' },
      { id: 11, full_name: 'Хадиджа Каримова', login: 'khadija@mail.ru', phone: '+998 90 000 00 02', role: 'student', group: 1, date_joined: '2026-10-02' },
      { id: 12, full_name: 'Сумайя Ахмедова', login: '+998900000004', phone: '+998 90 000 00 04', role: 'student', group: 1, date_joined: '2026-10-05' },
      { id: 13, full_name: 'Зайнаб Алиева', login: 'zaynab@mail.ru', phone: '@zaynab', role: 'student', group: null, date_joined: '2026-11-28' },
      { id: 14, full_name: 'Аиша Назарова', login: 'aisha@mail.ru', phone: '+998 90 000 00 05', role: 'student', group: 2, date_joined: '2026-11-10' },
      { id: 15, full_name: 'Асия Турсунова', login: 'asiya@mail.ru', phone: '+998 90 000 00 06', role: 'student', group: 3, date_joined: '2026-11-03' },
      { id: 16, full_name: 'Мадина Расулова', login: 'madina@mail.ru', phone: '+998 90 000 00 07', role: 'student', group: 1, date_joined: '2026-10-03' },
      { id: 17, full_name: 'Фатима Рахимова', login: 'fatima.r@mail.ru', phone: '+998 90 000 00 08', role: 'student', group: 1, date_joined: '2026-10-04' },
      { id: 18, full_name: 'Халима Саидова', login: 'halima.s@mail.ru', phone: '+998 90 000 00 09', role: 'student', group: 1, date_joined: '2026-10-06' },
      { id: 19, full_name: 'Мунира Каримова', login: 'munira@mail.ru', phone: '+998 90 000 00 10', role: 'student', group: 3, date_joined: '2026-11-04' },
      { id: 20, full_name: 'Лейла Исмаилова', login: 'leyla@mail.ru', phone: '+998 90 000 00 11', role: 'student', group: 3, date_joined: '2026-11-05' },
      { id: 21, full_name: 'Нигора Алимова', login: 'nigora@mail.ru', phone: '+998 90 000 00 12', role: 'student', group: 4, date_joined: '2026-11-15' },
    ],
    groups: [
      { id: 1, name: 'Группа «Нур» — утро', kind: 'group', course: 1, teacher: 2, current: 2, unlocked: 2, invite_code: 'nur7Kd2xQ', package_size: 12, remind_after: 8, package_no: 2, schedule: 'Пн, Ср, Пт · 9:00', lesson_days: [0, 2, 4], lesson_time: '09:00', meeting_url: 'https://example.com/zoom-nur', price: 3000, teacher_rate: 1500, teacher_rate_type: 'lesson' },
      { id: 2, name: 'Индивидуально — Аиша', kind: 'individual', course: 1, teacher: 2, current: 3, unlocked: 3, invite_code: 'ai8Pq1Lm', package_size: 8, remind_after: 6, package_no: 1, schedule: 'Вт, Чт · 18:00', lesson_days: [1, 3], lesson_time: '18:00', meeting_url: '', price: 6000, teacher_rate: 2000, teacher_rate_type: 'lesson' },
      { id: 4, name: 'Индивидуально — Нигора', kind: 'individual', course: 1, teacher: 3, current: 1, unlocked: 1, invite_code: 'ng5Rt2Wq', package_size: 8, remind_after: 6, package_no: 1, schedule: 'Сб · 11:00', lesson_days: [5], lesson_time: '11:00', meeting_url: '', price: 5000, teacher_rate: 3000, teacher_rate_type: 'month' },
      { id: 3, name: 'Группа «Сабр» — вечер', kind: 'group', course: 1, teacher: 3, current: 1, unlocked: 1, invite_code: 'sb3Xy9Tt', package_size: 12, remind_after: 8, package_no: 1, schedule: 'Пн, Ср, Пт · 19:30', lesson_days: [0, 2, 4], lesson_time: '19:30', meeting_url: '', price: 3000, teacher_rate: 10000, teacher_rate_type: 'month' },
    ],
    lessons: [],
    charges: [],
    pays: [],
    payouts: [],
    chapters: [
      { id: 1, course: 1, num: 1, title: 'Знакомство',
        words: P('أَنَا — я\nأَنْتِ — ты (ж.)\nاِسْمِي — меня зовут\nطَالِبَةٌ — студентка\nمُعَلِّمَةٌ — учительница\nنَعَمْ — да\nلَا — нет'),
        extra: P('صَدِيقَةٌ — подруга\nمِنْ — из'),
        phrases: P('اَلسَّلَامُ عَلَيْكُمْ — Мир вам\nمَا اسْمُكِ؟ — Как тебя зовут?\nاِسْمِي مَرْيَمُ — Меня зовут Марьям\nكَيْفَ حَالُكِ؟ — Как у тебя дела?'),
        dialogue: P('اَلسَّلَامُ عَلَيْكُمْ — Мир вам!\nوَعَلَيْكُمُ السَّلَامُ — И вам мир!\nمَا اسْمُكِ؟ — Как тебя зовут?\nاِسْمِي مَرْيَمُ، وَأَنْتِ؟ — Меня зовут Марьям, а тебя?\nاِسْمِي خَدِيجَةُ — Меня зовут Хадиджа\nكَيْفَ حَالُكِ؟ — Как у тебя дела?\nأَنَا بِخَيْرٍ، اَلْحَمْدُ لِلّٰهِ — Хорошо, хвала Аллаhу'),
        homework: 'Выучить слова главы. Записать голосовое: представьтесь по-арабски (3–4 предложения).' },
      { id: 2, course: 1, num: 2, title: 'В классе',
        words: P('كِتَابٌ — книга\nقَلَمٌ — ручка\nبَابٌ — дверь\nمَكْتَبٌ — письменный стол\nكُرْسِيٌّ — стул\nسَبُّورَةٌ — доска\nهٰذَا — это (м.)\nهٰذِهِ — это (ж.)'),
        extra: P('دَفْتَرٌ — тетрадь\nنَافِذَةٌ — окно\nحَقِيبَةٌ — сумка'),
        phrases: P('مَا هٰذَا؟ — Что это?\nهٰذَا قَلَمٌ — Это ручка\nهٰذِهِ سَبُّورَةٌ — Это доска\nأَيْنَ الْكِتَابُ؟ — Где книга?\nاَلْكِتَابُ عَلَى الْمَكْتَبِ — Книга на столе'),
        dialogue: P('مَا هٰذَا يَا مَرْيَمُ؟ — Что это, Марьям?\nهٰذَا كِتَابٌ — Это книга\nوَمَا هٰذِهِ؟ — А что это?\nهٰذِهِ حَقِيبَةٌ — Это сумка\nأَيْنَ الْقَلَمُ؟ — Где ручка?\nاَلْقَلَمُ عَلَى الْمَكْتَبِ — Ручка на столе'),
        homework: 'Напишите 5 предложений с هٰذَا / هٰذِهِ про предметы у вас дома. Сфотографируйте тетрадь.' },
      { id: 3, course: 1, num: 3, title: 'Моя семья',
        words: P('أَبٌ — отец\nأُمٌّ — мать\nأَخٌ — брат\nأُخْتٌ — сестра\nاِبْنٌ — сын\nبِنْتٌ — дочь, девочка\nبَيْتٌ — дом'),
        extra: P('جَدٌّ — дедушка\nجَدَّةٌ — бабушка'),
        phrases: P('هٰذِهِ أُمِّي — Это моя мама\nأَيْنَ أَخُوكِ؟ — Где твой брат?\nأَخِي فِي الْبَيْتِ — Мой брат дома'),
        dialogue: P('مَنْ هٰذِهِ؟ — Кто это?\nهٰذِهِ أُخْتِي — Это моя сестра\nوَمَنْ هٰذَا؟ — А кто это?\nهٰذَا أَبِي — Это мой папа'),
        homework: 'Расскажите о своей семье по-арабски (5 предложений), можно голосовым.' },
      { id: 4, course: 1, num: 4, title: 'Дом и комнаты', words: P('غُرْفَةٌ — комната\nمَطْبَخٌ — кухня'), extra: [], phrases: [], dialogue: [], homework: '' },
      { id: 5, course: 1, num: 5, title: 'Еда и напитки', words: P('مَاءٌ — вода\nخُبْزٌ — хлеб'), extra: [], phrases: [], dialogue: [], homework: '' },
      { id: 6, course: 1, num: 6, title: 'Время и дни недели', words: P('يَوْمٌ — день\nسَاعَةٌ — час'), extra: [], phrases: [], dialogue: [], homework: '' },
    ],
    tasks: [],
    recordings: [
      { id: 2, group: 1, chapter_num: 2, title: 'Урок 2 — предметы в классе', url: 'https://example.com/zapis-uroka-2', created_at: '2026-11-17T18:00' },
      { id: 1, group: 1, chapter_num: 1, title: 'Урок 1 — знакомство', url: 'https://example.com/zapis-uroka-1', created_at: '2026-11-10T18:00' },
    ],
    homework: [
      { id: 3, student: 11, chapter: 2, text: 'هٰذَا مَكْتَبٌ. هٰذِهِ سَبُّورَةٌ. هٰذَا دَفْتَرٌ.', files: [], status: 'pending', teacher_comment: '', ai_comment: '', created_at: '2026-11-27T09:30', reviewed_at: null },
      { id: 2, student: 10, chapter: 2, text: 'هٰذَا كِتَابٌ.\nهٰذَا قَلَمٌ.\nهٰذِهِ بَابٌ.\nهٰذَا كُرْسِيٌّ.\nهٰذِهِ حَقِيبَةٌ.', files: [], status: 'pending', teacher_comment: '', ai_comment: '', created_at: '2026-11-26T21:10', reviewed_at: null },
      { id: 4, student: 15, chapter: 1, text: 'اِسْمِي آسِيَا. أَنَا طَالِبَةٌ.', files: [], status: 'pending', teacher_comment: '', ai_comment: '', created_at: '2026-11-28T19:00', reviewed_at: null },
      { id: 1, student: 10, chapter: 1, text: 'اِسْمِي مَرْيَمُ. أَنَا طَالِبَةٌ. أَنَا مِنْ طَشْقَنْدَ.', files: [], status: 'approved', teacher_comment: 'Отлично, Марьям! Всё написано верно, харакаты на месте.', ai_comment: '', created_at: '2026-11-12T10:00', reviewed_at: '2026-11-12T18:00' },
    ],
    settings: { school_name: 'Darul Arqam', contact_url: 'https://t.me/', currency: '₽', bot_username: 'darul_arqam_bot', week_words_count: 3, week_words_days: 7, arabic_font: 'scheherazade', ai_mode: 'manual', ai_key: '', ai_provider: 'gemini', gemini_key: 'demo' },
    applications: [
      { id: 1, full_name: 'Сафия Каримова', phone: '+998 90 123 45 67', course: 2, comment: 'Хочу вечером, после работы', status: 'new', created_at: '2026-11-28T15:20' },
      { id: 2, full_name: 'Робия Усманова', phone: '@robiya', course: 4, comment: '', status: 'done', created_at: '2026-11-20T11:00' },
    ],
    stories: [
      { id: 1, title: 'Марьям идёт в школу', level: 'Начальный', sort: 1, audio_url: '',
        text: 'هٰذِهِ مَرْيَمُ. مَرْيَمُ طَالِبَةٌ. تَذْهَبُ مَرْيَمُ إِلَى الْمَدْرَسَةِ صَبَاحًا.\nفِي الْحَقِيبَةِ كِتَابٌ وَقَلَمٌ وَدَفْتَرٌ. اَلْمُعَلِّمَةُ فِي الْفَصْلِ.',
        translation: 'Это Марьям. Марьям — студентка. Марьям утром идёт в школу.\nВ сумке книга, ручка и тетрадь. Учительница в классе.',
        glossary: P('هٰذِهِ — это (ж.)\nمَرْيَمُ — Марьям\nطَالِبَةٌ — студентка\nتَذْهَبُ — идёт\nإِلَى — в, к\nالْمَدْرَسَةِ — школа\nصَبَاحًا — утром\nفِي — в\nالْحَقِيبَةِ — сумка\nكِتَابٌ — книга\nقَلَمٌ — ручка\nدَفْتَرٌ — тетрадь\nالْمُعَلِّمَةُ — учительница\nالْفَصْلِ — класс') },
      { id: 2, title: 'Моя семья', level: 'Начальный', sort: 2, audio_url: '',
        text: 'هٰذَا بَيْتِي. فِي الْبَيْتِ أَبِي وَأُمِّي وَأُخْتِي. أَخِي فِي الْمَسْجِدِ. نَحْنُ عَائِلَةٌ سَعِيدَةٌ، اَلْحَمْدُ لِلّٰهِ.',
        translation: 'Это мой дом. Дома мой папа, моя мама и моя сестра. Мой брат в мечети. Мы счастливая семья, хвала Аллаhу.',
        glossary: P('هٰذَا — это (м.)\nبَيْتِي — мой дом\nالْبَيْتِ — дом\nأَبِي — мой папа\nأُمِّي — моя мама\nأُخْتِي — моя сестра\nأَخِي — мой брат\nالْمَسْجِدِ — мечеть\nنَحْنُ — мы\nعَائِلَةٌ — семья\nسَعِيدَةٌ — счастливая\nاَلْحَمْدُ لِلّٰهِ — хвала Аллаhу') },
    ],
    activity: [],
    cards: [],
    results: [],
    sections: [{ id: 1, title: 'Грамматика', sort: 1 }, { id: 2, title: 'Словари', sort: 2 }, { id: 3, title: 'Чтение и рассказы', sort: 3 }, { id: 4, title: 'Коран и таджвид', sort: 4 }, { id: 5, title: 'Для преподавателей', sort: 5 }],
    books: [
      { id: 1, section: 1, title: 'Мединский курс арабского языка. Том 1', author: 'д-р В. Абдуррахим', level: 'Начальный', description: 'Основа грамматики: указательные местоимения, род, идафа.', url: 'https://example.com/medina-1' },
      { id: 2, section: 1, title: 'Таблицы спряжения глаголов', author: 'Darul Arqam', level: 'Любой', description: 'Шпаргалка по прошедшему и настоящему времени.', url: 'https://example.com/tablicy' },
      { id: 3, section: 2, title: 'Арабско-русский словарь', author: 'Х. К. Баранов', level: 'Любой', description: 'Классический словарь, удобен для поиска по корню.', url: 'https://example.com/baranov' },
      { id: 4, section: 3, title: 'Короткие рассказы для начинающих', author: 'Darul Arqam', level: 'Начальный', description: '20 маленьких историй с огласовками и переводом.', url: 'https://example.com/rasskazy' },
      { id: 5, section: 3, title: '100 арабских фраз на каждый день', author: 'Darul Arqam', level: 'Начальный', description: 'Справочник школы с фразами для разговора.', url: 'https://example.com/100-fraz' },
      { id: 6, section: 4, title: 'Правила таджвида в таблицах', author: 'Darul Arqam', level: 'Средний', description: 'Махраджи букв, мадды и правила нуна с сукуном.', url: 'https://example.com/tadjvid' },
      { id: 7, section: 5, title: 'Методика: первые 10 уроков', author: 'Darul Arqam', level: 'Для преподавателей', description: 'Как вести начальную группу: планы уроков и игры.', url: 'https://example.com/metodika' },
    ],
  };
  // проведённые уроки: в «Нур» 9 из 12 во 2-м абонементе — значит, пора напоминать об оплате
  const L = (group, package_no, k, num) => { const g = db.groups.find((x) => x.id === group); db.lessons.push({ id: id(), group, package_no, date: day(k), chapter_num: num, note: '', marked_by: g.teacher, teacher: g.teacher, teacher_fee: g.teacher_rate_type === 'lesson' ? g.teacher_rate : 0, absent: k % 4 === 1 ? [18] : k % 5 === 2 ? [12] : [], created_at: now() }); };
  for (let k = 0; k < 12; k++) L(1, 1, 75 - k * 3, 1);
  for (let k = 0; k < 9; k++) L(1, 2, 28 - k * 3, k < 5 ? 1 : 2);
  for (let k = 0; k < 3; k++) L(2, 1, 14 - k * 4, 3);
  for (let k = 0; k < 4; k++) L(3, 1, 12 - k * 3, 1);
  for (let k = 0; k < 2; k++) L(4, 1, 8 - k * 4, 1);

  const ROLE_USER = { student: 10, newbie: 13, teacher: 2, admin: 1 };
  let role = 'student';
  const me = () => db.users.find((u) => u.id === ROLE_USER[role]);
  const myRole = () => me().role;
  const isT = () => ['teacher', 'admin'].includes(myRole());
  const isA = () => myRole() === 'admin';
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const nameOf = (uid) => db.users.find((u) => u.id === uid)?.full_name || '';
  const groupOf = (u) => db.groups.find((g) => g.id === u.group) || null;
  const myGroups = () => (isA() ? db.groups : db.groups.filter((g) => g.teacher === me().id));
  const courseTitle = (cid) => db.courses.find((c) => c.id === cid)?.title || '';
  const maxNum = (cid) => Math.max(0, ...db.chapters.filter((c) => c.course === cid).map((c) => c.num));
  const isOpen = (ch) => { if (isT()) return true; const g = groupOf(me()); return !!g && g.course === ch.course && ch.num <= g.unlocked; };
  const done = (g) => db.lessons.filter((l) => l.group === g.id && l.package_no === g.package_no).length;
  // месяцы: '2026-11'
  const monthOf = (d) => String(d).slice(0, 7);
  const shiftMonth = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const thisMonth = monthOf(day(0));
  // начисления ученицам: за текущий месяц, после урока-напоминания — и за следующий
  const ensureCharges = (g) => {
    if (!g.price) return;
    const ms = [thisMonth, ...(done(g) >= g.remind_after ? [shiftMonth(thisMonth, 1)] : [])];
    db.users.filter((u) => u.role === 'student' && u.group === g.id).forEach((u) => ms.forEach((m) => {
      if (!db.charges.some((c) => c.student === u.id && c.group === g.id && c.period === m)) db.charges.push({ id: id(), student: u.id, group: g.id, period: m, amount: g.price });
    }));
  };
  const chData = (c) => {
    const ps = db.pays.filter((p) => p.charge === c.id).sort((a, b) => b.paid_at.localeCompare(a.paid_at));
    const paidSum = ps.reduce((t, p) => t + p.amount, 0);
    return { ...c, paid: paidSum, left: Math.max(0, c.amount - paidSum), payments: ps };
  };
  const sums = (list, due = 'amount') => ({ due: list.reduce((t, i) => t + i[due], 0), paid: list.reduce((t, i) => t + i.paid, 0), left: list.reduce((t, i) => t + i.left, 0) });
  const billing = (uid) => { const ch = db.charges.filter((c) => c.student === uid).map(chData).map((c) => ({ ...c, group_name: db.groups.find((g) => g.id === c.group)?.name || '' })).sort((a, b) => b.period.localeCompare(a.period)); return { charges: ch, ...sums(ch) }; };
  const teacherMonth = (tid, m) => {
    const ls = db.lessons.filter((l) => l.teacher === tid && monthOf(l.date) === m);
    const gids = new Set([...db.groups.filter((g) => g.teacher === tid).map((g) => g.id), ...ls.map((l) => l.group)]);
    const rows = db.groups.filter((g) => gids.has(g.id)).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)).map((g) => {
      const n = ls.filter((l) => l.group === g.id).length;
      const earned = g.teacher_rate_type === 'month' ? (g.teacher === tid ? g.teacher_rate : 0) : ls.filter((l) => l.group === g.id).reduce((t, l) => t + l.teacher_fee, 0);
      return { group: g.id, name: g.name, kind: g.kind, schedule: g.schedule, lessons: n, rate: g.teacher_rate, rate_type: g.teacher_rate_type, earned };
    });
    const pays = db.payouts.filter((p) => p.teacher === tid && p.period === m).sort((a, b) => b.paid_at.localeCompare(a.paid_at));
    const earned = rows.reduce((t, r) => t + r.earned, 0), paid = pays.reduce((t, p) => t + p.amount, 0);
    return { period: m, groups: rows, earned, paid, left: Math.max(0, earned - paid), payouts: pays };
  };
  const teacherDebt = (tid, upto) => { let t = 0; for (let m = shiftMonth(upto, -3); m <= upto; m = shiftMonth(m, 1)) { const x = teacherMonth(tid, m); t += x.earned - x.paid; } return Math.max(0, t); };
  const groupOut = (g) => ({
    ...g, course_title: courseTitle(g.course), teacher_name: nameOf(g.teacher), max_num: maxNum(g.course),
    progress: { package_no: g.package_no, size: g.package_size, done: done(g), remind_after: g.remind_after },
    members: isT() ? db.users.filter((u) => u.group === g.id).map((u) => ({ id: u.id, full_name: u.full_name })) : undefined,
    price: isA() ? g.price : undefined,
    teacher_rate: isT() ? g.teacher_rate : undefined, teacher_rate_type: isT() ? g.teacher_rate_type : undefined,
  });
  const hwOut = (h) => { const ch = db.chapters.find((c) => c.id === h.chapter); const sg = groupOf(db.users.find((u) => u.id === h.student) || {}); return { ...h, student_name: nameOf(h.student), group_name: sg?.name || '', teacher_name: sg ? nameOf(sg.teacher) : '', chapter_num: ch?.num ?? null, chapter_title: ch?.title || '' }; };
  const studentOut = (u) => { const g = groupOf(u); const ls = g ? db.lessons.filter((l) => l.group === g.id) : []; return { ...u, absences: ls.filter((l) => (l.absent || []).includes(u.id)).length, lessons_total: ls.length, telegram: !!u.telegram, group_name: g?.name || '', teacher_name: g ? nameOf(g.teacher) : '', hw_total: db.homework.filter((h) => h.student === u.id).length, hw_approved: db.homework.filter((h) => h.student === u.id && h.status === 'approved').length }; };
  const ok = async (x) => { await new Promise((r) => setTimeout(r, 90)); return x === undefined ? null : clone(x); };
  const fail = (m) => { throw new Error(m); };

  // стартовые счета и оплаты для демо
  const prev = shiftMonth(thisMonth, -1);
  db.users.filter((u) => u.role === 'student' && [1, 3].includes(u.group)).forEach((u) => { const c = { id: id(), student: u.id, group: u.group, period: prev, amount: 3000 }; db.charges.push(c); if (u.id !== 18) db.pays.push({ id: id(), charge: c.id, amount: 3000, paid_at: `${prev}-03`, note: '' }); });
  db.groups.forEach(ensureCharges);
  const payFor = (sid, gid, m, amount, ago, note = '') => { const c = db.charges.find((x) => x.student === sid && x.group === gid && x.period === m); if (c) db.pays.push({ id: id(), charge: c.id, amount, paid_at: day(ago), note }); };
  [10, 11, 16, 17].forEach((sid) => payFor(sid, 1, thisMonth, 3000, 25));
  payFor(12, 1, thisMonth, 1500, 20, 'первая часть');
  payFor(11, 1, shiftMonth(thisMonth, 1), 3000, 2);
  payFor(14, 2, thisMonth, 6000, 15);
  payFor(15, 3, thisMonth, 3000, 12);
  payFor(20, 3, thisMonth, 1000, 10, 'остальное до пятницы');
  payFor(21, 4, thisMonth, 3500, 9);
  db.payouts.push({ id: id(), teacher: 2, period: prev, amount: 18000, paid_at: `${thisMonth}-02`, note: 'перевод на карту' });
  db.payouts.push({ id: id(), teacher: 2, period: thisMonth, amount: 5000, paid_at: day(6), note: 'аванс' });
  db.payouts.push({ id: id(), teacher: 3, period: prev, amount: 13000, paid_at: `${thisMonth}-02`, note: '' });

  // серия: Марьям занималась последние 5 дней и раньше 3 дня подряд
  [0, 1, 2, 3, 4, 9, 10, 11].forEach((k) => db.activity.push({ user: 10, date: day(k) }));
  db.chapters.filter((c) => c.num <= 2).flatMap((c) => c.words).forEach((w, k) => db.cards.push({ user: 10, ar: w.ar, ru: w.ru, box: k % 5, due: day(k % 3 === 0 ? 0 : -3) }));
  [['quiz', 9, 10], ['pairs', 6, 6], ['cards', 7, 8], ['order', 4, 5]].forEach(([game, score, total]) => db.results.push({ user: 10, game, score, total }));
  const weekWords = (g) => {
    if (!g) return null;
    const cnt = Math.max(1, +db.settings.week_words_count), days = Math.max(1, +db.settings.week_words_days);
    const chs = db.chapters.filter((c) => c.course === g.course && c.num <= g.unlocked).sort((a, b) => b.num - a.num);
    const cur = chs.find((c) => c.num === g.current) || chs[0];
    if (!cur) return null;
    let pool = [...cur.words, ...cur.extra];
    chs.forEach((c) => { if (pool.length < cnt * 2 && c.id !== cur.id) pool = pool.concat(c.words); });
    const dayNo = Math.floor((Date.now() - Date.UTC(2024, 0, 1)) / 864e5);
    const idx = Math.floor(dayNo / days), start = (idx * cnt + g.id * 7) % pool.length;
    const from = new Date(Date.UTC(2024, 0, 1) + idx * days * 864e5);
    const until = new Date(from.getTime() + (days - 1) * 864e5);
    return { words: Array.from({ length: Math.min(cnt, pool.length) }, (_, k) => pool[(start + k) % pool.length]), chapter_num: cur.num, chapter_title: cur.title, from: from.toISOString().slice(0, 10), until: until.toISOString().slice(0, 10) };
  };
  const streakOf = (uid) => { const set = new Set(db.activity.filter((a) => a.user === uid).map((a) => a.date)); let d = new Date(); let n = 0; const iso = (x) => x.toISOString().slice(0, 10); if (!set.has(iso(d))) d.setDate(d.getDate() - 1); while (set.has(iso(d))) { n++; d.setDate(d.getDate() - 1); } return n; };

  return {
    demo: true,
    role: () => role,
    setRole: (r) => { role = r; },
    async me() {
      if (role === 'guest') return ok(null);
      const u = me(); const g = myRole() === 'student' ? groupOf(u) : null;
      if (myRole() === 'student' && !db.activity.some((a) => a.user === u.id && a.date === day(0))) db.activity.push({ user: u.id, date: day(0) });
      return ok({ ...u, group: g && { ...g, course_title: courseTitle(g.course), teacher_name: nameOf(g.teacher) },
        subscription: g && { package_no: g.package_no, size: g.package_size, done: done(g), remind_after: g.remind_after,
          lessons: db.lessons.filter((l) => l.group === g.id && l.package_no === g.package_no).sort((a, b) => a.date.localeCompare(b.date)).map((l) => ({ ...l, absent: (l.absent || []).includes(u.id) })) },
        billing: myRole() === 'student' ? billing(u.id) : null, week_words: weekWords(g), telegram: !!u.telegram });
    },
    async login(login) { role = /admin|director|руковод/i.test(login) ? 'admin' : /teacher|fatima|устаз/i.test(login) ? 'teacher' : 'student'; return this.me(); },
    async register(d) { const u = db.users.find((x) => x.id === 13); Object.assign(u, { full_name: d.full_name || u.full_name, phone: d.phone || u.phone, login: d.email || u.login, group: null }); role = 'newbie'; return this.me(); },
    async logout() { role = 'guest'; },
    config: () => { const { ai_key: ck, gemini_key: gk, ...rest } = db.settings; const k = rest.ai_provider === 'gemini' ? gk : ck; return ok({ ...rest, ai_enabled: !!k, ai_mode: k ? rest.ai_mode : 'manual', bot: db.settings.bot_username, telegram_enabled: true }); },
    async inviteInfo(code) { const g = db.groups.find((x) => x.invite_code === code) || fail('Ссылка устарела'); return ok({ name: g.name, course_title: courseTitle(g.course), teacher_name: nameOf(g.teacher) }); },
    async join(code) { const g = db.groups.find((x) => x.invite_code === code) || fail('Ссылка устарела — попросите преподавателя прислать новую'); me().group = g.id; ensureCharges(g); return this.me(); },
    async chapters() {
      const g = groupOf(me());
      const list = isT() ? db.chapters : db.chapters.filter((c) => g && c.course === g.course);
      return ok(list.map((c) => { const open = isOpen(c); const base = { id: c.id, course: c.course, course_title: courseTitle(c.course), num: c.num, title: c.title, open }; return open ? { word_audio: {}, ...c, ...base } : base; })
        .sort((a, b) => a.course - b.course || a.num - b.num));
    },
    async saveChapter(ch) { if (ch.id) { Object.assign(db.chapters.find((c) => c.id === ch.id), ch); return ok(ch); } const nc = { word_audio: {}, audio_url: '', ...ch, id: id() }; db.chapters.push(nc); return ok(nc); },
    async deleteChapter(cid) { db.chapters = db.chapters.filter((c) => c.id !== cid); },
    async groups() { if (isT()) return ok(myGroups().map(groupOut)); const g = groupOf(me()); return ok(g ? [groupOut(g)] : []); },
    async saveGroup(g) {
      if (!isA()) { delete g.price; delete g.teacher_rate; delete g.teacher_rate_type; }
      if (g.id) {
        const cur = db.groups.find((x) => x.id === g.id); const oldPrice = cur.price; Object.assign(cur, g);
        if (g.price !== undefined && +g.price !== oldPrice) { db.charges.forEach((c) => { if (c.group === cur.id && c.period >= thisMonth && !db.pays.some((p) => p.charge === c.id)) c.amount = cur.price; }); ensureCharges(cur); }
        return ok(g);
      }
      else db.groups.push({ current: 1, unlocked: 1, package_no: 1, package_size: 12, remind_after: 8, kind: 'group', schedule: '', price: 0, teacher_rate: 0, teacher_rate_type: 'lesson', ...g, teacher: isA() && g.teacher ? g.teacher : me().id, id: id(), invite_code: Math.random().toString(36).slice(2, 11) });
      ensureCharges(db.groups[db.groups.length - 1]);
      return ok(g);
    },
    async deleteGroup(gid) { db.groups = db.groups.filter((g) => g.id !== gid); db.users.forEach((u) => { if (u.group === gid) u.group = null; }); },
    async openNext(gid) { const g = db.groups.find((x) => x.id === gid); if (g.unlocked < maxNum(g.course)) { g.unlocked++; g.current = g.unlocked; } return ok(groupOut(g)); },
    async closeLast(gid) { const g = db.groups.find((x) => x.id === gid); if (g.unlocked > 1) { g.unlocked--; g.current = Math.min(g.current, g.unlocked); } return ok(groupOut(g)); },
    async newInvite(gid) { db.groups.find((x) => x.id === gid).invite_code = Math.random().toString(36).slice(2, 11); },
    async markLesson(gid, d) {
      const g = db.groups.find((x) => x.id === gid);
      if (done(g) >= g.package_size) g.package_no++;
      db.lessons.unshift({ id: id(), group: gid, package_no: g.package_no, date: d.date || day(0), chapter_num: d.chapter_num || g.current, note: d.note || '', absent: d.absent || [], marked_by: me().id, teacher: g.teacher, teacher_fee: g.teacher_rate_type === 'lesson' ? g.teacher_rate : 0, created_at: now() });
      ensureCharges(g);
    },
    async removeMember(gid, student) { const u = db.users.find((x) => x.id === student); if (u.group === gid) u.group = null; },
    async lessons() { const ids = myGroups().map((g) => g.id); return ok(db.lessons.filter((l) => ids.includes(l.group)).map((l) => ({ ...l, marked_by_name: nameOf(l.marked_by) })).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)); },
    async deleteLesson(lid) {
      const l = db.lessons.find((x) => x.id === lid); const g = db.groups.find((x) => x.id === l.group);
      db.lessons = db.lessons.filter((x) => x.id !== lid);
      if (l.package_no === g.package_no && g.package_no > 1 && done(g) === 0) g.package_no--;
    },
    async students() {
      const ids = myGroups().map((g) => g.id);
      return ok(db.users.filter((u) => u.role === 'student' && (isA() || ids.includes(u.group))).map(studentOut));
    },
    async addStudent(d) {
      if (db.users.some((u) => u.login === d.login)) fail('Такой логин уже есть');
      let group = d.group ? +d.group : null;
      if (!group && d.new_individual) {
        group = id();
        db.groups.push({ id: group, name: `Индивидуально — ${d.full_name}`, kind: 'individual', schedule: d.schedule || '', price: isA() ? +d.price || 0 : 0, teacher_rate: isA() ? +d.teacher_rate || 0 : 0, teacher_rate_type: d.teacher_rate_type || 'lesson', course: +d.course, teacher: isA() && d.teacher ? +d.teacher : me().id, current: 1, unlocked: 1, invite_code: Math.random().toString(36).slice(2, 11), package_size: +d.package_size || 8, remind_after: +d.remind_after || 6, package_no: 1 });
      }
      db.users.push({ id: id(), full_name: d.full_name, login: d.login, phone: d.phone, role: 'student', group, date_joined: now() });
      const gg = db.groups.find((x) => x.id === group); if (gg) ensureCharges(gg);
    },
    async updateStudent(sid, patch) { const u = db.users.find((x) => x.id === sid); Object.assign(u, patch); const gg = groupOf(u); if (gg) ensureCharges(gg); },
    async financeStudents(period) {
      const m = period || thisMonth;
      db.groups.forEach(ensureCharges);
      const teachers = {};
      db.groups.slice().sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)).forEach((g) => {
        const items = db.charges.filter((c) => c.group === g.id && c.period === m).map(chData)
          .map((c) => ({ ...c, student_name: nameOf(c.student), in_group: db.users.find((u) => u.id === c.student)?.group === g.id }))
          .sort((a, b) => a.student_name.localeCompare(b.student_name));
        const key = g.teacher || 0;
        teachers[key] ||= { id: key, name: nameOf(g.teacher) || 'Без преподавателя', groups: [] };
        teachers[key].groups.push({ id: g.id, name: g.name, kind: g.kind, schedule: g.schedule, course: g.course, price: g.price, teacher: g.teacher,
          members: db.users.filter((u) => u.group === g.id).length, charges: items, paid_count: items.filter((i) => i.left === 0).length, ...sums(items) });
      });
      const list = Object.values(teachers).map((t) => ({ ...t, ...sums(t.groups, 'due') })).sort((a, b) => (a.id === 0) - (b.id === 0) || a.name.localeCompare(b.name));
      const old = db.charges.filter((c) => c.period < m).map(chData).reduce((t, c) => t + c.left, 0);
      return ok({ period: m, teachers: list, total: { ...sums(list, 'due'), old_debts: old } });
    },
    async pay(d) { if (!(+d.amount > 0)) fail('Сумма должна быть больше нуля'); db.pays.push({ id: id(), charge: +d.charge, amount: +d.amount, paid_at: d.paid_at || day(0), note: d.note || '' }); },
    async deletePayment(pid) { db.pays = db.pays.filter((p) => p.id !== pid); },
    async setChargeAmount(cid, amount) { db.charges.find((c) => c.id === cid).amount = +amount || 0; },
    async deleteCharge(cid) { db.charges = db.charges.filter((c) => c.id !== cid); db.pays = db.pays.filter((p) => p.charge !== cid); },
    async salaryList(period) {
      const m = period || thisMonth;
      const rows = db.users.filter((u) => u.role === 'teacher' || (u.role === 'admin' && db.groups.some((g) => g.teacher === u.id)))
        .map((u) => { const x = teacherMonth(u.id, m); return { id: u.id, name: u.full_name, groups: x.groups.length, earned: x.earned, paid: x.paid, left: x.left, debt_all: teacherDebt(u.id, m) }; });
      return ok({ period: m, teachers: rows, total: { earned: rows.reduce((t, r) => t + r.earned, 0), paid: rows.reduce((t, r) => t + r.paid, 0), left: rows.reduce((t, r) => t + r.left, 0) } });
    },
    async salary(tid, period) {
      const uid = tid === 'me' ? me().id : +tid;
      if (!isA() && uid !== me().id) fail('Можно смотреть только свою оплату');
      const m = period || thisMonth;
      return ok({ ...teacherMonth(uid, m), teacher: uid, name: nameOf(uid), debt_all: teacherDebt(uid, m), prev: shiftMonth(m, -1), next: shiftMonth(m, 1) });
    },
    async payout(d) { if (!(+d.amount > 0)) fail('Сумма должна быть больше нуля'); db.payouts.push({ id: id(), teacher: +d.teacher, period: d.period, amount: +d.amount, paid_at: d.paid_at || day(0), note: d.note || '' }); },
    async deletePayout(pid) { db.payouts = db.payouts.filter((p) => p.id !== pid); },
    async deleteStudent(sid) { if (!isA()) fail('Удалить аккаунт может только руководитель'); db.users = db.users.filter((u) => u.id !== sid); },
    async staff() {
      return ok(db.users.filter((u) => u.role !== 'student').map((u) => ({ ...u, groups_count: db.groups.filter((g) => g.teacher === u.id).length, students_count: db.users.filter((s) => db.groups.some((g) => g.teacher === u.id && g.id === s.group)).length })));
    },
    async addStaff(d) { if (db.users.some((u) => u.login === d.login)) fail('Такой логин уже есть'); db.users.push({ id: id(), full_name: d.full_name, login: d.login, phone: d.phone, role: d.role || 'teacher', group: null }); },
    async updateStaff(uid, patch) { Object.assign(db.users.find((u) => u.id === uid), patch); },
    async deleteStaff(uid) { if (uid === me().id) fail('Нельзя удалить саму себя'); db.users = db.users.filter((u) => u.id !== uid); db.groups.forEach((g) => { if (g.teacher === uid) g.teacher = null; }); },
    async recordings() { const ids = isT() ? myGroups().map((g) => g.id) : []; const g = groupOf(me()); return ok((isT() ? db.recordings.filter((r) => ids.includes(r.group)) : db.recordings.filter((r) => g && r.group === g.id && r.chapter_num <= g.unlocked)).map((r) => ({ ...r, group_name: db.groups.find((x) => x.id === r.group)?.name }))); },
    async addRecording(r) { db.recordings.unshift({ ...r, id: id(), created_at: now() }); },
    async deleteRecording(rid) { db.recordings = db.recordings.filter((r) => r.id !== rid); },
    async tasks() { const g = groupOf(me()); const ids = isT() ? myGroups().map((x) => x.id) : []; return ok((isT() ? db.tasks.filter((t) => ids.includes(t.group)) : db.tasks.filter((t) => g && t.group === g.id && t.chapter_num <= g.unlocked)).map((t) => ({ ...t, group_name: db.groups.find((x) => x.id === t.group)?.name })).sort((a, b) => a.chapter_num - b.chapter_num)); },
    async saveTask(t) { if (!String(t.text || '').trim()) fail('Напишите задание'); if (t.id) { Object.assign(db.tasks.find((x) => x.id === t.id), t); return ok(t); } const nt = { replace: false, due: null, ...t, id: id(), author_name: me().full_name, created_at: now() }; db.tasks.push(nt); return ok(nt); },
    async deleteTask(tid) { db.tasks = db.tasks.filter((t) => t.id !== tid); },
    async homework() {
      if (!isT()) return ok(db.homework.filter((h) => h.student === me().id).map(hwOut).map((h) => ((db.settings.ai_provider === 'gemini' ? db.settings.gemini_key : db.settings.ai_key) && db.settings.ai_mode === 'auto_student' ? h : { ...h, ai_comment: '' })));
      const ids = myGroups().map((g) => g.id);
      return ok(db.homework.filter((h) => isA() || ids.includes(db.users.find((u) => u.id === h.student)?.group)).map(hwOut));
    },
    async submitHomework(chapter, text, files) {
      const fl = [...files].map((f) => ({ id: id(), name: f.name, content_type: f.type, url: URL.createObjectURL(f) }));
      const hw = { id: id(), student: me().id, chapter: +chapter, text, files: fl, status: 'pending', teacher_comment: '', ai_comment: '', created_at: now(), reviewed_at: null };
      db.homework.unshift(hw);
      if ((db.settings.ai_provider === 'gemini' ? db.settings.gemini_key : db.settings.ai_key) && db.settings.ai_mode !== 'manual') setTimeout(() => { hw.ai_comment = '❌ هذا الكتاب جميلة\n✅ هٰذَا الْكِتَابُ جَمِيلٌ\n💡 الْكِتَابُ — мужского рода, поэтому جَمِيلٌ, а не جَمِيلَة\n\n❌ كتاب\n✅ كِتَابٌ\n💡 не хватает огласовок\n\n🌸 Молодец, почерк аккуратный!'; }, 2500);
    },
    async review(hid, st, comment) { Object.assign(db.homework.find((h) => h.id === hid), { status: st, teacher_comment: comment, reviewed_at: now() }); },
    async aiCheck(hid, approve) {
      await new Promise((r) => setTimeout(r, 700));
      const h = db.homework.find((x) => x.id === hid);
      const c = /هٰذِهِ بَابٌ/.test(h.text)
        ? '❌ هٰذِهِ بَابٌ\n✅ هٰذَا بَابٌ\n💡 بَابٌ — мужского рода, поэтому هٰذَا, а не هٰذِهِ\n\n❌ هذا قلم\n✅ هٰذَا قَلَمٌ\n💡 не хватает огласовок\n\n🌸 Почти идеально, ты молодец!'
        : '✅ Ошибок нет — всё написано верно!\n\n🌸 Ма шаа Аллаh, так держать!';
      h.ai_comment = c;
      if (approve) Object.assign(h, { status: 'approved', teacher_comment: c, reviewed_at: now() });
      return ok(hwOut(h));
    },
    async courses() { return ok(db.courses.filter((c) => isT() || c.show_in_catalog !== false).sort((a, b) => a.sort - b.sort)); },
    async saveCourse(c) { if (c.id) { Object.assign(db.courses.find((x) => x.id === c.id), c); return ok(c); } const nc = { description: '', level: '', sort: db.courses.length + 1, show_in_catalog: false, ...c, id: id() }; db.courses.push(nc); return ok(nc); },
    async deleteCourse(cid) { db.courses = db.courses.filter((c) => c.id !== cid); },
    async sections() { if (!isT() && !groupOf(me())) return ok([]); return ok(db.sections.map((s) => ({ ...s, books_count: db.books.filter((b) => b.section === s.id).length }))); },
    async saveSection(s) { if (s.id) Object.assign(db.sections.find((x) => x.id === s.id), s); else db.sections.push({ ...s, id: id() }); },
    async deleteSection(sid) { db.sections = db.sections.filter((s) => s.id !== sid); db.books = db.books.filter((b) => b.section !== sid); },
    async books() { if (!isT() && !groupOf(me())) return ok([]); return ok(db.books.map((b) => ({ ...b, section_title: db.sections.find((s) => s.id === b.section)?.title, file_url: b.file_url || '' }))); },
    async saveBook(b, onProgress) {
      if (onProgress) { for (const v of [25, 60, 100]) { onProgress(v); await new Promise((r) => setTimeout(r, 150)); } }
      const { file, ...rest } = b;
      const extra = file ? { file_url: URL.createObjectURL(file), file_name: file.name, content_type: file.type } : {};
      if (b.id) Object.assign(db.books.find((x) => x.id === b.id), rest, extra);
      else db.books.push({ ...rest, ...extra, section: +rest.section, id: id() });
    },
    async deleteBook(bid) { db.books = db.books.filter((b) => b.id !== bid); },
    async updateMe(d) { Object.assign(me(), d); return this.me(); },
    async changePassword(old, nw) { if (!old || (nw || '').length < 6) fail('Проверьте пароли'); return ok({ detail: 'Пароль изменён' }); },
    async resetRequest() { return ok({ detail: 'Если такой аккаунт есть, код отправлен в Telegram или на почту. Демо-код: 123456' }); },
    async resetConfirm(d) { if (d.code !== '123456') fail('Код неверный или устарел'); return ok({ detail: 'Пароль изменён — войдите с новым паролем' }); },
    async adminResetPassword(uid) { const u = db.users.find((x) => x.id === uid); return ok({ login: u.login, password: Math.random().toString(36).slice(2, 10) }); },
    async telegramLink() { return ok({ linked: !!me().telegram, bot: db.settings.bot_username, url: `https://t.me/${db.settings.bot_username}?start=demo` }); },
    async telegramUnlink() { me().telegram = false; return this.telegramLink(); },
    async progress() {
      const uid = me().id, today = day(0);
      const res = db.results.filter((r) => r.user === uid), cards = db.cards.filter((c) => c.user === uid);
      const st = { streak: streakOf(uid), best: Math.max(streakOf(uid), 3), days: db.activity.filter((a) => a.user === uid).length,
        learned: cards.filter((c) => c.box >= 3).length, in_progress: cards.filter((c) => c.box < 3).length, due: cards.filter((c) => c.due <= today).length,
        games: res.length, stars: res.reduce((t, r) => t + (r.total && r.score === r.total ? 3 : r.score * 2 >= r.total ? 2 : 1), 0),
        perfect: res.filter((r) => r.total && r.score === r.total).length, hw_approved: db.homework.filter((h) => h.student === uid && h.status === 'approved').length };
      const B = [['hw1', 'Первая домашка принята', st.hw_approved >= 1], ['hw10', '10 домашек принято', st.hw_approved >= 10], ['streak3', '3 дня подряд', st.best >= 3], ['streak7', 'Неделя без пропусков', st.best >= 7], ['streak30', 'Месяц подряд', st.best >= 30], ['words10', '10 слов выучено', st.learned >= 10], ['words50', '50 слов выучено', st.learned >= 50], ['games10', '10 игр сыграно', st.games >= 10], ['perfect', 'Игра без ошибок', st.perfect >= 1]];
      return ok({ ...st, badges: B.map(([key, title, got]) => ({ key, title, got })), due_words: cards.filter((c) => c.due <= today).slice(0, 20).map(({ ar, ru, box }) => ({ ar, ru, box })) });
    },
    async gameResult(d) {
      const uid = me().id; db.results.push({ user: uid, game: d.game, score: d.score, total: d.total });
      if (!db.activity.some((a) => a.user === uid && a.date === day(0))) db.activity.push({ user: uid, date: day(0) });
      const iv = [0, 1, 2, 4, 8, 16, 32];
      (d.words || []).forEach((w) => { let c = db.cards.find((x) => x.user === uid && x.ar === w.ar); if (!c) { c = { user: uid, ar: w.ar, ru: w.ru, box: 0, due: day(0) }; db.cards.push(c); } c.box = w.ok ? Math.min(c.box + 1, 6) : 0; c.due = day(-iv[c.box]); });
    },
    async reports(year) {
      const months = Array.from({ length: 12 }, (_, k) => { const m = `${year}-${String(k + 1).padStart(2, '0')}`;
        const ch = db.charges.filter((c) => c.period === m), rec = db.pays.filter((p) => p.paid_at.slice(0, 7) === m).reduce((t, p) => t + p.amount, 0);
        const out = db.payouts.filter((p) => p.paid_at.slice(0, 7) === m).reduce((t, p) => t + p.amount, 0);
        return { month: m, charged: ch.reduce((t, c) => t + c.amount, 0), received: rec, paid_out: out, net: rec - out, students: new Set(ch.map((c) => c.student)).size }; });
      const tot = (k) => months.reduce((t, r) => t + r[k], 0);
      return ok({ year, months, total: { charged: tot('charged'), received: tot('received'), paid_out: tot('paid_out'), net: tot('net') } });
    },
    async reportsCsv() { fail('В демо скачивание отключено — на сайте школы скачается файл для Excel'); },
    async applications() { return ok(db.applications.map((a) => ({ ...a, course_title: db.courses.find((c) => c.id === a.course)?.title || '' }))); },
    async applyCourse(d) { db.applications.unshift({ ...d, id: id(), status: 'new', created_at: now() }); },
    async setApplication(aid, st) { db.applications.find((a) => a.id === aid).status = st; },
    async deleteApplication(aid) { db.applications = db.applications.filter((a) => a.id !== aid); },
    async settings() { const { ai_key: k, gemini_key: g, ...rest } = db.settings; return ok({ ...rest, ai_key_set: !!k, ai_key_tail: k ? k.slice(-4) : '', gemini_key_set: !!g, gemini_key_tail: g ? g.slice(-4) : '' }); },
    async saveSettings(d) { Object.assign(db.settings, d); return this.settings(); },
    async aiTest() { if (!(db.settings.ai_provider === 'gemini' ? db.settings.gemini_key : db.settings.ai_key)) fail('Сначала вставьте ключ и сохраните настройки'); return ok({ ok: true }); },
    async aiGlossary(text) {
      const known = new Map(); [...db.chapters.flatMap((c) => [...(c.words || []), ...(c.extra || [])]), ...db.stories.flatMap((x) => x.glossary || [])].forEach((g) => known.set(g.ar, g.ru));
      const words = [...new Set(String(text).split(/\s+/).map((w) => w.replace(/[.,،؛:!?؟«»"]/g, '')).filter(Boolean))];
      await new Promise((r) => setTimeout(r, 600));
      return ok({ glossary: words.map((w) => ({ ar: w, ru: known.get(w) || `перевод «${w}» (демо)` })) });
    },
    async stories() { if (!isT() && !groupOf(me())) return ok([]); return ok(db.stories.slice().sort((a, b) => a.sort - b.sort)); },
    async saveStory(st) { const { audio, ...rest } = st; const extra = audio ? { audio_url: URL.createObjectURL(audio) } : {}; if (st.id) Object.assign(db.stories.find((x) => x.id === st.id), rest, extra); else db.stories.push({ sort: db.stories.length + 1, audio_url: '', ...rest, ...extra, id: id() }); },
    async deleteStory(sid) { db.stories = db.stories.filter((x) => x.id !== sid); },
    async uploadChapterAudio(cid, file) { db.chapters.find((c) => c.id === cid).audio_url = URL.createObjectURL(file); },
    async deleteChapterAudio(cid) { db.chapters.find((c) => c.id === cid).audio_url = ''; },
    async uploadWordAudio(cid, ar, file) { const c = db.chapters.find((x) => x.id === cid); c.word_audio = { ...(c.word_audio || {}), [ar]: URL.createObjectURL(file) }; return ok({ ar, url: c.word_audio[ar] }); },
    async deleteWordAudio(cid, ar) { const c = db.chapters.find((x) => x.id === cid); const w = { ...(c.word_audio || {}) }; delete w[ar]; c.word_audio = w; },
  };
}
