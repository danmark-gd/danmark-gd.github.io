// The achievements added on 16.12.2026: one for every game, one for every hidden thing, silly ones (the owner: "really
// silly achievements, like changing the site's text with Inspect, or searching three times and finding nothing"), the
// shards of the station, Cosmo's freedom, and the last one: every other achievement. Every one of them can be earned.
import { GAMES } from './gamelist.js';
import { EGGS } from './secrets.js';

const W = (ru, en, tr) => ({ ru, en, tr });
const I = n => 'img/icon/' + n + '.png';

const REGULAR = [
  { id: 'dj', icon: I('communicator'), name: W('Диджей', 'DJ', 'DJ'), desc: W('Включить 8-битную музыку', 'Switch on the 8-bit music', '8-bit müziği aç') },
  { id: 'quiet', icon: I('hazmat_helmet'), name: W('Тишина в библиотеке', 'Quiet in the library', 'Kütüphanede sessizlik'), desc: W('Выключить звуки сайта', 'Switch off the site\'s sounds', 'Sitenin seslerini kapat') },
  { id: 'polyglot', icon: I('guide'), name: W('Полиглот', 'Polyglot', 'Çok dilli'), desc: W('Побывать на всех трёх языках', 'Visit in all three languages', 'Üç dilde de gez') },
  { id: 'scroller', icon: I('meteor_boots'), name: W('Марафон прокрутки', 'Scroll marathon', 'Kaydırma maratonu'), desc: W('Прокрутить 30 000 пикселей', 'Scroll 30,000 pixels', '30.000 piksel kaydır') },
  { id: 'clicker', icon: I('emergency_button'), name: W('Палец-титан', 'Titan finger', 'Titan parmak'), desc: W('Тысяча кликов по сайту', 'A thousand clicks on the site', 'Sitede bin tıklama') },
  { id: 'copycat', icon: I('memory_card'), name: W('Копипастер', 'Copycat', 'Kopyacı'), desc: W('Скопировать текст с сайта', 'Copy text from the site', 'Siteden metin kopyala') },
  { id: 'printer', icon: I('photo'), name: W('Бумажная вики', 'Paper wiki', 'Kâğıt viki'), desc: W('Распечатать страницу (или открыть предпросмотр печати)', 'Print a page (or open the print preview)', 'Bir sayfayı yazdır (ya da baskı önizlemesini aç)') },
  { id: 'returner', icon: I('recall_beacon'), name: W('Снова здесь', 'Back again', 'Yine buradayım'), desc: W('Зайти в два разных дня', 'Visit on two different days', 'İki farklı günde gel') },
  { id: 'weekly', icon: I('figurine_titan'), name: W('Неделя с титаном', 'A week with the titan', 'Titanla bir hafta'), desc: W('Зайти в семь разных дней', 'Visit on seven different days', 'Yedi farklı günde gel') },
  { id: 'nightowl', icon: I('cave_flare'), name: W('Полуночник', 'Midnight visitor', 'Gece yarısı ziyaretçisi'), desc: W('Зайти между полуночью и пятью утра', 'Visit between midnight and five in the morning', 'Gece yarısı ile sabah beş arasında gel') },
  { id: 'earlybird', icon: I('bright_cloud'), name: W('Ранняя пташка', 'Early bird', 'Erkenci kuş'), desc: W('Зайти между пятью и восемью утра', 'Visit between five and eight in the morning', 'Sabah beş ile sekiz arasında gel') },
  { id: 'gamer', icon: I('star_candy'), name: W('Игрок', 'Gamer', 'Oyuncu'), desc: W('Сыграть в десять разных игр', 'Play ten different games', 'On farklı oyun oyna') },
  { id: 'arcade_all', icon: I('figurine_cannon'), name: W('Весь зал автоматов', 'The whole arcade', 'Bütün oyun salonu'), desc: W('Сыграть во все игры сайта', 'Play every game of the site', 'Sitenin bütün oyunlarını oyna') },
  { id: 'record10', icon: I('star_core'), name: W('Рекордсмен', 'Record holder', 'Rekortmen'), desc: W('Выполнить цель в десяти играх', 'Reach the goal in ten games', 'On oyunda hedefe ulaş') },
  { id: 'sandbox', icon: I('computer'), name: W('Тестер', 'Tester', 'Testçi'), desc: W('Запустить мод в лаунчере на сайте', 'Run the mod in the site\'s launcher', 'Modu sitenin başlatıcısında çalıştır') },
  { id: 'insomniac', icon: I('coffee_cup'), name: W('Не спится', 'Can\'t sleep', 'Uyuyamıyorum'), desc: W('Лечь в кровать в лаунчере с бессонницей', 'Lie in bed in the launcher with insomnia', 'Başlatıcıda uykusuzlukla yatağa yat') },
  { id: 'kubik', icon: I('meteor_cube_spawn_egg'), name: W('Кубик', 'Kubik', 'Kubik'), desc: W('Открыть Кубик Лаунчер', 'Open Kubik Launcher', 'Kubik Launcher\'ı aç') },
  { id: 'chat_cmd', icon: I('command_panel'), name: W('Командир', 'Commander', 'Komutan'), desc: W('Ввести пять разных команд в чате Титанчика', 'Use five different commands in Titanchik\'s chat', 'Titançik sohbetinde beş farklı komut kullan') },
  { id: 'skin', icon: I('photo_camera'), name: W('Это я!', 'That\'s me!', 'Bu benim!'), desc: W('Вписать свой ник, чтобы в играх была твоя голова', 'Enter your nickname so the games show your head', 'Oyunlarda kafan görünsün diye takma adını yaz') },
  { id: 'shards10', icon: I('meteor_fragment'), name: W('Осколки станции', 'Station shards', 'İstasyon parçaları'), desc: W('Собрать 10 осколков станции', 'Collect 10 station shards', '10 istasyon parçası topla') },
  { id: 'shards25', icon: I('meteorite'), name: W('Почти собрана', 'Nearly whole', 'Neredeyse tamam'), desc: W('Собрать 25 осколков станции', 'Collect 25 station shards', '25 istasyon parçası topla') },
  { id: 'shards_all', icon: I('antenna_star'), name: W('Станция собрана', 'The station is whole', 'İstasyon tamam'), desc: W('Собрать все осколки станции', 'Collect every station shard', 'Bütün istasyon parçalarını topla') },
];

