// About: the authors, where to download, the site's achievements, and two places the site never links to.
import { el, t, L, lang, data, store, toast, achieve, reduced, css, copyText } from '../core.js';
import { ACHIEVEMENTS } from '../words.js';
import { beep, found } from '../eggs.js';
import { EGGS } from '../secrets.js';

const S = (ru, en, tr) => ({ ru, en, tr: tr ?? en })[lang()] ?? en;
const CURSEFORGE = 'https://www.curseforge.com/minecraft/search?search=cosmic%20cannon';
const BRAIN = 'https://github.com/danmark-gd/titan-brain';

// ===================================================================== authors
export async function authors(view) {
  const [h, site] = await Promise.all([data('history'), data('site')]);
  const person = (name, color, letter, role, text) => el('div.person', el('div.avatar', { style: { background: color } }, letter),
    el('div', el('h3', { style: { margin: '0 0 4px' } }, name), el('p.small.muted', { style: { margin: '0 0 8px' } }, role), el('p', { style: { margin: 0 } }, text)));
  view.append(el('h1', t('authors.title')), el('p.lead', L(h.about.story)),
    el('div.people',
      person('DanmarkGD2050', '#57C7FF', 'D', S('автор идеи, главный по моду', 'the idea\'s author, runs the mod', 'fikrin sahibi, modu yönetir'),
        S('Придумал пушку и почти всё, что вокруг неё: титанов, радиацию, бункеры, космос, Титанчика. Тестирует каждую версию, решает, что войдёт в мод, и снимает о нём видео.',
          'Came up with the cannon and nearly everything around it: the titans, radiation, bunkers, the cosmos, Titanchik. Tests every version, decides what goes into the mod and makes videos about it.',
          'Topu ve etrafındaki neredeyse her şeyi buldu: titanlar, radyasyon, sığınaklar, kozmos, Titançik. Her sürümü test eder, moda neyin gireceğine karar verir ve videolar çeker.')),
      person('Ege Poyraz', '#FF7A5C', 'E', S('соавтор, друг', 'co-author, friend', 'ortak yapımcı, arkadaş'),
        S('Его обновление «Арсенал» (Beta 1.4.0) принесло метеоритный дождь, крио-нову, ионную бурю, ионную винтовку, крио-клинок, метеоритный молот, гравитационную перчатку и турецкий язык.',
          'His Arsenal update (Beta 1.4.0) brought the meteor shower, the cryo nova, the ion storm, the ion rifle, the cryo blade, the meteor hammer, the gravity gauntlet and the Turkish language.',
          'Onun Cephanelik güncellemesi (Beta 1.4.0) meteor yağmurunu, kriyo novayı, iyon fırtınasını, iyon tüfeğini, kriyo kılıcını, meteor çekicini, yerçekimi eldivenini ve Türkçeyi getirdi.'))),
    el('h2', S('Идеи зрителей', 'Viewers\' ideas', 'İzleyici fikirleri')),
    el('p', S('Некоторые вещи в мод предложили зрители канала. Их имена остаются в описании версий:', 'Some things in the mod were suggested by the channel\'s viewers. Their names stay in the release notes:', 'Moddaki bazı şeyleri kanalın izleyicileri önerdi:')),
    el('ul.ideas', [
      ['@WUBA-SUBSCRIBES', S('магнитное ядро', 'the magnetic core', 'manyetik çekirdek'), '2.8.1', 'magnetic_core'],
      ['@WUBA-SUBSCRIBES', S('металлоискатель', 'the metal detector', 'metal dedektörü'), '2.9.0', 'metal_detector'],
      ['@WUBA-SUBSCRIBES', S('сонный лунный блок', 'the sleepy moon block', 'uykulu ay bloğu'), '2.15.0', 'sleepy_moon_block'],
    ].map(([who, what, v, ico]) => el('li', el('img', { src: `img/icon/${ico}.png`, alt: '', onerror: e => (e.target.style.visibility = 'hidden') }), el('span', el('b', what), ' — ', who, el('small.muted', ' · Beta ' + v))))),
    el('h2', S('Другие проекты', 'Other projects', 'Diğer projeler')),
    el('div.projects',
      el('a.project', { href: '#/anymod' }, el('img', { src: 'projects/anymod/icon.png', alt: '' }),
        el('div', el('b', 'AnyMod'), el('small', S('Новый мод: друзья без модов заходят к тебе и видят всё оружие, блоки и мобов. Для Minecraft 26.4 и 26.3.',
          'A new mod: friends without your mods can join and see all the weapons, blocks and mobs. For Minecraft 26.4 and 26.3.', 'Yeni mod: modu olmayan arkadaşların girip tüm silahları, blokları ve yaratıkları görür. Minecraft 26.4 ve 26.3 için.')))),
      el('a.project', { href: '#/loadstudio' }, el('img', { src: 'projects/load-studio/icon.png', alt: '' }),
        el('div', el('b', 'Load Studio'), el('small', S('Новый мод: старый экран загрузки с молотом, готовые анимации и свои на HTML. Есть просмотр и мини-игра. Для Minecraft 26.4.',
          'A new mod: the old loading screen with the hammer, ready animations and your own in HTML. With a preview and a mini-game. For Minecraft 26.4.', 'Yeni mod: çekiçli eski yükleme ekranı, hazır animasyonlar ve HTML ile kendin yap. Önizleme ve mini oyun var. Minecraft 26.4 için.')))),
      el('a.project', { href: '#/bucket' }, el('img', { src: 'projects/cursed-bucket/icon.png', alt: '' }),
        el('div', el('b', S('Проклятое ведро', 'Cursed Bucket', 'Lanetli Kova')), el('small', S('Новый мод: любой моб влезает в ведро воды, и из него торчат головы. До 12 мобов сразу. Для Minecraft 26.4.',
          'A new mod: any mob fits in a water bucket, and heads stick out of it. Up to 12 mobs at once. For Minecraft 26.4.', 'Yeni mod: her mob su kovasına sığar, kafaları dışarıda kalır. Aynı anda 12 mob. Minecraft 26.4 için.')))),
      el('a.project', { href: 'kubik/', onclick: () => achieve('kubik') }, el('img', { src: 'kubik/img/emblem-128.png', alt: '' }),
        el('div', el('b', 'Kubik Launcher'), el('small', S('Открытый браузерный лаунчер для Minecraft: Java Edition — играть в старые версии прямо во вкладке, моды, паки, сборки 26.4 для ПК.',
          'An open browser launcher for Minecraft: Java Edition: old versions right in a tab, mods, packs, 26.4 packs for PC.', 'Minecraft: Java Edition için açık tarayıcı başlatıcısı.')))),
      el('a.project', { href: '#/launcher' }, el('img', { src: 'img/icon/floppy_disk.png', alt: '' }),
        el('div', el('b', S('Лаунчер 26.4 на этом сайте', 'Launcher 26.4 on this site', 'Bu sitedeki başlatıcı 26.4')), el('small', S('Проверяет настоящий jar мода и открывает тестовый мир.', 'Checks the mod\'s real jar and opens a test world.', 'Modun gerçek jar dosyasını denetler.')))),
      el('a.project', { href: BRAIN, target: '_blank', rel: 'noopener' }, el('img', { src: 'img/icon/titanchik.png', alt: '' }),
        el('div', el('b', S('Мозг Титанчика', 'Titanchik\'s brain', 'Titançik\'in beyni')), el('small', S('Нейросеть для Титанчика в игре, на GitHub.', 'The neural network for Titanchik in the game, on GitHub.', 'Oyundaki Titançik için sinir ağı.'))))),
    el('h2', S('Как сделан мод', 'How the mod is made', 'Mod nasıl yapıldı')),
    el('p', S('Cosmic Cannon делают DanmarkGD2050 и Ege Poyraz с большой помощью ИИ (Claude от Anthropic): большую часть кода, текстур и звуков написал ИИ по их идеям, а они тестируют мод и решают, что в него войдёт.',
      'Cosmic Cannon is made by DanmarkGD2050 and Ege Poyraz with a lot of help from AI (Claude by Anthropic): most of the code, textures and sounds were written by AI from their ideas, and they test it and decide what goes into the mod.',
      'Cosmic Cannon\'u DanmarkGD2050 ve Ege Poyraz, yapay zekânın (Anthropic\'in Claude\'u) büyük yardımıyla yapıyor: kodun, dokuların ve seslerin çoğunu fikirlerinden yola çıkarak yapay zekâ yazdı; onlar test ediyor ve neyin gireceğine karar veriyor.')),
    el('h2', S('Как сделан этот сайт', 'How this site is made', 'Bu site nasıl yapıldı')),
    el('p', S(`Сайт тоже написан с помощью ИИ. Все цифры, рецепты, имена и тексты справочника скрипт берёт прямо из исходников мода (Beta ${site.books[site.books.length - 1].mod}), а 3D-модели строятся из тех же кубиков, что и в игре. Картинки обычных предметов Minecraft нарисованы заново, текстуры игры не копировались.`,
      `This site is written with the help of AI too. A script takes every number, recipe, name and guide text straight from the mod's sources (Beta ${site.books[site.books.length - 1].mod}), and the 3D models are built from the same boxes as in the game. Pictures of plain Minecraft items are drawn anew; no game textures were copied.`,
      `Bu site de yapay zekâ yardımıyla yazıldı. Bir betik her sayıyı, tarifi, adı ve rehber metnini doğrudan modun kaynaklarından alır (Beta ${site.books[site.books.length - 1].mod}).`)),
    el('p.small.muted', S('Шрифты Unbounded и Golos Text — лицензия SIL Open Font License. 3D — библиотека three.js (MIT). Minecraft — товарный знак Mojang; сайт не связан с Mojang и Microsoft.',
      'Fonts Unbounded and Golos Text: SIL Open Font License. 3D: the three.js library (MIT). Minecraft is a trademark of Mojang; this site is not affiliated with Mojang or Microsoft.',
      'Unbounded ve Golos Text yazı tipleri: SIL Open Font License. 3D: three.js (MIT). Minecraft, Mojang\'ın ticari markasıdır; bu site Mojang veya Microsoft ile bağlantılı değildir.')),
    el('p', el('a.btn.ghost', { href: '#/updates' }, S('История всех версий', 'The history of every version', 'Tüm sürümlerin geçmişi'))));
}

