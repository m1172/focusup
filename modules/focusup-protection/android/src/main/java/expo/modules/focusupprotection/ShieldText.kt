package expo.modules.focusupprotection

/** Texts of the page over a blocked app, in the language chosen in Vaqtim (not the phone's). */
internal class ShieldText private constructor(val title: String, val explanation: String, val open: String, val settings: String, val back: String) {
  companion object {
    fun of(locale: String): ShieldText = texts[locale] ?: texts.getValue("en")

    private val texts = mapOf(
      "en" to ShieldText("Take a moment", "Vaqtim is protecting this app. Open its clean version in Vaqtim.", "Open in Vaqtim", "Protection settings", "Go back"),
      "ru" to ShieldText("Сделайте паузу", "Это приложение защищено Vaqtim. Откройте его чистую версию в Vaqtim.", "Открыть в Vaqtim", "Настройки защиты", "Назад"),
      "uz" to ShieldText("Biroz to‘xtang", "Bu ilova Vaqtim bilan himoyalangan. Uning toza versiyasini Vaqtim’da oching.", "Vaqtim’da ochish", "Himoya sozlamalari", "Orqaga"),
      "es" to ShieldText("Tómate un momento", "Vaqtim protege esta app. Abre su versión limpia en Vaqtim.", "Abrir en Vaqtim", "Ajustes de protección", "Atrás"),
      "fr" to ShieldText("Prenez un instant", "Vaqtim protège cette app. Ouvrez sa version épurée dans Vaqtim.", "Ouvrir dans Vaqtim", "Réglages de protection", "Retour"),
      "de" to ShieldText("Halte kurz inne", "Vaqtim schützt diese App. Öffne ihre aufgeräumte Version in Vaqtim.", "In Vaqtim öffnen", "Schutzeinstellungen", "Zurück"),
      "pt" to ShieldText("Pare um momento", "O Vaqtim protege este app. Abra a versão limpa no Vaqtim.", "Abrir no Vaqtim", "Ajustes de proteção", "Voltar"),
      "tr" to ShieldText("Bir an dur", "Vaqtim bu uygulamayı koruyor. Sade sürümünü Vaqtim’de aç.", "Vaqtim’de aç", "Koruma ayarları", "Geri"),
      "id" to ShieldText("Berhenti sejenak", "Vaqtim melindungi aplikasi ini. Buka versi bersihnya di Vaqtim.", "Buka di Vaqtim", "Pengaturan perlindungan", "Kembali"),
      "hi" to ShieldText("ज़रा रुकें", "Vaqtim इस ऐप की सुरक्षा कर रहा है। इसका साफ़ वर्शन Vaqtim में खोलें।", "Vaqtim में खोलें", "सुरक्षा सेटिंग", "वापस"),
      "bn" to ShieldText("একটু থামুন", "Vaqtim এই অ্যাপটি সুরক্ষিত রাখছে। এর পরিষ্কার সংস্করণ Vaqtim-এ খুলুন।", "Vaqtim-এ খুলুন", "সুরক্ষা সেটিংস", "ফিরে যান"),
      "zh" to ShieldText("停一下", "Vaqtim 正在保护此应用。请在 Vaqtim 中打开清爽版本。", "在 Vaqtim 中打开", "保护设置", "返回"),
      "ja" to ShieldText("ひと息つきましょう", "Vaqtimがこのアプリを保護しています。すっきりした版をVaqtimで開いてください。", "Vaqtimで開く", "保護の設定", "戻る"),
      "ko" to ShieldText("잠시 멈춰 보세요", "Vaqtim이 이 앱을 보호하고 있어요. Vaqtim에서 클린 버전을 여세요.", "Vaqtim에서 열기", "보호 설정", "뒤로"),
    )
  }
}
