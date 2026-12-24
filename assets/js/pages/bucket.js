// Cursed Bucket: another mod by DanmarkGD2050 (24.12.2026). What it does is read from the jar itself.
import { el, lang } from '../core.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const FILE = 'cursed-bucket-1.0.0-26.4.jar', SHA = '9dfb3fd173ba84acdaf71fdd80c4ddaf2c1acd3bda5291bcf327521a485ec9a5';
const MOBS = [['Овца', 'Sheep', 'Koyun'], ['Крипер', 'Creeper', 'Creeper'], ['Корова', 'Cow', 'İnek'], ['Житель', 'Villager', 'Köylü'], ['Паук', 'Spider', 'Örümcek'],
  ['Эндермен', 'Enderman', 'Enderman'], ['Визер', 'Wither', 'Wither'], ['Дракон Края', 'Ender Dragon', 'Ender Ejderhası'], ['Железный голем', 'Iron Golem', 'Demir Golem'],
  ['Гаст', 'Ghast', 'Ghast'], ['Хранитель', 'Warden', 'Warden'], ['Титан', 'Titan', 'Titan']];

export function bucket(view) {
  // the toy: twelve mobs go in, the thirteenth does not, one click lets them all out
  let inside = [];
  const pic = el('img', { src: 'projects/cursed-bucket/icon.png', alt: S('Ведро, из которого торчит овца', 'A bucket with a sheep sticking out', 'İçinden koyun çıkan kova'), style: { width: '128px', height: '128px', imageRendering: 'pixelated' } });
  const name = el('b', { style: { fontSize: '20px' }, 'aria-live': 'polite' }), said = el('p.small.muted', { style: { minHeight: '1.5em' } });
  const paint = msg => {
    name.textContent = !inside.length ? S('Ведро воды', 'Water Bucket', 'Su Kovası')
      : S('Ведро: ', 'Bucket of ', 'Kova: ') + S(...inside[0]) + (inside.length > 1 ? ` +${inside.length - 1}` : '');
    said.textContent = msg || S(`Внутри: ${inside.length} из 12`, `Inside: ${inside.length} of 12`, `İçinde: 12'den ${inside.length}`);
  };
  const put = el('button.btn.lum', { type: 'button', onclick: () => {
    if (inside.length >= 12) return paint(S('Ведро забито! (максимум 12 мобов)', 'The bucket is full! (12 mobs max)', 'Kova dolu! (en fazla 12)'));
    inside.push(MOBS[inside.length]); paint();
  } }, S('Засунуть ещё одного', 'Stuff in another one', 'Bir tane daha sok'));
  const out = el('button.btn.ghost', { type: 'button', onclick: () => { const n = inside.length; inside = []; paint(n ? S(`Все ${n} выскочили наружу. Беги.`, `All ${n} popped out. Run.`, `${n} tanesi de fırladı. Kaç.`) : ''); } }, S('Вылить', 'Pour out', 'Boşalt'));
  paint();
  view.append(el('h1', S('Проклятое ведро', 'Cursed Bucket', 'Lanetli Kova')),
    el('p.lead', S('Маленький мод DanmarkGD2050: в ведро с водой влезает любой моб. Даже Титан.', 'A little mod by DanmarkGD2050: any mob fits in a water bucket. Even the Titan.', 'DanmarkGD2050\'nin küçük modu: su kovasına her mob sığar. Titan bile.')),
    el('p.row', el('a.btn.lum', { href: 'projects/cursed-bucket/' + FILE, download: FILE }, S('Скачать для Minecraft 26.4 (62 КБ)', 'Download for Minecraft 26.4 (62 KB)', 'Minecraft 26.4 için indir (62 KB)'))),
    el('div.panel', el('div.row', { style: { alignItems: 'center', gap: '20px' } }, pic, el('div', name, said, el('div.row', put, out)))),
    el('h2', S('Что оно делает', 'What it does', 'Ne yapar')),
    el('ul',
      el('li', S('Нажми ПКМ ведром воды по мобу, и его засосёт внутрь: он сжимается и с бульканьем влетает в ведро.', 'Right click a mob with a water bucket and it is sucked in: it shrinks and flies into the bucket with a splash.', 'Su kovasıyla bir moba sağ tıkla: küçülür ve kovaya çekilir.')),
      el('li', S('Одного мало? В одно ведро влезает до 12 мобов сразу.', 'One is not enough? Up to 12 mobs fit in one bucket.', 'Bir tane yetmez mi? Bir kovaya 12 mob sığar.')),
      el('li', S('Нажми ПКМ по блоку, и все выскочат обратно, а ведро снова станет с водой.', 'Right click a block and they all pop out again, and you get your water bucket back.', 'Bir bloğa sağ tıkla: hepsi geri fırlar, kova yine su dolu olur.')),
      el('li', S('Чужого питомца украсть нельзя: «Это чужой питомец. Ведро не тронет!»', 'You cannot steal a pet: “That\'s someone else\'s pet. Hands off the bucket!”', 'Başkasının evcil hayvanını çalamazsın.')),
      el('li', S('Новых предметов нет, поэтому на сервере мод нужен только серверу. Но смешные головы в ведре увидит тот, у кого мод стоит и в игре.', 'There are no new items, so on a server only the server needs it. The funny heads in the bucket are seen by those who have the mod in their game too.', 'Yeni eşya yok; sunucuda yalnızca sunucuya gerekir. Kovadaki kafaları ise modu kuranlar görür.'))),
    el('h2', S('Почему это смешно', 'Why it is funny', 'Neden komik')),
    el('p', S('Из ведра торчат головы. Настоящие, тех самых мобов. Несёшь в руке обычное ведёрко, а оттуда на тебя смотрят крипер, корова и дракон, и всем тесно. А потом ты «выливаешь воду» другу в дом.',
      'Heads stick out of the bucket, the real ones of those very mobs. You carry a plain little bucket, and a creeper, a cow and a dragon look at you from it, all squeezed. Then you “pour out the water” in a friend\'s house.',
      'Kovadan kafalar çıkar, hem de o mobların kendi kafaları. Elinde küçük bir kova, içinden creeper, inek ve ejderha bakıyor. Sonra “suyu” arkadaşının evine dökersin.')),
    el('h2', S('Как поставить', 'How to install', 'Nasıl kurulur')),
    el('p', S('Нужны Minecraft 26.4, Fabric Loader 0.19.3 или новее и Fabric API 0.169.3 или новее. Положи скачанный jar в папку mods (в лаунчере: сборка → «Моды» → «Файл»). Cosmic Cannon для него не обязателен.',
      'You need Minecraft 26.4, Fabric Loader 0.19.3 or newer and Fabric API 0.169.3 or newer. Put the jar into the mods folder. Cosmic Cannon is not required.', 'Minecraft 26.4, Fabric Loader 0.19.3+ ve Fabric API 0.169.3+ gerekir. Jar dosyasını mods klasörüne koy.')),
    el('p.small.muted', { style: { overflowWrap: 'anywhere' } }, 'SHA-256: ' + SHA),
    el('p', el('a.btn.ghost', { href: '#/authors' }, S('Другие проекты', 'Other projects', 'Diğer projeler'))));
}