// ===================================================================== download
export async function download(view) {
  const [h, site] = await Promise.all([data('history'), data('site')]);
  const last = h.releases[h.releases.length - 1];
  const step = (ru, en, trk) => el('li', el('div', S(ru, en, trk)));
  view.append(el('h1', t('dl.title')),
    el('p.lead', S(`Последняя версия — ${last}. Мод выкладывается на CurseForge: найди там «Cosmic Cannon» и возьми файл для своей версии Minecraft.`,
      `The latest version is ${last}. The mod is published on CurseForge: search for “Cosmic Cannon” there and take the file for your Minecraft version.`,
      `Son sürüm ${last}. Mod CurseForge\'da yayınlanıyor: orada “Cosmic Cannon” ara ve Minecraft sürümüne uygun dosyayı al.`)),
    el('p.row', el('a.btn.lum', { href: CURSEFORGE, target: '_blank', rel: 'noopener' }, el('img', { src: 'img/icon/cannon.png', alt: '' }), S('Найти на CurseForge', 'Find it on CurseForge', 'CurseForge\'da bul')),
      el('a.btn.ghost', { href: '#/updates' }, S('Что нового', 'What\'s new', 'Yenilikler'))),
    siteCopy(),
    el('div.panel', el('h3', { style: { marginTop: 0 } }, S('Что нужно', 'What you need', 'Gerekenler')), el('table.data',
      el('tr', el('th', 'Minecraft Java'), el('td', '26.3 ' + S('или', 'or', 'veya') + ' 26.4 ' + S('(файл под свою версию: …+26.3.jar или …+26.4.jar)', '(the file for your version: …+26.3.jar or …+26.4.jar)', '(sürümüne uygun dosya: …+26.3.jar veya …+26.4.jar)'))),
      el('tr', el('th', 'Fabric Loader'), el('td', '0.19.3 ' + S('или новее', 'or newer', 'veya daha yeni'))),
      el('tr', el('th', 'Fabric API'), el('td', S('любая для 26.3; для 26.4 — 0.169.3+26.4 или новее', 'any for 26.3; for 26.4: 0.169.3+26.4 or newer', '26.3 için herhangi biri; 26.4 için 0.169.3+26.4 veya daha yeni'))),
      el('tr', el('th', S('Языки', 'Languages', 'Diller')), el('td', S('русский, английский, турецкий', 'Russian, English, Turkish', 'Rusça, İngilizce, Türkçe'))))),
    el('h2', S('Как поставить', 'How to install', 'Nasıl kurulur')),
    el('ol.steps',
      step('Поставь Fabric Loader для своей версии Minecraft (через лаунчер или установщик Fabric).', 'Install Fabric Loader for your Minecraft version (with your launcher or the Fabric installer).', 'Minecraft sürümün için Fabric Loader kur (başlatıcıyla veya Fabric yükleyicisiyle).'),
      step('Скачай Fabric API и jar Cosmic Cannon под свою версию игры.', 'Download Fabric API and the Cosmic Cannon jar for your game version.', 'Fabric API\'yi ve oyun sürümüne uygun Cosmic Cannon jar dosyasını indir.'),
      step('Положи оба файла в папку mods. В лаунчере со сборками: открой сборку → «Моды» → добавь файл.', 'Put both files into the mods folder. In a launcher with profiles: open the profile → Mods → add the file.', 'İki dosyayı da mods klasörüne koy. Profilli bir başlatıcıda: profili aç → Modlar → dosyayı ekle.'),
      step('При обновлении сначала удали старый jar Cosmic Cannon, чтобы в папке был только один.', 'When updating, first remove the old Cosmic Cannon jar so that there is only one in the folder.', 'Güncellerken önce eski Cosmic Cannon jar dosyasını sil; klasörde yalnızca bir tane olsun.'),
      step('Запусти игру. На сервере мод нужен и серверу, и каждому игроку.', 'Start the game. On a server, the server and every player need the mod.', 'Oyunu başlat. Sunucuda modu hem sunucu hem her oyuncu kurmalı.')),
    el('h2', S('Мозг Титанчика', 'Titanchik\'s brain', 'Titançik\'in beyni')),
    el('p', S('Титанчик — маленький титан-нейросеть внутри мода. С мода 3.6.1 он разговаривает и без мозга: отвечает по справочнику, шутит и болтает. С мозгом он понимает больше и придумывает сам. Мозг лежит отдельно, на GitHub, и бывает разных размеров.',
      'Titanchik is the little neural-network titan inside the mod. Since the mod 3.6.1 he talks without a brain, too: he answers by the guide, jokes and chats. With a brain he understands more and makes things up himself. The brain lives separately, on GitHub, in several sizes.',
      'Titançik modun içindeki küçük sinir ağı titanıdır. 3.6.1 modundan beri beyni olmadan da konuşur: rehbere göre cevap verir, şaka yapar ve sohbet eder. Beyinle daha çok anlar ve kendisi uydurur. Beyni ayrı, GitHub\'da durur ve birkaç boyu vardır.')),
    brainCommand(),
    el('div.panel', el('h3', { style: { marginTop: 0 } }, S('Или закинь мозг прямо в игру', 'Or throw the brain straight into the game', 'Ya da beyni doğrudan oyuna at')),
      el('p', S('Скачай zip и перетащи его на окно игры: в главном меню, в паузе или в окне Титанчика (мод 3.4.3 и новее). Распаковывать не нужно. Если Mac распаковал его сам, перетащи папку. Титанчик соберёт мозг и проснётся.',
        'Download a zip and drop it on the game\'s window: in the main menu, the pause menu or Titanchik\'s window (mod 3.4.3 or newer). No need to unpack it. If your Mac unpacked it by itself, drop the folder. Titanchik joins the brain and wakes up.',
        'Zip dosyasını indir ve oyun penceresine bırak: ana menüde, duraklatmada ya da Titançik\'in penceresinde (mod 3.4.3 veya yenisi). Açmana gerek yok. Mac kendisi açtıysa klasörü bırak.')),
      el('p.row', { style: { marginBottom: 0 } }, BRAINS.map(([branch, , ru, en, tr, gb]) => el('a.btn', { href: `${BRAIN}/archive/refs/heads/${branch}.zip`, rel: 'noopener' },
        el('img', { src: 'img/icon/titanchik.png', alt: '' }), `${S(ru, en, tr)} · ${gb} ${S('ГБ', 'GB', 'GB')}`)))),
    el('p.row', el('a.btn.ghost', { href: '#/titanchik' }, S('Поговорить с ним на сайте', 'Talk to him here', 'Burada konuş'))),
    booster(),
    el('p.small.muted', S(`Модели мозгов: ${site.books.map(b => `${b.v} — ${b.model}`).join(', ')}. Модели Qwen3 — от команды Qwen (лицензия Apache 2.0), дообучены на справке мода.`,
      `Brain models: ${site.books.map(b => `${b.v}: ${b.model}`).join(', ')}. The Qwen3 models are by the Qwen team (Apache 2.0 license), fine-tuned on the mod's guide.`,
      `Beyin modelleri: ${site.books.map(b => `${b.v}: ${b.model}`).join(', ')}. Qwen3 modelleri Qwen ekibinindir (Apache 2.0), modun rehberiyle eğitildi.`)));
}

