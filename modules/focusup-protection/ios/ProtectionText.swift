import Foundation

/// Texts that iOS shows outside the app's own screens, in every app language. "%@" is the app's name.
enum ProtectionText: Int {
  case openIn, continueIn, blocked, back, calm, open, openOwnMinute, cancel, save, strict, temporary

  func callAsFunction(_ locale: String, name: String = "") -> String {
    let texts = Self.texts[locale] ?? Self.texts["en"]!
    return texts[rawValue].replacingOccurrences(of: "%@", with: name)
  }

  private static let texts: [String: [String]] = [
    "en": ["Open %@ in OwnMinute", "Continue in OwnMinute", "This app is blocked. Open OwnMinute from your Home Screen for the cleaner version.", "Go back", "Your social app. A little more intentional.", "Open %@", "Open OwnMinute", "Cancel", "Save", "Strict Mode", "Temporary Access"],
    "ru": ["Откройте %@ в OwnMinute", "Продолжите в OwnMinute", "Это приложение заблокировано. Откройте OwnMinute с главного экрана для чистой версии.", "Назад", "Пользуйтесь соцсетями осознаннее.", "Открыть %@", "Открыть OwnMinute", "Отмена", "Сохранить", "Строгий режим", "Временный доступ"],
    "uz": ["%@’ni OwnMinute’da oching", "OwnMinute’da davom eting", "Bu ilova bloklangan. Tozalangan versiya uchun bosh ekrandan OwnMinute’ni oching.", "Orqaga", "Ijtimoiy tarmoqdan ongliroq foydalaning.", "%@’ni ochish", "OwnMinute’ni ochish", "Bekor qilish", "Saqlash", "Qattiq rejim", "Vaqtinchalik kirish"],
    "es": ["Abre %@ en OwnMinute", "Continúa en OwnMinute", "Esta app está bloqueada. Abre OwnMinute desde la pantalla de inicio para ver la versión limpia.", "Atrás", "Tus redes sociales, con un poco más de intención.", "Abrir %@", "Abrir OwnMinute", "Cancelar", "Guardar", "Modo estricto", "Pausa"],
    "fr": ["Ouvrez %@ dans OwnMinute", "Continuez dans OwnMinute", "Cette app est bloquée. Ouvrez OwnMinute depuis l’écran d’accueil pour la version épurée.", "Retour", "Vos réseaux sociaux, un peu plus consciemment.", "Ouvrir %@", "Ouvrir OwnMinute", "Annuler", "Enregistrer", "Mode strict", "Pause"],
    "de": ["Öffne %@ in OwnMinute", "Weiter in OwnMinute", "Diese App ist blockiert. Öffne OwnMinute auf dem Home-Bildschirm für die aufgeräumte Version.", "Zurück", "Deine Social-App. Etwas bewusster.", "%@ öffnen", "OwnMinute öffnen", "Abbrechen", "Sichern", "Strenger Modus", "Pause"],
    "pt": ["Abra %@ no OwnMinute", "Continue no OwnMinute", "Este app está bloqueado. Abra o OwnMinute na Tela de Início para ver a versão limpa.", "Voltar", "Suas redes sociais, com um pouco mais de intenção.", "Abrir %@", "Abrir OwnMinute", "Cancelar", "Salvar", "Modo Rígido", "Pausa"],
    "tr": ["%@ uygulamasını OwnMinute’te aç", "OwnMinute’te devam et", "Bu uygulama engellendi. Sade sürüm için ana ekrandan OwnMinute’i aç.", "Geri", "Sosyal medyayı biraz daha bilinçli kullan.", "%@ uygulamasını aç", "OwnMinute’i aç", "Vazgeç", "Kaydet", "Katı Mod", "Mola"],
    "id": ["Buka %@ di OwnMinute", "Lanjutkan di OwnMinute", "Aplikasi ini diblokir. Buka OwnMinute dari Layar Utama untuk versi bersihnya.", "Kembali", "Aplikasi sosialmu, sedikit lebih sadar.", "Buka %@", "Buka OwnMinute", "Batal", "Simpan", "Mode Ketat", "Jeda"],
    "hi": ["OwnMinute में %@ खोलें", "OwnMinute में जारी रखें", "यह ऐप ब्लॉक है। साफ़ वर्शन के लिए होम स्क्रीन से OwnMinute खोलें।", "वापस", "आपका सोशल ऐप, थोड़े और ध्यान से।", "%@ खोलें", "OwnMinute खोलें", "रद्द करें", "सेव करें", "हार्ड मोड", "ब्रेक"],
    "bn": ["OwnMinute-এ %@ খুলুন", "OwnMinute-এ চালিয়ে যান", "এই অ্যাপ ব্লক করা আছে। পরিষ্কার সংস্করণের জন্য হোম স্ক্রিন থেকে OwnMinute খুলুন।", "ফিরে যান", "আপনার সোশ্যাল অ্যাপ, আরেকটু সচেতনভাবে।", "%@ খুলুন", "OwnMinute খুলুন", "বাতিল", "সেভ করুন", "হার্ড মোড", "বিরতি"],
    "zh": ["在 OwnMinute 中打开 %@", "在 OwnMinute 中继续", "此应用已被屏蔽。请从主屏幕打开 OwnMinute，使用清爽版本。", "返回", "更有意识地使用社交应用。", "打开 %@", "打开 OwnMinute", "取消", "存储", "严格模式", "休息"],
    "ja": ["OwnMinuteで%@を開きましょう", "OwnMinuteで続けましょう", "このアプリはブロックされています。ホーム画面からOwnMinuteを開くと、すっきりした版を使えます。", "戻る", "SNSを、もう少し意識して。", "%@を開く", "OwnMinuteを開く", "キャンセル", "保存", "ハードモード", "休憩"],
    "ko": ["OwnMinute에서 %@ 열기", "OwnMinute에서 계속하기", "이 앱은 차단되어 있어요. 홈 화면에서 OwnMinute을 열면 클린 버전을 쓸 수 있어요.", "뒤로", "소셜 앱을 조금 더 의식적으로.", "%@ 열기", "OwnMinute 열기", "취소", "저장", "하드 모드", "휴식"],
  ]
}
