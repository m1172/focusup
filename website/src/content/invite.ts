/** The page behind an invite link to a group in OwnMinute Together (ownminute.app/g/CODE). */
import { appLink, storeFor, type Store } from '../../functions/app/index';

/** Codes have no look-alikes; the same rule as the app and the server. Nothing else is ever written into the page. */
const CODE = /^[A-HJKMNP-Z2-9]{8}$/;

const TEXTS = {
  uz: { title: 'Sizni guruhga taklif qilishdi', body: 'Do‘stlar bilan 14 kun Reels’siz. OwnMinute ilovasi bo‘lsa, taklifni oching. Bo‘lmasa, avval ilovani o‘rnating va shu kodni kiriting.', code: 'Taklif kodi', open: 'OwnMinute’ni ochish', ios: 'App Store’dan yuklash', android: 'Google Play’dan yuklash' },
  ru: { title: 'Вас пригласили в группу', body: '14 дней без Reels вместе с друзьями. Если OwnMinute уже установлен, откройте приглашение. Если нет, сначала установите приложение и введите этот код.', code: 'Код приглашения', open: 'Открыть OwnMinute', ios: 'Скачать в App Store', android: 'Скачать в Google Play' },
  en: { title: 'You’re invited to a group', body: '14 days without Reels, together with friends. If you have OwnMinute, open the invite. If not, install the app first and enter this code.', code: 'Invite code', open: 'Open OwnMinute', ios: 'Get it on the App Store', android: 'Get it on Google Play' },
};

/** The page, or null when this is not a code. Nothing opens by itself: iPhone shows an error when the app is missing. */
export function invitePage(code: string, userAgent: string): string | null {
  if (!CODE.test(code)) return null;
  const phone = storeFor(userAgent);
  const stores: Store[] = phone ? [phone] : ['ios', 'android'];
  const blocks = (Object.keys(TEXTS) as (keyof typeof TEXTS)[]).map((lang) => {
    const text = TEXTS[lang];
    return `<div lang="${lang}"${lang === 'en' ? '' : ' hidden'}><h1>${text.title}</h1><p>${text.body}</p><p class="label">${text.code}</p><p class="code">${code.slice(0, 4)}-${code.slice(4)}</p>
<a class="main" href="focusup://together/join?code=${code}">${text.open}</a>${stores.map((store) => `<a href="${appLink(store).web}">${text[store]}</a>`).join('')}</div>`;
  }).join('\n');
  const script = `(function(){var langs=navigator.languages||[navigator.language||''];for(var i=0;i<langs.length;i++){var l=String(langs[i]).slice(0,2).toLowerCase();if(l==='uz'||l==='ru'||l==='en'){var all=document.querySelectorAll('div[lang]');for(var j=0;j<all.length;j++)all[j].hidden=all[j].lang!==l;document.documentElement.lang=l;break;}}})();`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>OwnMinute Together</title><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><link rel="icon" href="/favicon.png">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#F7F8FC;color:#5A5F76;text-align:center}div[lang]{max-width:360px;padding:24px}h1{margin:0 0 8px;color:#0E1020;font-size:24px;line-height:1.25}p{margin:0;font-size:16px;line-height:1.5}.label{margin-top:24px;font-size:13px}.code{margin:4px 0 24px;color:#4338CA;font-size:30px;font-weight:700;letter-spacing:3px}a{display:block;margin-top:10px;padding:15px 20px;border-radius:16px;background:#EEEDFF;color:#4338CA;font-weight:700;text-decoration:none}a.main{background:#5B50F0;color:#fff}
@media (prefers-color-scheme:dark){body{background:#070A12;color:#A3A8BD}h1{color:#fff}.code{color:#A99FFF}a{background:#1C1938;color:#A99FFF}}</style>
</head><body><main>${blocks}</main><script>${script}</script></body></html>`;
}
