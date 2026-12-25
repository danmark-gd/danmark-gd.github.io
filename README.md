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
- `mod/` — **копия последнего выпуска мода** (jar для 26.3 и 26.4) и `mod/versions.json` (версия, размер, SHA-256).
  Её скачивает лаунчер сайта (`#/launcher`): он открывает jar как загрузчик Fabric, проверяет версии, миксины,
  языки, данные, модели и текстуры, пишет лог как latest.log и открывает тестовый мир. **С каждым выпуском мода
  файлы в `mod/` заменяют** (старые удаляют) и обновляют `versions.json`.
- `kubik/` — сам Kubik Launcher: «Играть» → Minecraft в браузере (официальный клиент скачивается с серверов Mojang; вход через Microsoft или гостем в демо-режиме; управление для телефона). Открытый проект DanMarkGD 2050, MIT; сторонние библиотеки — `kubik/THIRD_PARTY_NOTICES.md`.
- `projects/` — маленькие отдельные моды для скачивания: `anymod/` (`#/anymod`, внутри jar библиотека Polymer, LGPL-3.0), `cursed-bucket/` (`#/bucket`) и `load-studio/` (`#/loadstudio`; `screens/`, `img/`, `fonts/` и `studio.json` — копии из jar, их берут просмотр и редактор `#/loadstudio/edit`; `assets/js/loadstudio/model.js` должен писать тот же HTML, что `StudioDoc.java` в моде).
- `assets/js/seal.js` — запечатанный последний секрет сайта; его исходник хранится не здесь.

## Лицензии

- Код, тексты и картинки сайта и мода — авторов Cosmic Cannon (DanmarkGD2050 и Ege Poyraz).
  Мод и сайт сделаны с большой помощью ИИ (Claude от Anthropic).
- Шрифты Unbounded и Golos Text — SIL Open Font License 1.1 (`assets/fonts/LICENSE-*.txt`).
- three.js и OrbitControls — лицензия MIT (`assets/vendor/LICENSE-three.txt`).
- fflate — лицензия MIT (`assets/vendor/fflate.LICENSE`), взят из Kubik. Шрифт Press Start 2P — SIL OFL 1.1.
- Шрифты Monocraft, Press Start 2P и Golos Text — SIL OFL 1.1 (лицензии в `projects/load-studio/fonts/`).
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