const N = { ru: 'мастер', en: 'master', tr: 'usta' };
const GAME_ACH = GAMES.filter(g => g.goal != null).map(g => ({
  id: 'g_' + g.id, icon: I(g.icon), game: g.id,
  name: W(`${g.name[0]}: ${N.ru}`, `${g.name[1]}: ${N.en}`, `${g.name[2]}: ${N.tr}`),
  desc: g.lower ? W(`Пройти за ${g.goal} ходов или меньше`, `Finish in ${g.goal} moves or fewer`, `${g.goal} hamle ya da daha azında bitir`)
    : W(`Набрать ${g.goal}`, `Score ${g.goal}`, `${g.goal} puan yap`),
}));

const EGG_ACH = EGGS.filter(e => !e.old).map(e => ({ id: e.id, hidden: true, icon: e.icon, egg: true, name: W(...e.name), desc: W(...e.desc) }));

export const MORE = [
  ...REGULAR,
  ...GAME_ACH,
  ...EGG_ACH,
  { id: 'cosmo_free', hidden: true, icon: I('radiant_sapling'), name: W('Свободна', 'Free', 'Özgür'), desc: W('Освободить Космо', 'Set Cosmo free', 'Cosmo\'yu özgür bırak') },
  { id: 'all', icon: I('abyss_crown'), name: W('Абсолютно всё', 'Absolutely everything', 'Kesinlikle her şey'), desc: W('Получить все остальные достижения сайта', 'Earn every other achievement of the site', 'Sitenin diğer bütün başarımlarını kazan') },
];