// the sizes of the brain: the branch on GitHub, the word for the command, the names, gigabytes
const BRAINS = [['tiny-3.1', 'tiny', 'Тайни', 'Tiny', 'Minik', '0,5'], ['min-3.1', 'min', 'Минимум', 'Minimum', 'Minimum', '0,7'],
  ['medium-3.1', 'medium', 'Медиум', 'Medium', 'Orta', '1,3'], ['extra-3.4', 'extra', 'Экстра', 'Extra', 'Ekstra', '3,0']];

// 3.4.3: one command that downloads the brain and connects it to the game (brain.sh and brain.ps1 at the root of the site)
function brainCommand() {
  const at = 'https://danmark-gd.github.io/';
  let win = /Windows/.test(navigator.userAgent), size = '';
  const line = el('pre.cmdline'), how = el('p'), sizes = el('div.row'), os = el('span.seg');
  const command = () => win ? size ? `& ([scriptblock]::Create((irm ${at}brain.ps1))) ${size}` : `irm ${at}brain.ps1 | iex`
    : `curl -fsSL ${at}brain.sh | sh${size ? ' -s ' + size : ''}`;
  const draw = () => {
    line.textContent = command();
    how.replaceChildren(win
      ? S('Закрой игру. Открой «PowerShell» (кнопка «Пуск», напиши powershell), вставь команду и нажми Enter.', 'Close the game. Open PowerShell (the Start button, type powershell), paste the command and press Enter.', 'Oyunu kapat. PowerShell\'i aç (Başlat düğmesi, powershell yaz), komutu yapıştır ve Enter\'a bas.')
      : S('Закрой игру. Открой «Терминал» (Cmd + пробел, напиши «Терминал»), вставь команду и нажми Enter.', 'Close the game. Open the Terminal (Cmd + space, type Terminal), paste the command and press Enter.', 'Oyunu kapat. Terminal\'i aç (Cmd + boşluk, Terminal yaz), komutu yapıştır ve Enter\'a bas.'));
    os.replaceChildren(...[[false, 'Mac, Linux'], [true, 'Windows']].map(([w, name]) => el('button', { type: 'button', 'aria-pressed': String(win === w), onclick: () => { win = w; draw(); } }, name)));
    sizes.replaceChildren(...[['', S('Сам выберет', 'Chooses itself', 'Kendisi seçer'), ''], ...BRAINS.map(([, word, ru, en, tr, gb]) => [word, S(ru, en, tr), ` ${gb} ${S('ГБ', 'GB', 'GB')}`])]
      .map(([word, name, gb]) => el('button.chip', { type: 'button', 'aria-pressed': String(size === word), onclick: () => { size = word; draw(); } }, name, gb && el('small', gb))));
  };
  const copy = el('button.btn.lum', { type: 'button', onclick: () => copyText(command(), copy) }, S('Скопировать', 'Copy', 'Kopyala'));
  draw();
  return el('div.panel', el('div.cmdhead', el('h3', S('Поставить одной командой', 'Install with one command', 'Tek komutla kur')), os), how, sizes, line, el('p.row', copy),
    el('p.small.muted', S('Команда скачает мозг с GitHub, проверит его, найдёт сборки с модом (Millida, обычный лаунчер, Prism, Modrinth, CurseForge), подключит к ним мозг и положит ускоритель. Оборвался интернет? Запусти её ещё раз, она продолжит. Пароль она не просит и ничего не удаляет. ',
      'The command downloads the brain from GitHub, checks it, finds the game folders with the mod (Millida, the usual launcher, Prism, Modrinth, CurseForge), connects the brain to them and adds the booster. The internet broke off? Run it again, it goes on. It asks for no password and deletes nothing. ',
      'Komut beyni GitHub\'dan indirir, kontrol eder, modun olduğu oyun klasörlerini bulur, beyni bağlar ve hızlandırıcıyı ekler. İnternet kesilirse yeniden çalıştır, kaldığı yerden sürer. Parola istemez, hiçbir şey silmez. '),
      el('a', { href: `${BRAIN}/blob/main/brain.sh`, target: '_blank', rel: 'noopener' }, S('Что внутри', 'What is inside', 'İçinde ne var'))));
}

