#!/bin/sh
# Мозг Титанчика для мода Cosmic Cannon: скачать и подключить одной командой (Mac и Linux).
#
#   curl -fsSL https://danmark-gd.github.io/brain.sh | sh                   размер подберётся сам
#   curl -fsSL https://danmark-gd.github.io/brain.sh | sh -s medium         tiny, min, medium или extra
#   curl -fsSL https://danmark-gd.github.io/brain.sh | sh -s medium ПАПКА   своя папка игры (в ней лежит mods)
#
# Что делает: скачивает мозг кусками с github.com/danmark-gd/titan-brain, проверяет контрольную сумму, кладёт его в
# ~/.cosmiccannon/brains и подключает к каждой сборке, где есть мод Cosmic Cannon; ускоритель кладёт в mods. Если мозг уже
# лежит в папке игры или в этой папке, берёт его и не скачивает.
# Ничего не удаляет (кроме старого ускорителя: его заменяет новым; мозг из mods переносит в папку мозгов), пароля не просит. Оборвалось: запусти ещё раз, продолжит с того же места.
#
# Titanchik's brain for the Cosmic Cannon mod: downloads it from github.com/danmark-gd/titan-brain, checks its SHA-256, keeps it
# in ~/.cosmiccannon/brains and connects it to every Minecraft folder that has the mod. It deletes nothing (but an older booster, which the new one replaces; a brain in mods moves to the brains folder) and needs no password.

main() {
	set -eu
	FROM="${COSMIC_FROM:-https://raw.githubusercontent.com/danmark-gd/titan-brain}"
	PART=83886080
	BOOST=cosmic-cannon-titan-boost-1.0.1.jar
	BOOST_SUM=d5071a53b6352d2761b532f80c30f8bb54011e9ebfc5b04b2c825bfd0c6c6882
	case "${LANG:-}${LC_ALL:-}" in *ru_* | *ru-*) RU=1 ;; *) RU=0 ;; esac
	if [ "$(uname -s)" = Darwin ] && [ "$RU" = 0 ]; then
		case "$(defaults read -g AppleLocale 2>/dev/null || true)" in ru*) RU=1 ;; esac
	fi

	want="${1:-auto}"
	if [ "$want" = auto ]; then
		gb=$(memory)
		if [ "$gb" -ge 8 ]; then want=medium; elif [ "$gb" -ge 6 ]; then want=min; else want=tiny; fi
		say "Памяти в компьютере: ${gb} ГБ. Беру размер: ${want}." "This computer has ${gb} GB of memory. Taking the size: ${want}."
	fi
	case "$want" in
		tiny) branch=tiny-3.1 name=cosmic-cannon-titanchik-brain-tiny-3.1.0.jar parts=7 total=530493678 need=3.3.0
			sum=b886cff15f6630864cc35950b3b3bcf1b9950f23e418599fb8043ae877e15529 ;;
		min) branch=min-3.1 name=cosmic-cannon-titanchik-brain-min-3.1.0.jar parts=8 total=658485492 need=3.3.0
			sum=b71138866e67249a03893995e15346cf44bc2dd76368045d5fb90ce67a5563e6 ;;
		medium) branch=medium-3.1 name=cosmic-cannon-titanchik-brain-medium-3.1.0.jar parts=16 total=1327105268 need=3.3.0
			sum=028f884ccc9c63618386339301429d86689034eb3620f57edd9c1d10c659f9e1 ;;
		extra) branch=extra-3.4 name=cosmic-cannon-titanchik-brain-extra-3.4.1.jar parts=38 total=3172319618 need=3.4.0
			sum=3670a707e76d2e309f7072cff56c79fbff1957100cbe9e2e6e46454754dc28ec ;;
		*) say "Не знаю размера «${want}». Есть: tiny, min, medium, extra." "There is no size \"${want}\". There are: tiny, min, medium, extra."; exit 1 ;;
	esac

	store="$HOME/.cosmiccannon/brains"
	mkdir -p "$store"
	brain="$store/$name"
	if [ -n "${2:-}" ]; then echo "$2"; else folders | sort -u; fi > "$store/.folders"
	[ "$(size "$brain")" = "$total" ] || borrow
	if [ "$(size "$brain")" = "$total" ]; then
		say "Мозг уже скачан, скачивать заново не нужно." "The brain is here already, nothing to download."
	else
		download
	fi

	n=0
	while IFS= read -r d; do connect "$d"; done < "$store/.folders"
	rm -f "$store/.folders"
	echo
	if [ "$n" = 0 ]; then
		say "Мозг скачан, но сборку с модом Cosmic Cannon я не нашёл." "The brain is downloaded, but I found no Minecraft folder with the Cosmic Cannon mod."
		say "Он лежит здесь: ${brain}" "It is here: ${brain}"
		say "В игре нажми U, потом «Мозг», «Папка» и положи этот файл туда. Или запусти команду ещё раз и допиши в конце папку игры в кавычках." \
			"In the game press U, then \"Brain\", \"Folder\", and put this file there. Or run the command again with the game's folder in quotes at the end."
	else
		say "Готово! Запусти игру заново, нажми U и спроси Титанчика о чём угодно." "Done! Start the game again, press U and ask Titanchik anything."
	fi
}

