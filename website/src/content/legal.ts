// Privacy Policy and Terms of Use. Drafted from how the app actually works (October 2026);
// have a lawyer review them and fill in the operator's legal name and address before launch (see README).
import { SUPPORT_EMAIL, type Locale } from './site';

export type LegalDoc = { title: string; intro: string; sections: [string, string[]][] };

const mail = `<a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>`;

export const privacy: Record<Locale, LegalDoc> = {
  en: {
    title: 'Privacy Policy',
    intro: `This policy explains what the OwnMinute app (“OwnMinute”, “we”) collects, why, and the choices you have. Questions: ${mail}.`,
    sections: [
      ['What stays on your phone', [
        'Your Instagram, YouTube and other social network sign-ins, cookies and passwords. You sign in on the social network’s own pages inside the app; we never receive these details.',
        'What you view, post or send on social networks.',
        'The apps you choose to block, and Screen Time (iPhone) or Accessibility (Android) permissions. On Android, the Accessibility service only checks which app is open to show the OwnMinute screen; it does not read messages, passwords, typed text or screen content.',
      ]],
      ['What we collect', [
        '<b>Account:</b> your email address, display name and the sign-in method you use (email, Apple, Google or Telegram).',
        '<b>Settings backup:</b> your app settings (for example which filters are on), whether you finished the first-time setup, and the daily scrolling time you entered there, so they can be restored on a new phone. Your other setup answers (such as your age, goals and your own reason) stay on your phone.',
        '<b>Support messages:</b> messages you send in the in-app support chat, with your account email and name, and a notification token so we can tell you about replies.',
        '<b>Usage analytics, session replay and crash reports</b> (if enabled): app events such as which screens you open, weekly time summaries, recordings of OwnMinute’s own screens and crash details. Passwords, email fields, the account screen, your own reason, names, messages and breaks in groups, and all social network content are masked. You can turn this off at any time in Settings → Privacy.',
        '<b>Groups with friends</b> (when available, and only if you join one): your name in the group, the group’s name and members, your messages, your breaks, whether blocking is on on your phone (yes or no, and when it was last checked), your phone’s language and time zone, a notification token, the people you block or report, and whether our team closed groups to you. Everyone in the group sees your name, messages, breaks and whether blocking is on. They never see what you do in Instagram or any other app.',
        '<b>Purchases</b> (when paid plans launch): Apple or Google processes the payment. RevenueCat uses the OwnMinute account ID and store transaction data to verify and restore purchases. OwnMinute records the plan, store and expiry. Card details stay with the store.',
      ]],
      ['Why we use it', [
        'To run your account, restore your settings, answer support requests, fix crashes and improve the app. We do not sell your data and we do not show ads.',
      ]],
      ['Service providers', [
        'We use trusted providers to run the app: Supabase (accounts, database and hosting), PostHog (analytics, session replay and crash reports), Telegram (delivering support messages and reported group messages to our team), Expo (push notifications), Apple and Google (sign-in, purchases and app distribution) and RevenueCat (subscription status). They process data only to provide their service to us.',
      ]],
      ['How long we keep it', [
        'We keep your account data until you delete your account. Analytics data is kept for a limited period and deleted on request.',
        '30 days after a group ends, nobody can open its messages, breaks and member list any more, and they are deleted the next time anyone uses groups. Reports are deleted the same way after 90 days. If our team closed groups to you, we keep that until you delete your account. Copies of support messages and reported messages in our team’s Telegram chat are not deleted automatically; ask us to delete them.',
      ]],
      ['Your choices and rights', [
        'Turn analytics and session replay off in Settings → Privacy.',
        'Delete your account in Settings → Account → Delete account. This deletes your account, settings backup, support messages, group membership and messages, and notification tokens from our servers and all OwnMinute data on your phone. See <a href="../delete-account/">Delete account</a>.',
        `Ask us for a copy of your data, to correct it, or to delete analytics records: ${mail}.`,
      ]],
      ['Children', [
        'When parental supervision is available, a parent can link a child’s phone after giving consent. OwnMinute stores the child’s nickname, date of birth, supervision rules and device status. The paid dashboard uses daily time in OwnMinute browsers for up to seven days. Supervised phones send no app analytics, and children under 13 receive blocking only.',
      ]],
      ['Changes', [
        'If we change this policy, we will update the date below and, for important changes, tell you in the app.',
      ]],
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    intro: `Эта политика объясняет, какие данные собирает приложение OwnMinute («OwnMinute», «мы»), зачем и какой у вас выбор. Вопросы: ${mail}.`,
    sections: [
      ['Что остаётся на вашем телефоне', [
        'Данные входа, cookie и пароли Instagram, YouTube и других соцсетей. Вы входите на страницах самой соцсети внутри приложения; мы эти данные не получаем.',
        'То, что вы смотрите, публикуете или отправляете в соцсетях.',
        'Выбранные для блокировки приложения и разрешения Screen Time (iPhone) или Спец. возможностей (Android). На Android служба Спец. возможностей только проверяет, какое приложение открыто, чтобы показать экран OwnMinute; она не читает сообщения, пароли, вводимый текст и содержимое экрана.',
      ]],
      ['Что мы собираем', [
        '<b>Аккаунт:</b> адрес почты, отображаемое имя и способ входа (почта, Apple, Google или Telegram).',
        '<b>Резервная копия настроек:</b> настройки приложения (например, какие фильтры включены), завершена ли первая настройка и указанное там ежедневное время в лентах, чтобы восстановить их на новом телефоне. Остальные ответы при настройке (например, возраст, цели и ваша причина) остаются на телефоне.',
        '<b>Сообщения в поддержку:</b> сообщения из чата поддержки в приложении вместе с почтой и именем аккаунта, а также токен уведомлений, чтобы сообщать об ответах.',
        '<b>Аналитика, запись сеансов и отчёты о сбоях</b> (если включены): события приложения, например какие экраны вы открываете, недельные сводки времени, записи собственных экранов OwnMinute и данные о сбоях. Пароли, поля почты, экран аккаунта, ваша причина, имена, сообщения и перерывы в группах и весь контент соцсетей скрываются. Это можно выключить в Настройки → Конфиденциальность.',
        '<b>Группы с друзьями</b> (когда станут доступны и только если вы вступите в группу): ваше имя в группе, название и участники группы, ваши сообщения, ваши перерывы, включена ли блокировка на телефоне (да или нет и время последней проверки), язык и часовой пояс телефона, токен уведомлений, люди, которых вы заблокировали или на которых пожаловались, и закрыла ли наша команда вам доступ к группам. Все участники группы видят ваше имя, сообщения, перерывы и включена ли блокировка. Они не видят, что вы делаете в Instagram или других приложениях.',
        '<b>Покупки</b> (когда появятся платные тарифы): оплату обрабатывает Apple или Google. RevenueCat использует идентификатор аккаунта OwnMinute и данные транзакций магазина для проверки и восстановления покупок. OwnMinute хранит тариф, магазин и срок действия. Данные карты остаются в магазине.',
      ]],
      ['Зачем мы их используем', [
        'Чтобы обслуживать ваш аккаунт, восстанавливать настройки, отвечать в поддержке, исправлять сбои и улучшать приложение. Мы не продаём ваши данные и не показываем рекламу.',
      ]],
      ['Поставщики услуг', [
        'Для работы приложения мы используем надёжных поставщиков: Supabase (аккаунты, база данных и хостинг), PostHog (аналитика, запись сеансов и отчёты о сбоях), Telegram (доставка нашей команде сообщений поддержки и сообщений из групп, на которые пожаловались), Expo (push-уведомления), Apple и Google (вход, покупки и распространение приложения) и RevenueCat (статус подписки). Они обрабатывают данные только для оказания нам своих услуг.',
      ]],
      ['Сколько мы храним данные', [
        'Данные аккаунта хранятся, пока вы не удалите аккаунт. Аналитические данные хранятся ограниченный срок и удаляются по запросу.',
        'Через 30 дней после окончания группы её сообщения, перерывы и список участников уже никто не может открыть, и они удаляются, когда кто-либо в следующий раз пользуется группами. Жалобы удаляются так же через 90 дней. Если наша команда закрыла вам доступ к группам, эта отметка хранится, пока вы не удалите аккаунт. Копии сообщений поддержки и жалоб в Telegram-чате нашей команды автоматически не удаляются; попросите нас их удалить.',
      ]],
      ['Ваш выбор и права', [
        'Выключите аналитику и запись сеансов в Настройки → Конфиденциальность.',
        'Удалите аккаунт в Настройки → Аккаунт → Удалить аккаунт. Это удалит аккаунт, резервную копию настроек, сообщения поддержки, участие в группе и сообщения в ней, а также токены уведомлений с наших серверов и все данные OwnMinute на телефоне. См. <a href="../delete-account/">Удаление аккаунта</a>.',
        `Запросите копию своих данных, их исправление или удаление аналитических записей: ${mail}.`,
      ]],
      ['Дети', [
        'Когда доступен родительский контроль, родитель может подключить телефон ребёнка после подтверждения согласия. OwnMinute хранит имя и дату рождения ребёнка, правила контроля и состояние устройства. Платная панель показывает время использования браузеров OwnMinute за период до семи дней. Подконтрольные телефоны не отправляют аналитику. Для детей младше 13 лет доступна только блокировка.',
      ]],
      ['Изменения', [
        'Если мы изменим политику, мы обновим дату ниже, а о важных изменениях сообщим в приложении.',
      ]],
    ],
  },
  uz: {
    title: 'Maxfiylik siyosati',
    intro: `Ushbu siyosat OwnMinute ilovasi («OwnMinute», «biz») qanday ma’lumot to‘plashi, nima uchun va sizda qanday tanlov borligini tushuntiradi. Savollar: ${mail}.`,
    sections: [
      ['Telefoningizda nima qoladi', [
        'Instagram, YouTube va boshqa tarmoqlarga kirish ma’lumotlari, cookie va parollar. Siz ilova ichida tarmoqning o‘z sahifasida kirasiz; bu ma’lumotlar bizga kelmaydi.',
        'Ijtimoiy tarmoqlarda ko‘rgan, joylagan yoki yuborgan narsalaringiz.',
        'Bloklash uchun tanlangan ilovalar va Screen Time (iPhone) yoki Maxsus imkoniyatlar (Android) ruxsatlari. Android’da Maxsus imkoniyatlar xizmati faqat qaysi ilova ochiqligini tekshirib, OwnMinute ekranini ko‘rsatadi; xabarlar, parollar, yozilgan matn va ekran mazmunini o‘qimaydi.',
      ]],
      ['Biz nima to‘playmiz', [
        '<b>Hisob:</b> elektron pochta manzilingiz, ismingiz va kirish usuli (pochta, Apple, Google yoki Telegram).',
        '<b>Sozlamalar zaxirasi:</b> ilova sozlamalari (masalan, qaysi filtrlar yoqilgan), dastlabki sozlash tugatilganmi va u yerda kiritilgan kunlik lenta vaqti — yangi telefonda tiklash uchun. Sozlashdagi boshqa javoblar (masalan, yoshingiz, maqsadlaringiz va o‘z sababingiz) telefoningizda qoladi.',
        '<b>Yordam xabarlari:</b> ilova ichidagi yordam chatiga yozgan xabarlaringiz, hisob pochtasi va ismi, javob haqida xabar berish uchun bildirishnoma tokeni.',
        '<b>Analitika, sessiya yozuvi va xatolik hisobotlari</b> (yoqilgan bo‘lsa): ilova hodisalari, masalan qaysi ekranlarni ochganingiz, haftalik vaqt xulosalari, OwnMinute’ning o‘z ekranlari yozuvi va xatoliklar. Parollar, pochta maydonlari, hisob ekrani, o‘z sababingiz, guruhdagi ismlar, xabarlar va tanaffuslar hamda ijtimoiy tarmoq mazmuni yashiriladi. Buni Sozlamalar → Maxfiylik’da o‘chirishingiz mumkin.',
        '<b>Do‘stlar bilan guruhlar</b> (ishga tushganda va faqat guruhga qo‘shilsangiz): guruhdagi ismingiz, guruh nomi va a’zolari, xabarlaringiz, tanaffuslaringiz, telefoningizda bloklash yoqilganmi (ha yoki yo‘q va oxirgi tekshirilgan vaqti), telefon tili va vaqt mintaqasi, bildirishnoma tokeni, siz bloklagan yoki shikoyat qilgan odamlar va jamoamiz sizga guruhlarni yopgan-yopmagani. Guruhdagi hamma ismingiz, xabarlaringiz, tanaffuslaringiz va bloklash yoqilganini ko‘radi. Instagram yoki boshqa ilovalarda nima qilayotganingizni ko‘rmaydi.',
        '<b>Xaridlar</b> (pullik tariflar chiqqanda): to‘lovni Apple yoki Google amalga oshiradi. RevenueCat xaridlarni tekshirish va tiklash uchun OwnMinute hisob identifikatori hamda do‘kon tranzaksiya ma’lumotlaridan foydalanadi. OwnMinute tarif, do‘kon va obuna muddatini saqlaydi. Karta ma’lumotlari do‘konda qoladi.',
      ]],
      ['Nima uchun foydalanamiz', [
        'Hisobingizni yuritish, sozlamalarni tiklash, yordam so‘rovlariga javob berish, xatoliklarni tuzatish va ilovani yaxshilash uchun. Biz ma’lumotlaringizni sotmaymiz va reklama ko‘rsatmaymiz.',
      ]],
      ['Xizmat ko‘rsatuvchilar', [
        'Ilova ishlashi uchun ishonchli xizmatlardan foydalanamiz: Supabase (hisoblar, ma’lumotlar bazasi va hosting), PostHog (analitika, sessiya yozuvi va xatolik hisobotlari), Telegram (yordam xabarlari va shikoyat qilingan guruh xabarlarini jamoamizga yetkazish), Expo (push-bildirishnomalar), Apple va Google (kirish, xaridlar va ilovani tarqatish) va RevenueCat (obuna holati). Ular ma’lumotni faqat bizga xizmat ko‘rsatish uchun ishlatadi.',
      ]],
      ['Qancha saqlaymiz', [
        'Hisob ma’lumotlari hisobni o‘chirguningizcha saqlanadi. Analitika cheklangan muddat saqlanadi va so‘rov bo‘yicha o‘chiriladi.',
        'Guruh tugaganidan 30 kun o‘tgach, uning xabarlari, tanaffuslari va a’zolar ro‘yxatini hech kim ocholmaydi va kimdir guruhlardan keyingi safar foydalanganda ular o‘chiriladi. Shikoyatlar 90 kundan keyin xuddi shunday o‘chiriladi. Jamoamiz sizga guruhlarni yopgan bo‘lsa, bu belgi hisobingizni o‘chirguningizcha saqlanadi. Jamoamizning Telegram chatidagi yordam xabarlari va shikoyatlar nusxasi avtomatik o‘chmaydi; ularni o‘chirishni bizdan so‘rang.',
      ]],
      ['Tanlovingiz va huquqlaringiz', [
        'Analitika va sessiya yozuvini Sozlamalar → Maxfiylik’da o‘chiring.',
        'Hisobni Sozlamalar → Hisob → Hisobni o‘chirish orqali o‘chiring. Bu hisob, sozlamalar zaxirasi, yordam xabarlari, guruhdagi a’zolik va xabarlar hamda bildirishnoma tokenlarini serverlarimizdan, telefondagi barcha OwnMinute ma’lumotlarini esa telefondan o‘chiradi. <a href="../delete-account/">Hisobni o‘chirish</a> sahifasiga qarang.',
        `Ma’lumotlaringiz nusxasini, ularni tuzatishni yoki analitika yozuvlarini o‘chirishni so‘rang: ${mail}.`,
      ]],
      ['Bolalar', [
        'Ota-ona nazorati mavjud bo‘lganda ota-ona rozilik berib, farzandining telefonini ulashi mumkin. OwnMinute farzandning taxallusi, tug‘ilgan sanasi, nazorat qoidalari va qurilma holatini saqlaydi. Pullik panel OwnMinute brauzerlarida o‘tkazilgan kunlik vaqtni yetti kungacha ko‘rsatadi. Nazoratdagi telefonlar analitika yubormaydi. 13 yoshdan kichik bolalar uchun faqat bloklash ishlaydi.',
      ]],
      ['O‘zgarishlar', [
        'Siyosatni o‘zgartirsak, quyidagi sanani yangilaymiz, muhim o‘zgarishlar haqida esa ilovada xabar beramiz.',
      ]],
    ],
  },
};

export const terms: Record<Locale, LegalDoc> = {
  en: {
    title: 'Terms of Use',
    intro: `By using the OwnMinute app you agree to these terms. Questions: ${mail}.`,
    sections: [
      ['What OwnMinute is', ['OwnMinute lets you use social networks such as Instagram and YouTube with short-video feeds hidden, and can block the original apps if you choose. OwnMinute is not made, endorsed or affiliated with Meta, Google or any social network.']],
      ['Your account', ['You need an OwnMinute account to use the app. Keep your sign-in details safe and give accurate information. You must be at least 13 years old, or the age required in your country.']],
      ['Social networks', ['When you use a social network inside OwnMinute, its own terms and privacy policy apply to you. Social networks change their websites, so filtering may sometimes miss a section or stop working until we update it.']],
      ['Acceptable use', ['Don’t misuse OwnMinute: don’t try to break, overload or reverse-engineer our services, access other people’s accounts, or use OwnMinute to break the law or a social network’s rules.']],
      ['Groups with friends', ['In a group, be kind: no insults, threats, sexual content, spam or links, and no sharing of other people’s private information. You are responsible for what you write. Anyone in the group can report a message, block a person or leave at any time. Our team reads reported messages and can delete a message or close groups to a person who breaks these rules.']],
      ['Paid plans', ['Paid plans, when available, are sold through the App Store or Google Play and renew automatically until cancelled in your store account settings. The store shows the price and billing period before you buy. Refunds follow the store’s rules. Deleting your OwnMinute account does not cancel your store subscription. When a parental supervision subscription expires, existing child rules stay in place until the parent clears or removes them.']],
      ['No guarantee', ['OwnMinute is provided “as is”. We work hard to keep it reliable, but we can’t promise it will always be available or remove every short video. To the extent the law allows, we are not liable for indirect losses from using the app.']],
      ['Ending', ['You can stop using OwnMinute and delete your account at any time. We may suspend accounts that break these terms.']],
      ['Changes', ['We may update these terms. If changes are important, we will tell you in the app before they apply.']],
    ],
  },
  ru: {
    title: 'Условия использования',
    intro: `Используя приложение OwnMinute, вы соглашаетесь с этими условиями. Вопросы: ${mail}.`,
    sections: [
      ['Что такое OwnMinute', ['OwnMinute позволяет пользоваться соцсетями, например Instagram и YouTube, со скрытыми лентами коротких видео и по вашему желанию блокировать оригинальные приложения. OwnMinute не создан, не одобрен Meta, Google или другими соцсетями и не связан с ними.']],
      ['Ваш аккаунт', ['Для работы приложения нужен аккаунт OwnMinute. Храните данные входа в безопасности и указывайте верные сведения. Вам должно быть не менее 13 лет или возраст, требуемый в вашей стране.']],
      ['Соцсети', ['Когда вы пользуетесь соцсетью внутри OwnMinute, к вам применяются её собственные условия и политика конфиденциальности. Соцсети меняют свои сайты, поэтому фильтр иногда может пропустить раздел или перестать работать до нашего обновления.']],
      ['Допустимое использование', ['Не злоупотребляйте OwnMinute: не пытайтесь взломать, перегрузить или декомпилировать наши сервисы, получить доступ к чужим аккаунтам или использовать OwnMinute для нарушения закона или правил соцсетей.']],
      ['Группы с друзьями', ['Будьте добры друг к другу: без оскорблений, угроз, сексуального контента, спама и ссылок, без чужих личных данных. Вы отвечаете за то, что пишете. Любой участник может пожаловаться на сообщение, заблокировать человека или выйти из группы в любой момент. Наша команда читает сообщения, на которые пожаловались, и может удалить сообщение или закрыть группы для человека, который нарушает эти правила.']],
      ['Платные тарифы', ['Платные тарифы, когда появятся, продаются через App Store или Google Play и продлеваются автоматически, пока вы не отмените их в настройках аккаунта магазина. Магазин показывает цену и период оплаты до покупки. Возвраты регулируются правилами магазина. Удаление аккаунта OwnMinute не отменяет подписку. После окончания подписки на родительский контроль действующие правила ребёнка сохраняются, пока родитель не снимет их или не отключит устройство.']],
      ['Без гарантий', ['OwnMinute предоставляется «как есть». Мы стараемся, чтобы он работал надёжно, но не можем обещать, что он всегда будет доступен или уберёт каждое короткое видео. В пределах, разрешённых законом, мы не отвечаем за косвенные убытки от использования приложения.']],
      ['Прекращение', ['Вы можете прекратить пользоваться OwnMinute и удалить аккаунт в любой момент. Мы можем заблокировать аккаунты, нарушающие эти условия.']],
      ['Изменения', ['Мы можем обновлять условия. О важных изменениях мы сообщим в приложении до их вступления в силу.']],
    ],
  },
  uz: {
    title: 'Foydalanish shartlari',
    intro: `OwnMinute ilovasidan foydalanib, siz ushbu shartlarga rozilik bildirasiz. Savollar: ${mail}.`,
    sections: [
      ['OwnMinute nima', ['OwnMinute Instagram va YouTube kabi ijtimoiy tarmoqlardan qisqa video lentalarisiz foydalanish va xohlasangiz asl ilovalarni bloklash imkonini beradi. OwnMinute Meta, Google yoki boshqa tarmoqlar tomonidan yaratilmagan, ma’qullanmagan va ular bilan bog‘liq emas.']],
      ['Hisobingiz', ['Ilovadan foydalanish uchun OwnMinute hisobi kerak. Kirish ma’lumotlaringizni xavfsiz saqlang va to‘g‘ri ma’lumot kiriting. Yoshingiz kamida 13 yoki mamlakatingizda talab qilingan yoshda bo‘lishi kerak.']],
      ['Ijtimoiy tarmoqlar', ['OwnMinute ichida ijtimoiy tarmoqdan foydalanganingizda uning o‘z shartlari va maxfiylik siyosati amal qiladi. Tarmoqlar saytlarini o‘zgartirib turadi, shuning uchun filtr ba’zan biror bo‘limni o‘tkazib yuborishi yoki biz yangilaguncha ishlamay qolishi mumkin.']],
      ['Ruxsat etilgan foydalanish', ['OwnMinute’dan noto‘g‘ri foydalanmang: xizmatlarimizni buzish, ortiqcha yuklash yoki teskari muhandislik qilishga urinmang, boshqalarning hisoblariga kirmang va OwnMinute’dan qonun yoki tarmoq qoidalarini buzish uchun foydalanmang.']],
      ['Do‘stlar bilan guruhlar', ['Guruhda hurmat bilan yozing: haqorat, tahdid, jinsiy mazmun, spam va havolalar mumkin emas, boshqalarning shaxsiy ma’lumotini tarqatmang. Yozganlaringiz uchun o‘zingiz javobgarsiz. Har kim xabar ustidan shikoyat qilishi, odamni bloklashi yoki guruhdan istalgan vaqtda chiqishi mumkin. Jamoamiz shikoyat qilingan xabarlarni o‘qiydi va qoidani buzgan odamning xabarini o‘chirishi yoki unga guruhlarni yopishi mumkin.']],
      ['Pullik tariflar', ['Pullik tariflar chiqqanda App Store yoki Google Play orqali sotiladi va do‘kon hisobi sozlamalarida bekor qilmaguningizcha avtomatik yangilanadi. Do‘kon xariddan oldin narx va to‘lov davrini ko‘rsatadi. Pul do‘kon qoidalariga muvofiq qaytariladi. OwnMinute hisobini o‘chirish do‘kondagi obunani bekor qilmaydi. Ota-ona nazorati obunasi tugagach, ota-ona mavjud qoidalarni olib tashlamaguncha yoki qurilmani uzmaguncha ular amal qiladi.']],
      ['Kafolat yo‘q', ['OwnMinute «boricha» taqdim etiladi. Ishonchli ishlashi uchun harakat qilamiz, lekin u doim mavjud bo‘lishi yoki har bir qisqa videoni olib tashlashiga va’da bera olmaymiz. Qonun ruxsat bergan darajada ilovadan foydalanish bilan bog‘liq bilvosita zararlar uchun javobgar emasmiz.']],
      ['Tugatish', ['OwnMinute’dan foydalanishni to‘xtatib, hisobingizni istalgan vaqtda o‘chirishingiz mumkin. Ushbu shartlarni buzgan hisoblarni to‘xtatishimiz mumkin.']],
      ['O‘zgarishlar', ['Shartlarni yangilashimiz mumkin. Muhim o‘zgarishlar haqida ular kuchga kirishidan oldin ilovada xabar beramiz.']],
    ],
  },
};
