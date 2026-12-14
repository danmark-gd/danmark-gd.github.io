# Cosmic Cannon Wiki

Фан-сайт и вики мода **Cosmic Cannon** для Minecraft (Fabric, 26.3 и 26.4): всё оружие, предметы, блоки, существа,
биомы и руды, справочник мода, история версий, Титанчик (все версии его «мозга»), 3D-мастерская с настоящими
моделями мобов, лаборатория ИИ мобов, игры и калькуляторы по формулам из кода мода.

Сайт: https://danmark-gd.github.io/

## Как устроено

- `index.html` — одна страница; разделы открываются по ссылкам вида `#/wiki`, `#/mob/titan_golem`.
- `assets/js` — код сайта (модули без сборки), `assets/css/site.css` — оформление, светлая и тёмная темы.
- `data/` и `img/` **созданы скриптом** `tools/site/build_site.py` из исходников мода (репозиторий мода).
  Руками их не правят: после нового выпуска мода скрипт запускают ещё раз.
- Картинки обычных предметов Minecraft нарисованы заново скриптом, текстуры игры не копировались.

## Лицензии

- Код, тексты и картинки сайта и мода — авторов Cosmic Cannon (DanmarkGD2050 и Ege Poyraz).
  Мод и сайт сделаны с большой помощью ИИ (Claude от Anthropic).
- Шрифты Unbounded и Golos Text — SIL Open Font License 1.1 (`assets/fonts/LICENSE-*.txt`).
- three.js и OrbitControls — лицензия MIT (`assets/vendor/LICENSE-three.txt`).
- Minecraft — товарный знак Mojang. Сайт не связан с Mojang и Microsoft.

## Старый сайт

Прежний сайт этого аккаунта сохранён в ветке `old-cipher-site`.

---

# Cosmic Cannon Wiki (English)

A fan site and wiki for the **Cosmic Cannon** Minecraft mod (Fabric, 26.3 and 26.4): every weapon, item, block, mob,
biome and ore, the mod's guidebook, its version history, Titanchik (every version of his brain), a 3D workshop with
the mobs' real models, a mob AI lab, and games and calculators built on the formulas of the mod's code.
`data/` and `img/` are generated from the mod's sources by `tools/site/build_site.py`. The previous site of this
account lives in the `old-cipher-site` branch.