// 3.4.2: Titanchik's quick sums and the link to Ollama, an add-on of its own (the mod holds no such code)
function booster() {
  const box = el('div.panel', el('h3', { style: { marginTop: 0 } }, S('Ускоритель Титанчика', 'Titanchik Booster', 'Titançik Hızlandırıcı')),
    el('p', S('С ним Титанчик отвечает в несколько раз быстрее. Команда выше ставит его сама. Без неё скачай файл и положи в папку mods рядом с модом (мод 1.0.0 или бета 3.4.2 и новее). Старый ускоритель 1.0.0 из mods удали: с модом 1.0.0 игра с ним не запустится. Один файл подходит для Minecraft 26.4 и 26.3.',
      'With it Titanchik answers several times faster. The command above adds it by itself. Without the command, download the file and put it into the mods folder beside the mod (mod 1.0.0, or a beta from 3.4.2 on). Delete the old booster 1.0.0 from mods: the game will not start with it and the mod 1.0.0. One file fits Minecraft 26.4 and 26.3.',
      'Bununla Titançik birkaç kat hızlı cevap verir. Dosyayı indir ve mods klasörüne, modun yanına koy (mod 1.0.0 ya da 3.4.2 ve sonrası betalar). Eski hızlandırıcı 1.0.0 dosyasını mods klasöründen sil: mod 1.0.0 ile oyun onunla açılmaz. Tek dosya Minecraft 26.4 ve 26.3 için uygundur.')),
    el('p.small.muted', S('Внутри маленькая программа, которая только складывает и умножает числа. Она ничего не скачивает и не выходит в интернет. Для мозгов Макс, Мега и Ультра ещё нужна бесплатная программа ',
      'Inside is a little program that only adds and multiplies numbers. It downloads nothing and does not go online. The brains Max, Mega and Ultra also need the free program ',
      'İçinde yalnızca toplayıp çarpan küçük bir program var. Hiçbir şey indirmez, internete çıkmaz. Maks, Mega ve Ultra için ücretsiz şu program da gerekir: '),
      el('a', { href: 'https://ollama.com/download', target: '_blank', rel: 'noopener' }, 'Ollama'), '.'));
  fetch('mod/versions.json', { cache: 'no-cache' }).then(r => r.json()).then(v => v.booster && box.append(el('p.row', { style: { marginBottom: 0 } },
    el('a.btn', { href: 'mod/' + encodeURIComponent(v.booster.file), download: v.booster.file }, el('img', { src: 'img/icon/titanchik.png', alt: '' }), S('Скачать ускоритель', 'Download the booster', 'Hızlandırıcıyı indir') + ` · ${Math.round(v.booster.size / 1024)} ${S('КБ', 'KB', 'KB')}`)))).catch(() => {});
  return box;
}