# names in messages always stand in braces: to the sh of a Mac (bash 3.2) the first byte of « or … is a letter of the name
say() {
	if [ "$RU" = 1 ]; then echo "$1"; else echo "$2"; fi
}

memory() {
	if [ "$(uname -s)" = Darwin ]; then b=$(sysctl -n hw.memsize 2>/dev/null || echo 0); echo $(((b + 536870912) / 1073741824))
	else k=$(awk '/^MemTotal/ {print $2}' /proc/meminfo 2>/dev/null || echo 0); echo $(((${k:-0} + 786432) / 1048576)); fi
}

size() {
	if [ -f "$1" ]; then wc -c < "$1" | tr -d ' '; else echo 0; fi
}

sha() {
	if command -v shasum > /dev/null 2>&1; then LC_ALL=C shasum -a 256 "$1" | cut -d' ' -f1
	elif command -v sha256sum > /dev/null 2>&1; then LC_ALL=C sha256sum "$1" | cut -d' ' -f1
	else openssl dgst -sha256 "$1" | sed 's/.*= *//'; fi
}

# 26.12.2026: the first "extra" (3.4.0) had its size written in a way the game did not read (zip64), so the game passed the brain by.
# The brain itself is the same: ten bytes of the list at the end of the file are put right in place, and it is 3.4.1.
mend() {
	[ "$want" = extra ] && [ "$(size "$1")" = "$total" ] || return 0
	[ "$(dd if="$1" bs=1 skip=3172319459 count=8 2> /dev/null | od -An -tx1 | tr -d ' \n')" = ffffffffffffffff ] || return 0
	printf '\204\260\024\275\204\260\024\275' | dd of="$1" bs=1 seek=3172319459 conv=notrunc 2> /dev/null
	printf 'CC' | dd of="$1" bs=1 seek=3172319500 conv=notrunc 2> /dev/null
}

