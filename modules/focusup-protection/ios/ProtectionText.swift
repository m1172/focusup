import Foundation

/// Texts that iOS shows outside the app's own screens, in every app language. "%@" is the app's name.
enum ProtectionText: Int {
  case openIn, continueIn, blocked, back, calm, open, openVaqtim, cancel, save, strict, temporary

  func callAsFunction(_ locale: String, name: String = "") -> String {
    let texts = Self.texts[locale] ?? Self.texts["en"]!
    return texts[rawValue].replacingOccurrences(of: "%@", with: name)
  }

  private static let texts: [String: [String]] = [
    "en": ["Open %@ in Vaqtim", "Continue in Vaqtim", "This app is blocked. Open Vaqtim from your Home Screen for the cleaner version.", "Go back", "Your social app. A little more intentional.", "Open %@", "Open Vaqtim", "Cancel", "Save", "Strict Mode", "Temporary Access"],
    "ru": ["Откройте %@ в Vaqtim", "Продолжите в Vaqtim", "Это приложение заблокировано. Откройте Vaqtim с главного экрана для чистой версии.", "Назад", "Пользуйтесь соцсетями осознаннее.", "Открыть %@", "Открыть Vaqtim", "Отмена", "Сохранить", "Строгий режим", "Временный доступ"],
    "uz": ["%@’ni Vaqtim’da oching", "Vaqtim’da davom eting", "Bu ilova bloklangan. Tozalangan versiya uchun bosh ekrandan Vaqtim’ni oching.", "Orqaga", "Ijtimoiy tarmoqdan ongliroq foydalaning.", "%@’ni ochish", "Vaqtim’ni ochish", "Bekor qilish", "Saqlash", "Qattiq rejim", "Vaqtinchalik kirish"],
    "es": ["Abre %@ en Vaqtim", "Continúa en Vaqtim", "Esta app está bloqueada. Abre Vaqtim desde la pantalla de inicio para ver la versión limpia.", "Atrás", "Tus redes sociales, con un poco más de intención.", "Abrir %@", "Abrir Vaqtim", "Cancelar", "Guardar", "Modo estricto", "Pausa"],
    "fr": ["Ouvrez %@ dans Vaqtim", "Continuez dans Vaqtim", "Cette app est bloquée. Ouvrez Vaqtim depuis l’écran d’accueil pour la version épurée.", "Retour", "Vos réseaux sociaux, un peu plus consciemment.", "Ouvrir %@", "Ouvrir Vaqtim", "Annuler", "Enregistrer", "Mode strict", "Pause"],
    "de": ["Öffne %@ in Vaqtim", "Weiter in Vaqtim", "Diese App ist blockiert. Öffne Vaqtim auf dem Home-Bildschirm für die aufgeräumte Version.", "Zurück", "Deine Social-App. Etwas bewusster.", "%@ öffnen", "Vaqtim öffnen", "Abbrechen", "Sichern", "Strenger Modus", "Pause"],
    "pt": ["Abra %@ no Vaqtim", "Continue no Vaqtim", "Este app está bloqueado. Abra o Vaqtim na Tela de Início para ver a versão limpa.", "Voltar", "Suas redes sociais, com um pouco mais de intenção.", "Abrir %@", "Abrir Vaqtim", "Cancelar", "Salvar", "Modo Rígido", "Pausa"],
    "tr": ["%@ uygulamasını Vaqtim’de aç", "Vaqtim’de devam et", "Bu uygulama engellendi. Sade sürüm için ana ekrandan Vaqtim’i aç.", "Geri", "Sosyal medyayı biraz daha bilinçli kullan.", "%@ uygulamasını aç", "Vaqtim’i aç", "Vazgeç", "Kaydet", "Katı Mod", "Mola"],
    "id": ["Buka %@ di Vaqtim", "Lanjutkan di Vaqtim", "Aplikasi ini diblokir. Buka Vaqtim dari Layar Utama untuk versi bersihnya.", "Kembali", "Aplikasi sosialmu, sedikit lebih sadar.", "Buka %@", "Buka Vaqtim", "Batal", "Simpan", "Mode Ketat", "Jeda"],
    "hi": ["Vaqtim में %@ खोलें", "Vaqtim में जारी रखें", "यह ऐप ब्लॉक है। साफ़ वर्शन के लिए होम स्क्रीन से Vaqtim खोलें।", "वापस", "आपका सोशल ऐप, थोड़े और ध्यान से।", "%@ खोलें", "Vaqtim खोलें", "रद्द करें", "सेव करें", "हार्ड मोड", "ब्रेक"],
    "bn": ["Vaqtim-এ %@ খুলুন", "Vaqtim-এ চালিয়ে যান", "এই অ্যাপ ব্লক করা আছে। পরিষ্কার সংস্করণের জন্য হোম স্ক্রিন থেকে Vaqtim খুলুন।", "ফিরে যান", "আপনার সোশ্যাল অ্যাপ, আরেকটু সচেতনভাবে।", "%@ খুলুন", "Vaqtim খুলুন", "বাতিল", "সেভ করুন", "হার্ড মোড", "বিরতি"],
    "zh": ["在 Vaqtim 中打开 %@", "在 Vaqtim 中继续", "此应用已被屏蔽。请从主屏幕打开 Vaqtim，使用清爽版本。", "返回", "更有意识地使用社交应用。", "打开 %@", "打开 Vaqtim", "取消", "存储", "严格模式", "休息"],
    "ja": ["Vaqtimで%@を開きましょう", "Vaqtimで続けましょう", "このアプリはブロックされています。ホーム画面からVaqtimを開くと、すっきりした版を使えます。", "戻る", "SNSを、もう少し意識して。", "%@を開く", "Vaqtimを開く", "キャンセル", "保存", "ハードモード", "休憩"],
    "ko": ["Vaqtim에서 %@ 열기", "Vaqtim에서 계속하기", "이 앱은 차단되어 있어요. 홈 화면에서 Vaqtim을 열면 클린 버전을 쓸 수 있어요.", "뒤로", "소셜 앱을 조금 더 의식적으로.", "%@ 열기", "Vaqtim 열기", "취소", "저장", "하드 모드", "휴식"],
  ]
}