// the copy of the latest release kept on the site (mod/versions.json), with the launcher that checks it
function siteCopy() {
  const box = el('div.panel', el('h3', { style: { marginTop: 0 } }, S('Копия на этом сайте', 'A copy on this site', 'Bu sitedeki kopya')),
    el('p.small.muted', S('Те же файлы, что и в последнем выпуске, — для тех, у кого не открывается CurseForge. Перед установкой их можно проверить в лаунчере сайта.',
      'The same files as in the latest release, for those who cannot open CurseForge. You can check them in the site\'s launcher first.', 'Son sürümdeki dosyaların aynısı.')));
  fetch('mod/versions.json', { cache: 'no-cache' }).then(r => r.json()).then(v => {
    box.append(el('div.row', v.files.map(f => el('a.btn', { href: 'mod/' + encodeURIComponent(f.file), download: f.file }, el('img', { src: 'img/icon/cannon.png', alt: '' }),
      `${v.latest} · Minecraft ${f.mc} · ${(f.size / 1048576).toFixed(1)} ${S('МБ', 'MB', 'MB')}`)), el('a.btn.ghost', { href: '#/launcher' }, S('Проверить в лаунчере', 'Check in the launcher', 'Başlatıcıda denetle'))),
      el('p.small.muted', 'SHA-256: ' + v.files.map(f => `${f.mc} ${f.sha256.slice(0, 12)}…`).join(' · ')));
  }).catch(() => box.append(el('p.small.muted', S('Копия сейчас недоступна.', 'The copy is not available now.', 'Kopya şu an yok.'))));
  return box;
}

