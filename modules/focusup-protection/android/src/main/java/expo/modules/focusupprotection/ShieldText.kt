package expo.modules.focusupprotection

/** Texts of the page over a blocked app, in the language chosen in OwnMinute (not the phone's). */
internal class ShieldText private constructor(val title: String, val explanation: String, val open: String, val settings: String, val back: String) {
  companion object {
    fun of(locale: String): ShieldText = texts[locale] ?: texts.getValue("en")

    private val texts = mapOf(
      "en" to ShieldText("Take a moment", "OwnMinute is protecting this app. Open its clean version in OwnMinute.", "Open in OwnMinute", "Protection settings", "Go back"),
      "ru" to ShieldText("Сделайте паузу", "Это приложение защищено OwnMinute. Откройте его чистую версию в OwnMinute.", "Открыть в OwnMinute", "Настройки защиты", "Назад"),
      "uz" to ShieldText("Biroz to‘xtang", "Bu ilova OwnMinute bilan himoyalangan. Uning toza versiyasini OwnMinute’da oching.", "OwnMinute’da ochish", "Himoya sozlamalari", "Orqaga"),
      "es" to ShieldText("Tómate un momento", "OwnMinute protege esta app. Abre su versión limpia en OwnMinute.", "Abrir en OwnMinute", "Ajustes de protección", "Atrás"),
      "fr" to ShieldText("Prenez un instant", "OwnMinute protège cette app. Ouvrez sa version épurée dans OwnMinute.", "Ouvrir dans OwnMinute", "Réglages de protection", "Retour"),
      "de" to ShieldText("Halte kurz inne", "OwnMinute schützt diese App. Öffne ihre aufgeräumte Version in OwnMinute.", "In OwnMinute öffnen", "Schutzeinstellungen", "Zurück"),
      "pt" to ShieldText("Pare um momento", "O OwnMinute protege este app. Abra a versão limpa no OwnMinute.", "Abrir no OwnMinute", "Ajustes de proteção", "Voltar"),
      "tr" to ShieldText("Bir an dur", "OwnMinute bu uygulamayı koruyor. Sade sürümünü OwnMinute’te aç.", "OwnMinute’te aç", "Koruma ayarları", "Geri"),
      "id" to ShieldText("Berhenti sejenak", "OwnMinute melindungi aplikasi ini. Buka versi bersihnya di OwnMinute.", "Buka di OwnMinute", "Pengaturan perlindungan", "Kembali"),
      "hi" to ShieldText("ज़रा रुकें", "OwnMinute इस ऐप की सुरक्षा कर रहा है। इसका साफ़ वर्शन OwnMinute में खोलें।", "OwnMinute में खोलें", "सुरक्षा सेटिंग", "वापस"),
      "bn" to ShieldText("একটু থামুন", "OwnMinute এই অ্যাপটি সুরক্ষিত রাখছে। এর পরিষ্কার সংস্করণ OwnMinute-এ খুলুন।", "OwnMinute-এ খুলুন", "সুরক্ষা সেটিংস", "ফিরে যান"),
      "zh" to ShieldText("停一下", "OwnMinute 正在保护此应用。请在 OwnMinute 中打开清爽版本。", "在 OwnMinute 中打开", "保护设置", "返回"),
      "ja" to ShieldText("ひと息つきましょう", "OwnMinuteがこのアプリを保護しています。すっきりした版をOwnMinuteで開いてください。", "OwnMinuteで開く", "保護の設定", "戻る"),
      "ko" to ShieldText("잠시 멈춰 보세요", "OwnMinute이 이 앱을 보호하고 있어요. OwnMinute에서 클린 버전을 여세요.", "OwnMinute에서 열기", "보호 설정", "뒤로"),
    )
  }
}
