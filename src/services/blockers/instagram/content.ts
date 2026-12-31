/**
 * Instagram's own labels on a post: short plain text above the action bar (Like, Comment, Save). Posts had a <header>
 * before December 2026; now nothing but the position tells a label from a caption, which comes after the action bar.
 * Text inside links is a name or a place, never a label.
 */
export const instagramActionBarScript = String.raw`function(post) {
  return post.querySelector('svg[aria-label="Like" i], svg[aria-label="Unlike" i], svg[aria-label="Нравится" i], svg[aria-label="Не нравится" i], svg[aria-label="Yoqdi" i], svg[aria-label="Yoqtirish" i], svg[aria-label="Comment" i], svg[aria-label="Комментировать" i], svg[aria-label="Izoh" i], svg[aria-label="Save" i], svg[aria-label="Сохранить" i], svg[aria-label="Saqlash" i]');
}`;
export const instagramPostLabelsScript = String.raw`function(post) {
  var bar = actionBarOf(post);
  if (!bar) return [];
  var labels = [];
  var nodes = post.querySelectorAll('span, div, button');
  for (var index = 0; index < nodes.length; index++) {
    var node = nodes[index];
    if (node.compareDocumentPosition(bar) & 2) break;
    if (node.children.length || node.closest('a[href]')) continue;
    var label = (node.textContent || '').trim().toLowerCase().replace(/[\s·•.]+$/, '');
    if (label && label.length <= 80) labels.push(label);
  }
  return labels;
}`;
/** What a Home post is: one video, reposted, or labelled as made with AI. Never reads captions or comments. */
export const instagramPostTypesScript = String.raw`function(post) {
  var album = post.querySelector('ul li img, ul li video, button[aria-label="Next" i], button[aria-label="Go back" i], button[aria-label="Далее" i], button[aria-label="Keyingi" i]');
  var types = { videoPosts: Boolean(post.querySelector('video')) && !album, reposts: false, aiPosts: false };
  var ai = ['ai info', 'made with ai', 'ai-generated', 'информация об ии', 'сделано с помощью ии', 'создано с помощью ии', 'ai haqida ma’lumot', 'ai yordamida yaratilgan'];
  var labels = postLabels(post);
  post.querySelectorAll('header span, header a, header button, header [role="button"], header [aria-label]').forEach(function(node) {
    labels.push((node.getAttribute('aria-label') || node.textContent || '').trim().toLowerCase().replace(/[\s·•.]+$/, ''));
  });
  labels.forEach(function(label) {
    if (!label || label.length > 80) return;
    if (ai.includes(label)) types.aiPosts = true;
    if (/(?:^|\s)(?:reposted|repost)$|(?:^|\s)сделал\(?а?\)? репост$|репостнул\(?а?\)?$|repost qildi$/.test(label)) types.reposts = true;
  });
  // A post a friend reposted has a Repost icon over its photo, besides the one in the action bar.
  var bar = actionBarOf(post);
  post.querySelectorAll('svg[aria-label*="repost" i], svg[aria-label*="репост" i]').forEach(function(icon) {
    if (bar && icon.compareDocumentPosition(bar) & 4) types.reposts = true;
  });
  return types;
}`;
/** Source text survives Hermes compilation. Only scan explicit labels, never captions or comments. */
export const instagramSponsoredPostScript = String.raw`function(post) {
  var labels = post.querySelectorAll('header span, header a, header [aria-label], a[href*="/ads/about"], [data-testid="sponsored-label"], [aria-label="Sponsored"], [aria-label="Реклама"], [aria-label="Reklama"]');
  // Instagram's own ad label in English, Russian and Uzbek (Latin and Cyrillic).
  var sponsored = ['sponsored', 'реклама', 'рекламная публикация', 'спонсировано', 'reklama', 'homiylik', 'homiylik qilingan', 'homiylik asosida', 'ҳомийлик'];
  for (var index = 0; index < labels.length; index++) {
    var node = labels[index];
    // Labels can carry a separator dot after them ("Sponsored ·").
    var label = (node.getAttribute('aria-label') || node.textContent || '').trim().toLowerCase().replace(/[\s·•.]+$/, '');
    if (sponsored.includes(label)) return true;
  }
  return postLabels(post).some(function(label) { return label === 'ad' || sponsored.includes(label); });
}`;
