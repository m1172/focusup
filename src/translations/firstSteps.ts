/** The "Start here" card on Home (src/features/home/FirstStepsCard.tsx). */
export const firstStepsTranslations = {
  uz: {
    title: 'Shu yerdan boshlang',
    progress: '{{total}} tadan {{done}} tasi tayyor',
    hide: 'Yashirish',
    steps: {
      open: { title: 'Instagram’ni Reels’siz oching', body: 'Xabarlar va profillar ishlaydi. Reels yo‘q.' },
      block: { title: 'Asl ilovani bloklang', body: 'Shunda odat bo‘yicha asl ilovaga kirib ketmaysiz.' },
      limit: { title: 'Kunlik limit qo‘ying', body: 'Limit tugasa, ilova ertagacha yopiladi.' },
    },
    doneTitle: 'Hammasi tayyor!',
    doneBody: 'Vaqtim endi siz uchun ishlaydi. Qaytgan vaqtingiz shu yerda ko‘rinadi.',
    doneButton: 'Zo‘r',
  },
  ru: {
    title: 'Начните здесь',
    progress: 'Готово {{done}} из {{total}}',
    hide: 'Скрыть',
    steps: {
      open: { title: 'Откройте Instagram без Reels', body: 'Сообщения и профили работают. Reels нет.' },
      block: { title: 'Заблокируйте настоящее приложение', body: 'Так вы не зайдёте в него по привычке.' },
      limit: { title: 'Поставьте дневной лимит', body: 'Когда лимит закончится, приложение закроется до завтра.' },
    },
    doneTitle: 'Всё готово!',
    doneBody: 'Теперь Vaqtim работает на вас. Возвращённое время видно здесь.',
    doneButton: 'Отлично',
  },
  en: {
    title: 'Start here',
    progress: '{{done}} of {{total}} done',
    hide: 'Hide',
    steps: {
      open: { title: 'Open Instagram without Reels', body: 'Messages and profiles work. No Reels.' },
      block: { title: 'Block the real app', body: 'So you don’t open it out of habit.' },
      limit: { title: 'Set a daily limit', body: 'When the limit runs out, the app closes until tomorrow.' },
    },
    doneTitle: 'All set!',
    doneBody: 'Vaqtim now works for you. The time you get back shows here.',
    doneButton: 'Great',
  },
} as const;