# the brain is on this computer already: kept by this command under its old name, or put into the game's folder by hand (the game may have
# joined it from its pieces). It is taken from there, mended and checked, and nothing is downloaded again
borrow() {
	old="$store/$(echo "$name" | sed 's/extra-3.4.1/extra-3.4.0/')"
	if [ "$old" != "$brain" ]; then
		if [ -f "$old.tmp" ] && [ ! -f "$brain.tmp" ]; then mv "$old.tmp" "$brain.tmp"; fi
		rm -f "$old.piece"
	fi
	{
		echo "$old"
		while IFS= read -r d; do
			for f in "$d"/config/cosmiccannon/titanchik/brains/* "$d"/config/cosmiccannon/titanchik/* "$d"/mods/* "$d"/*; do echo "$f"; done
		done < "$store/.folders"
		for f in "$PWD"/*; do echo "$f"; done
	} | grep -i "brain-$want-" > "$store/.here" || true
	while IFS= read -r f; do
		[ "$f" != "$brain" ] && [ "$(size "$f")" = "$total" ] || continue
		case "$f" in *"-$want-3.0."*) continue ;; esac                       # the older one may be just as large
		say "Мозг уже есть на компьютере: ${f}" "The brain is on this computer already: ${f}"
		say "Проверяю его, скачивать заново не нужно..." "Checking it, nothing to download again..."
		mend "$f"
		if [ "$(sha "$f")" != "$sum" ]; then
			say "Этот файл испорчен, беру другой." "This file is spoiled, taking another."
			continue
		fi
		if [ "$f" = "$old" ]; then mv "$f" "$brain"; else ln "$f" "$brain" 2> /dev/null || cp "$f" "$brain"; fi
		break
	done < "$store/.here"
	rm -f "$store/.here"
}

# the pieces are joined as they come, so no more than one of them lies beside the brain
download() {
	tmp="$brain.tmp" piece="$brain.piece"
	free=$(df -Pk "$store" | awk 'NR == 2 {print $4}')
	left=$(((total - $(size "$tmp") + 2 * PART) / 1024))
	if [ "${free:-0}" -lt "$left" ]; then
		say "Мало места на диске: нужно ещё $((left / 1024)) МБ, свободно $((free / 1024)) МБ." "Not enough free space: $((left / 1024)) MB more needed, $((free / 1024)) MB free."
		exit 1
	fi
	k=$(($(size "$tmp") / PART))
	[ -f "$tmp" ] && dd if=/dev/null of="$tmp" bs=$PART seek=$k count=0 2> /dev/null
	say "Скачиваю мозг «${want}»: $((total / 1048576)) МБ, ${parts} кусков." "Downloading the brain \"${want}\": $((total / 1048576)) MB in ${parts} pieces."
	while [ "$k" -lt "$parts" ]; do
		k=$((k + 1))
		if [ "$k" -lt 10 ]; then nn=0$k; else nn=$k; fi
		if [ "$k" = "$parts" ]; then full=$((total - PART * (parts - 1))); else full=$PART; fi
		[ "$(size "$piece")" -gt "$full" ] && rm -f "$piece"
		say "  кусок ${k} из ${parts}" "  piece ${k} of ${parts}"
		tries=0
		while [ "$(size "$piece")" != "$full" ]; do
			curl -fL --retry 5 --retry-delay 2 --connect-timeout 20 -C - -# -o "$piece" "$FROM/$branch/$name.p$nn" || true
			tries=$((tries + 1))
			if [ "$(size "$piece")" != "$full" ] && [ "$tries" -ge 4 ]; then
				say "Не получается скачать. Проверь интернет и запусти ту же команду ещё раз: продолжу с этого места." \
					"The download does not work. Check the internet and run the same command again: it goes on from here."
				exit 1
			fi
		done
		cat "$piece" >> "$tmp"
		rm -f "$piece"
	done
	say "Проверяю мозг..." "Checking the brain..."
	if [ "$(sha "$tmp")" != "$sum" ]; then
		rm -f "$tmp"
		say "Мозг скачался с ошибкой. Запусти команду ещё раз." "The brain did not download right. Run the command again."
		exit 1
	fi
	mv "$tmp" "$brain"
}

# every folder of a game that may have the mod: Millida, the official launcher, Prism, Modrinth, CurseForge
folders() {
	for base in "$HOME/Library/Application Support" "$HOME/.local/share" "$HOME/.var/app/org.prismlauncher.PrismLauncher/data" "$HOME/Documents" "$HOME"; do
		for d in "$base"/net.millida.launcher/minecraft/profiles/* "$base"/net.millida.launcher/minecraft "$base"/minecraft "$base"/.minecraft \
			"${base}"/PrismLauncher/instances/*/.minecraft "${base}"/PrismLauncher/instances/*/minecraft "${base}"/ModrinthApp/profiles/* \
			"${base}"/com.modrinth.theseus/profiles/* "${base}"/curseforge/minecraft/Instances/*; do
			[ -d "$d/mods" ] && mod_version "$d" > /dev/null && echo "$d"
		done
	done
	# any other launcher: wherever a folder "mods" lies among the programs' data
	for base in "$HOME/Library/Application Support" "$HOME/.local/share"; do
		[ -d "$base" ] || continue
		find "$base" -maxdepth 7 -type d -name mods 2> /dev/null | while IFS= read -r d; do
			d="${d%/mods}"
			mod_version "$d" > /dev/null && echo "$d"
		done || true
	done
	return 0
}

# the newest Cosmic Cannon in a game's mods folder, as 3.4.2: from the file names, or (renamed) from what the jars say of themselves.
# 1.0.0 (31.12.2026) is the first release that is no beta, and its numbers start again below the betas': a file without "beta"
# after its number is a release, given here as r1.0.0, and a release is newer than every beta
mod_version() {
	v=$(for j in "$1"/mods/*.jar; do basename "$j"; done \
		| sed -n 's/^[Cc]osmic[-_ ]*[Cc]annon[-_ ]\([0-9][0-9]*[._][0-9][0-9]*[._][0-9][0-9]*\)\(.*\)$/\1 \2/p' \
		| awk '{ n = $1; gsub("_", ".", n); print (tolower($0) ~ /beta/ ? "0." : "1.") n }' \
		| sort -t. -k1,1n -k2,2n -k3,3n -k4,4n | tail -1)
	case "$v" in 1.*) v="r${v#1.}" ;; 0.*) v="${v#0.}" ;; esac
	if [ -z "$v" ] && command -v unzip > /dev/null 2>&1; then
		for j in "$1"/mods/*.jar; do
			t=$(unzip -p "$j" fabric.mod.json 2> /dev/null | tr -d ' \n\r\t')
			case "$t" in *'"id":"cosmiccannon"'*)
				x=$(printf '%s' "$t" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')            # 1.0.0+26.4, or 3.9.3-beta+26.4
				v=$(printf '%s' "$x" | sed -n 's/^\([0-9][0-9.]*\).*/\1/p')
				case "$x" in *[Bb]eta*) ;; *) [ -n "$v" ] && v="r$v" ;; esac ;;
			esac
		done
	fi
	[ -n "$v" ] && echo "$v"
}