// ===================================================================== achievements
function shardsBox() {
  // the station's shards: one for every hidden thing found (eggs.js); the site does not say which is where
  const frags = store.get('frag', {});
  const n = EGGS.filter(e => frags[e.id]).length;
  return el('div', el('h2', S('Осколки станции', 'Station shards', 'İstasyon parçaları')),
    el('p.small.muted', S(`Найдено ${n} из ${EGGS.length}. Каждый осколок — за одну спрятанную на сайте вещь.`, `Found ${n} of ${EGGS.length}. Each shard is for one thing hidden on the site.`, `${EGGS.length} parçadan ${n} bulundu. Her parça sitede saklı bir şey için.`)),
    el('div.shards', EGGS.map(e => el('span' + (frags[e.id] ? '.have' : ''), { title: frags[e.id] ? L({ ru: e.name[0], en: e.name[1], tr: e.name[2] }) : '?' },
      frags[e.id] ? el('img', { src: e.icon, alt: '', style: { width: '70%', imageRendering: 'pixelated' } }) : '?'))),
    n >= EGGS.length ? el('p', el('a', { href: '#/cosmo' }, S('Станция собрана. Послушай её.', 'The station is whole. Listen to it.', 'İstasyon tamam. Onu dinle.'))) : null);
}
export function achievements(view) {
  const got = store.get('ach', {});
  const open = ACHIEVEMENTS.filter(a => !a.hidden), hidden = ACHIEVEMENTS.filter(a => a.hidden);
  const n = ACHIEVEMENTS.filter(a => got[a.id]).length;
  const card = a => {
    const have = !!got[a.id], secret = a.hidden && !have;
    return el('div.ach' + (have ? '.have' : '') + (secret ? '.secret' : ''),
      el('div.slot', secret ? el('b', '?') : el('img', { src: a.icon, alt: '' })),
      el('div', el('b', secret ? t('ach.hidden') : L(a.name)), el('span.small.muted', secret ? '???' : L(a.desc)),
        have ? el('small.muted', new Date(got[a.id]).toLocaleDateString(lang() === 'en' ? 'en-GB' : lang() === 'tr' ? 'tr-TR' : 'ru-RU')) : null));
  };
  const hintsBox = el('div#hints');
  import('../hints.js').then(m => hintsBox.append(m.hintsPanel())).catch(() => {});
  let armed = false;
  const reset = el('button.btn.ghost.small', { onclick: () => {
    if (!armed) { armed = true; reset.textContent = S('Точно сбросить?', 'Really reset?', 'Gerçekten sıfırlansın mı?'); setTimeout(() => { armed = false; reset.textContent = S('Сбросить прогресс', 'Reset progress', 'İlerlemeyi sıfırla'); }, 3000); return; }
    // 1.0.0: everything the achievements are counted from goes too. Only the list itself was cleared, so the ones that
    // are worked out from a count (pages seen, chapters read, shards, days, games played) came straight back
    store.set('ach', {}); store.set('best', {}); store.set('frag', {}); store.set('count', {}); store.set('seen', {}); store.set('read', {});
    store.set('days', []); store.set('played', []);
    view.replaceChildren(); achievements(view);
  } }, S('Сбросить прогресс', 'Reset progress', 'İlerlemeyi sıfırla'));
  view.append(el('h1', t('nav.achievements')), el('p.lead', t('ach.lead')),
    el('div.progress', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': ACHIEVEMENTS.length, 'aria-valuenow': n }, el('i', { style: { width: (n / ACHIEVEMENTS.length * 100) + '%' } })),
    el('p', el('b', `${n} / ${ACHIEVEMENTS.length}`)),
    el('div.achs', open.map(card)), shardsBox(), el('h2', S('Скрытые', 'Hidden', 'Gizli')),
    el('p.small.muted', S('Где их искать, сайт не скажет. Найдёшь первый — появятся загадки, но без ответов.', 'The site will not tell you where to look. Find the first one and riddles appear, but no answers.', 'Site nerede arayacağını söylemez. İlkini bul, bilmeceler çıkar ama cevap yok.')),
    el('div.achs', hidden.map(card)), hintsBox, el('p', reset));
}

// ===================================================================== not found: the void is one click away
export function notFound(view) {
  const parts = { ru: ['Такой страницы нет — похоже, она улетела в ', 'Космическую пустоту', '.'], en: ['No such page: it seems to have flown off into ', 'the Cosmic Void', '.'],
    tr: ['Böyle bir sayfa yok: ', 'Kozmik Boşluğa', ' uçmuş gibi.'] }[lang()] || ['', t('notfound'), ''];
  view.append(el('h1', '404'), el('p.lead', parts[0], el('a.quiet', { href: '#/void' }, parts[1]), parts[2]),
    el('p', el('a.btn', { href: '#/' }, S('На главную', 'Home', 'Ana sayfa')), ' ', el('a.btn.ghost', { href: '#/random' }, S('Случайный предмет', 'A random item', 'Rastgele eşya'))));
}

// ===================================================================== the Cosmic Void (never linked but from the 404)
export function voidPage(view) {
  view.classList.add('wide');
  found('h_void', 'vd6');
  const cv = el('canvas.void-canvas', { 'aria-hidden': 'true' });
  const words = el('div.void-words', el('h1', S('Космическая пустота', 'The Cosmic Void', 'Kozmik Boşluk')),
    el('p', S('Сюда улетают потерянные страницы. И кое-кто ещё.', 'Lost pages end up here. And someone else.', 'Kayıp sayfalar buraya düşer. Ve başka biri de.')),
    el('p.small', el('a.quiet', { href: '#/' }, S('выбраться', 'get out', 'çık'))));
  const box = el('div.void', cv, words);
  view.append(box);
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, alive = true, mx = 0.5, my = 0.5, clicks = 0, tyrant = null;
  const dots = Array.from({ length: 420 }, () => ({ a: Math.random() * 7, r: 40 + Math.random() * 600, s: 0.2 + Math.random() * 0.8, c: Math.random() }));
  function size() { const r = box.getBoundingClientRect(); const d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  const ro = new ResizeObserver(size); ro.observe(box); size();
  box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; });
  box.addEventListener('click', e => {
    const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (Math.hypot(x - W / 2, y - H / 2) > 60 || tyrant) return;
    clicks++;
    beep(60 + clicks * 20, 0.4, 0, 'sine', 0.08);
    if (clicks >= 3) wake();
  });
  async function wake() {
    tyrant = 'loading';
    const { stage, loadModel, buildCreature } = await import('../mc3d.js');
    if (!alive) return;
    const c3 = el('canvas.void-tyrant', { 'aria-label': S('Тиран Бездны', 'The Void Tyrant', 'Boşluk Tiranı'), role: 'img' });
    box.append(c3);
    const st = stage(c3);
    st.resize();
    const mob = await buildCreature(await loadModel('void_tyrant'));
    if (!alive) { st.renderer.dispose(); try { st.renderer.forceContextLoss(); } catch (e) { /* fine */ } return; }
    st.scene.add(mob.root);
    const h = mob.height();
    st.camera.position.set(0, h * 0.6, (h * 1.4 / 2) / Math.tan(st.camera.fov * Math.PI / 360) + h * 0.3);
    st.camera.lookAt(0, h * 0.5, 0);
    st.scene.children.filter(o => o.isLight).forEach(l => (l.intensity *= 0.35));
    tyrant = { st, mob, t0: performance.now() };
    toast(S('Тиран Бездны', 'The Void Tyrant', 'Boşluk Tiranı'), S('…заметил тебя.', '…has noticed you.', '…seni fark etti.'), 'img/icon/void_block.png');
    beep(40, 1.4, 0, 'sawtooth', 0.06); beep(55, 1.2, 0.3, 'sine', 0.06);
  }
  function frame(now) {
    if (!alive) return;
    ctx.fillStyle = 'rgba(4, 2, 12, 0.35)'; ctx.fillRect(0, 0, W, H);
    const cx = W / 2 + (mx - 0.5) * 40, cy = H / 2 + (my - 0.5) * 40;
    for (const d of dots) {
      d.a += 0.002 * d.s * (900 / (d.r + 60));
      d.r -= d.s * 0.6 * (reduced() ? 0.2 : 1);
      if (d.r < 8) { d.r = 500 + Math.random() * 200; d.a = Math.random() * 7; }
      const x = cx + Math.cos(d.a) * d.r, y = cy + Math.sin(d.a) * d.r * 0.55;
      ctx.fillStyle = d.c < 0.6 ? `rgba(180,150,255,${Math.min(1, d.r / 300)})` : d.c < 0.85 ? `rgba(154,216,255,${Math.min(1, d.r / 300)})` : `rgba(170,236,84,${Math.min(1, d.r / 300)})`;
      ctx.fillRect(x, y, 2, 2);
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 70);
    g.addColorStop(0, '#000'); g.addColorStop(0.6, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 70, 0, 7); ctx.fill();
    if (tyrant && tyrant.st) {
      const k = Math.min(1, (now - tyrant.t0) / 4000);
      tyrant.mob.root.position.y = -tyrant.mob.height() * (1 - k) * 0.9;
      tyrant.mob.root.rotation.y = Math.sin(now / 2400) * 0.4;
      if (tyrant.mob.hasFace) tyrant.mob.mood(1);
      tyrant.st.renderer.render(tyrant.st.scene, tyrant.st.camera);
    }
    requestAnimationFrame(frame);
  }
  ctx.fillStyle = '#04020c'; ctx.fillRect(0, 0, W, H);
  requestAnimationFrame(frame);
  return () => { alive = false; ro.disconnect(); if (tyrant && tyrant.st) { tyrant.mob.dispose(); tyrant.st.renderer.dispose(); try { tyrant.st.renderer.forceContextLoss(); } catch (e) { /* fine */ } } };
}