# $1 at least $2 ($1 as mod_version gives it)
newer() {
	case "$1" in r*) return 0 ;; esac
	[ "$(printf '%s\n%s\n' "$1" "$2" | sort -t. -k1,1n -k2,2n -k3,3n | tail -1)" = "$1" ]
}

connect() {
	v=$(mod_version "$1" || true)
	if [ -z "$v" ]; then
		say "В папке ${1}/mods нет мода Cosmic Cannon." "There is no Cosmic Cannon in ${1}/mods."
		return 0
	fi
	if ! newer "$v" "$need"; then
		say "Сборка «$(basename "${1}")»: мод ${v#r} старый, этому мозгу нужен ${need} или новее. Обнови мод и запусти команду ещё раз." \
			"\"$(basename "${1}")\": the mod ${v#r} is too old, this brain needs ${need} or newer. Update the mod and run the command again."
		return 0
	fi
	to="$1/config/cosmiccannon/titanchik/brains"
	mkdir -p "$to"
	if [ "$(size "$to/$name")" != "$total" ]; then
		rm -f "$to/$name"
		ln "$brain" "$to/$name" 2> /dev/null || cp "$brain" "$to/$name"
	fi
	if [ "$want" = extra ]; then
		was="$to/cosmic-cannon-titanchik-brain-extra-3.4.0.jar"
		if [ "$was" -ef "$brain" ]; then rm -f "$was"; fi                  # a second name of the same file, given by this command
		for f in "$to"/*brain-extra-3.4.0*; do mend "$f"; done
	else
		# 27.12.2026: an older brain of this size would lie beside the new one, and the game might wake the old one. What this command put there
		# is only a second name of the file in ~/.cosmiccannon/brains: that name goes, the file stays
		for f in "$to"/cosmic-cannon-titanchik-brain-"$want"-*.jar; do
			[ -f "$f" ] && [ "$f" != "$to/$name" ] || continue
			if [ "$f" -ef "$store/$(basename "$f")" ]; then rm -f "$f"
			else say "  рядом лежит старый мозг $(basename "$f"): удали его, чтобы проснулся новый" "  an older brain lies beside it, $(basename "$f"): delete it so that the new one wakes up"; fi
		done
	fi
	# 1.0.0: a brain's jar that lies in mods is a mod to the game, and it asks for "Cosmic Cannon 3.3.0-beta or newer": with the
	# release (a lower number) the game would not start. A release reads its brains from the brains folder, so they move there
	case "$v" in r*)
		for f in "$1"/mods/cosmic-cannon-titanchik-brain*.jar; do
			[ -f "$f" ] || continue
			t="$to/$(basename "$f")"
			if [ ! -e "$t" ]; then
				mv "$f" "$t" && say "  перенёс мозг $(basename "$f") из mods в папку мозгов: в mods игра с модом ${v#r} из-за него не запустилась бы" \
					"  moved the brain $(basename "$f") from mods to the brains folder: in mods it would keep the game with the mod ${v#r} from starting"
			elif [ "$f" -ef "$t" ]; then
				rm -f "$f"                                                         # a second name of the same file
				say "  убрал из mods второе имя мозга $(basename "$f"): сам мозг лежит в папке мозгов" \
					"  took the second name of the brain $(basename "$f") out of mods: the brain itself lies in the brains folder"
			else
				say "  ВАЖНО: в mods лежит мозг $(basename "$f"). С модом ${v#r} игра с ним не запустится: убери его из mods." \
					"  IMPORTANT: a brain lies in mods, $(basename "$f"). The game will not start with it and the mod ${v#r}: take it out of mods."
			fi
		done ;;
	esac
	n=$((n + 1))
	say "Подключил к сборке «$(basename "${1}")» (мод ${v#r})." "Connected to \"$(basename "${1}")\" (mod ${v#r})."
	newer "$v" 3.4.2 || return 0
	[ -f "$1/mods/$BOOST" ] && return 0
	b="$store/$BOOST"
	if [ ! -f "$b" ]; then
		curl -fsL --retry 5 --connect-timeout 20 -o "$b.tmp" "$FROM/main/$BOOST" || true
		if [ -f "$b.tmp" ] && [ "$(sha "$b.tmp")" = "$BOOST_SUM" ]; then mv "$b.tmp" "$b"; else rm -f "$b.tmp"; fi
	fi
	if [ -f "$b" ]; then
		# the booster of the betas (1.0.0) asks for a mod of 3.4.2 or newer, and release 1.0.0 is a lower number: the game would not
		# start with it. The booster 1.0.1 fits the betas and the releases, so an older one makes way for it
		for j in "$1"/mods/cosmic-cannon-titan-boost*.jar; do [ -f "$j" ] && rm -f "$j"; done
		cp "$b" "$1/mods/$BOOST"
		say "  и положил ускоритель в mods" "  and put the booster into mods"
	else
		say "  ускоритель скачать не вышло, Титанчик будет думать медленнее" "  the booster did not download, Titanchik will think slower"
		for j in "$1"/mods/cosmic-cannon-titan-boost*.jar; do
			[ -f "$j" ] || continue
			case "$v" in r*) say "  ВАЖНО: в mods лежит старый ускоритель $(basename "$j"). С модом ${v#r} игра с ним не запустится: удали его или запусти команду ещё раз." \
				"  IMPORTANT: an old booster lies in mods, $(basename "$j"). The game will not start with it and the mod ${v#r}: delete it or run the command again." ;; esac
		done
	fi
}

main "$@"