// ===================================================================== the Morse station (after answering it)
const MESSAGE = 'hi this is cosmo the seedrian. i need you help to get out. someone help me help mee. nah. no one hears it bruh.';
const CODE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.',
  q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', '.': '.-.-.-' };
export function cosmo(view) {
  view.classList.add('wide');
  const scope = el('canvas.scope', { width: 900, height: 120, 'aria-hidden': 'true' });
  const tape = el('div.morse-out.tape', { 'aria-live': 'off' });
  const plain = el('p.station-text', { 'aria-live': 'polite' });
  const status = el('p.small.muted', S('Станция Морзе. Канал открыт.', 'The Morse station. The channel is open.', 'Mors istasyonu. Kanal açık.'));
  let playing = false, timers = [], level = 0, alive = true;
  function stopAll() { timers.forEach(clearTimeout); timers = []; playing = false; btn.textContent = S('Слушать станцию', 'Listen to the station', 'İstasyonu dinle'); }
  function play() {
    if (playing) return stopAll();
    playing = true; btn.textContent = S('Стоп', 'Stop', 'Dur');
    tape.textContent = ''; plain.textContent = '';
    const unit = 0.06;
    let at = 0;
    for (const ch of (store.get('cosmo.msg', '') || MESSAGE)) {
      if (ch === ' ') { at += unit * 7; timers.push(setTimeout(() => { tape.textContent += ' / '; plain.textContent += ' '; }, at * 1000)); continue; }
      const code = CODE[ch];
      if (!code) continue;
      for (const s of code) {
        const d = s === '.' ? unit : unit * 3;
        const when = at;
        timers.push(setTimeout(() => { beep(640, d, 0, 'sine', 0.05); level = 1; tape.textContent += s === '.' ? '·' : '–'; tape.scrollLeft = tape.scrollWidth; }, when * 1000));
        timers.push(setTimeout(() => (level = 0), (when + d) * 1000));
        at += d + unit;
      }
      timers.push(setTimeout(() => { tape.textContent += ' '; plain.textContent += ch; }, (at + unit) * 1000));
      at += unit * 2;
    }
    timers.push(setTimeout(() => { stopAll(); status.textContent = S('Конец передачи. Она повторяется снова и снова.', 'End of transmission. It repeats again and again.', 'Yayın sonu. Tekrar tekrar çalıyor.'); }, at * 1000 + 400));
  }
  const btn = el('button.btn.lum', { onclick: play }, S('Слушать станцию', 'Listen to the station', 'İstasyonu dinle'));
  view.append(el('h1', S('Станция', 'The station', 'İstasyon')), status, el('div.station', scope, tape), el('p.row', btn), plain,
    el('p.small.muted', S('Ты ответил ей — и она ответила тебе. Говорят, в игре это слышит только тот, кто ответил.', 'You answered it, and it answered you. They say in the game only the one who answered can hear it.', 'Ona cevap verdin, o da sana. Derler ki oyunda bunu yalnızca cevap veren duyar.')),
    // 17.12.2026: the way to the receiver, where orders and rumours come through the noise
    el('p.small', el('a.quiet', { href: '#/radio' }, S('Сквозь помехи слышно что-то ещё… (приёмник)', 'Something else comes through the noise… (the receiver)', 'Parazitin içinden başka bir şey geliyor… (alıcı)'))));
  found('h_cosmo', 'cq7');
  const ctx = scope.getContext('2d');
  let ph = 0;
  function frame() {
    if (!alive) return;
    ph += 0.15;
    ctx.clearRect(0, 0, 900, 120);
    ctx.strokeStyle = css('--lum') || '#aaec54'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= 900; x += 3) {
      const noise = (Math.random() - 0.5) * 6;
      const y = 60 + noise + (level ? Math.sin(x / 4 + ph * 3) * 34 : Math.sin(x / 30 + ph) * 3);
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; stopAll(); };
}
