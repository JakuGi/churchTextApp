# Kontext projektu – Organista (texty piesní na TV)

Tento súbor je poznámkový blok pre Clauda (a pre teba), aby sa dalo v novej
konverzácii pokračovať bez zdĺhavého čítania celého repozitára. Pri väčšej
zmene ho aktualizuj.

## 1. Čo aplikácia robí

Aplikácia pre slovenského organistu, ktorá premieta texty piesní na televízor
v kostole. Ovládanie je na tablete, text ide na druhú obrazovku.

- Knižnica piesní zo súborov `.xml`, členená podľa priečinkov na **zbierky**
  (napríklad `JKS`, `Ukazkove`, `Žalmy`).
- Piesne majú názov, špeciálne číslo `JKS` / `LS` a slohy (+ refrén).
- Vyhľadávanie podľa názvu aj podľa čísla; z nájdených piesní sa skladá **set**
  (bez duplicít – druhýkrát sa ukáže „✓ V sete“).
- **Živý režim**: veľké tlačidlá, posun slohy dopredu/dozadu, číselný výber
  slohy, **čierna obrazovka**, ktorá nezruší výber slohy.
- **Editor piesní** priamo v aplikácii (nie XML editor, ale formulár).
- **Žalmy**: responzóriový žalm sa stiahne z `lc.kbs.sk` a dá sa premietnuť
  jednorázovo alebo uložiť do zbierky *Žalmy*.
- Zálohovanie: ručný export + automatická záloha do `autosave/`.

## 2. Vetvy a verzie

| Vetva | Obsah |
| --- | --- |
| `main` | **hlavná vetva** – natívna aplikácia pre Android (to isté ako `claude/organista-android`) |
| `claude/organista-android` | vývojová vetva Androidu, drží sa na tom istom commite ako `main` |
| `claude/cool-feynman-88sk88` | pôvodná webová verzia s prerobeným castingom (nepoužíva sa) |
| `claude/cool-feynman-88sk88-chromecast` | webová verzia s Chromecastom + podrobné README |

> **Pozor:** predvolená vetva repozitára na GitHube je stále
> `claude/cool-feynman-88sk88`. Prepnúť na `main` vie iba vlastník repozitára
> (*Settings → General → Default branch*); Claude na to nemá nástroj.

**Číslovanie verzií:** všetko je zatiaľ **alfa** – `a0.x.y`, teraz `a0.2.24`.
Pôvodné čísla sa premenovali: `1.0.0 → a0.0.0`, `1.0.1 → a0.0.1`,
`1.1.0 → a0.1.0`, `1.1.1 → a0.1.1`. Číslo `1.0.0` je vyhradené pre prvú
odskúšanú verziu.

> Od 1. 12. 2026 (na želanie používateľa) rad **a0.2.x** – ďalšie úpravy
> idú ako `a0.2.<predchádzajúca+1>`.
>
> **Stále pravidlo od používateľa:** každá ďalšia úprava je nová verzia
> `a0.<rad>.<predchádzajúca+1>`, pokiaľ nepovie inak – **ale len vtedy, keď
> predchádzajúca verzia už bola vydaná** (zlúčená do `main`). Kým nie je,
> ďalšie úpravy idú do tej istej, ešte nevydanej verzie (napr. všetko
> v jednom otvorenom PR = jedna verzia). A vždy, keď sa opraví chyba,
> doplní sa jej popis do sekcie **predchádzajúcej** verzie v `CHANGELOG.md` ako
> *Známe chyby (opravené vo verzii …)* – aby bolo pri každej verzii vidieť,
> čo v nej nefungovalo.
Verzia sa zapisuje na troch miestach a musia sedieť:

- `android/app/build.gradle.kts` – `versionName` (+ zvýš `versionCode`),
- `android/app/src/main/java/sk/organista/texty/WebBridge.kt` – `versionName`,
- `package.json` – `version`.

Ku každej verzii patrí nadpis `## a0.x.y` v `CHANGELOG.md`; z neho si vydanie
na GitHube automaticky berie popis zmien.

## 3. Mapa kódu

Webová časť (spoločná pre prehliadač aj Android; žiadny build krok, čisté ES
moduly):

| Súbor | Za čo zodpovedá |
| --- | --- |
| `index.html` | celé rozhranie ovládania (knižnica, set, živý režim, editor, nastavenia) |
| `js/app.js` | hlavný ovládač – stav, prepínanie pohľadov, sety, nastavenia, zálohy, kontrola aktualizácií |
| `js/songs.js` | model piesne, parsovanie a zápis XML (vlastný formát, OpenSong, OpenLyrics/OpenLP) |
| `js/xmlparse.js` | vlastný XML parser bez závislostí (funguje v prehliadači aj v Node pri testoch) |
| `js/store.js` | ukladanie – IndexedDB / localStorage / natívne súbory v Androide |
| `js/import.js` | import priečinka s piesňami (zbierku berie z piesne) |
| `js/songindex.js` | súpis súborov v priečinku s piesňami – čo načítať a čo odobrať pri štarte |
| `js/editor.js` | editor piesní |
| `js/psalms.js` | sťahovanie a parsovanie žalmu z `lc.kbs.sk` |
| `js/bus.js` | prenos stavu medzi ovládaním a obrazovkou (BroadcastChannel + localStorage, SSE) |
| `js/cast.js` | Google Cast odosielateľ (len webová vetva) |
| `js/display-core.js` | vykreslenie textu na obrazovke vrátane dopočítania veľkosti písma |
| `js/textfit.js` | rozloženie „Najväčší text“ – poskladanie riadkov na čo najväčšie písmo |
| `display.html`, `receiver.html` | premietacia stránka a Chromecast prijímač |
| `css/app.css` | rozhranie ovládania |
| `css/screen.css` | vzhľad premietaného textu (zdieľa ho obrazovka aj náhľady) |
| `server.js` | voliteľný lokálny server s SSE relayom (`/api/stream`, `/api/state`, `/api/status`) |

Natívna časť (Kotlin, `android/app/src/main/java/sk/organista/texty/`):

| Súbor | Za čo zodpovedá |
| --- | --- |
| `MainActivity.kt` | WebView s `WebViewAssetLoader`, import priečinka (SAF), export do `Stiahnuté/Organista`, sťahovanie žalmu, inštalácia aktualizácie |
| `WebBridge.kt` | `window.OrganistaNative` – most medzi JS a Kotlinom, `versionName` |
| `Storage.kt` | súbory piesní, zbierok a setov v súkromnom priečinku aplikácie |
| `PresentationController.kt` | sledovanie externých displejov (`MediaRouter` + `DisplayManager`) |
| `SongPresentation.kt` | `android.app.Presentation` – okno na televízore (`display.html?rezim=tv`, prekresľuje sa počas prelínania) |
| `WebApp.kt` | pomocné veci okolo WebView |

## 4. Ako sa to stavia a vydáva

`.github/workflows/android.yml`:

1. spustí `npm test` (unit testy webovej časti),
2. zostaví `:app:assembleRelease`,
3. `android-latest` – vydanie, ktoré sa stále prepisuje (stály odkaz na
   stiahnutie najnovšej verzie),
4. `a0.x.y` – vlastné vydanie pre každú verziu, ktoré sa už neprepisuje,
5. voľby pri ručnom spustení (*Run workflow*):
   - **Doplniť popisy zmien ku všetkým existujúcim vydaniam** – prepíše popisy
     podľa `CHANGELOG.md`,
   - **Premenovať staré vydania v1.x.y na alfa verzie a0.x.y** – jednorazová
     akcia, ktorá už prebehla.

Podpisovanie: ak sú nastavené tajomstvá `ORGANISTA_KEYSTORE_BASE64`,
`ORGANISTA_KEYSTORE_PASSWORD`, `ORGANISTA_KEY_ALIAS`, `ORGANISTA_KEY_PASSWORD`,
APK sa podpíše vlastným kľúčom. **Bez nich má každé zostavenie iný podpis
a aktualizácia bez odinštalovania nefunguje.** Kľúč sa nikdy nesmie dostať do
repozitára. **Tajomstvá sú nastavené od 30. 11. 2026**, prvá podpísaná
verzia je a0.1.22 (kľúč `organista.jks`, alias `organista`, SHA-256
odtlačok certifikátu začína `DC:30:C4:28`; záloha kľúča je u používateľa).

Testy: `npm test` (Node `--test`, súbory `tests/*.test.js`, momentálne 62
testov). Testy žalmu používajú uložené stránky v `tests/fixtures/`.

## 5. Dôležité rozhodnutia a prečo

- **Premietanie bez Chromecastu.** V Androide sa používa `Presentation` API:
  keď systém ohlási externý displej (HDMI, bezdrôtový displej, zrkadlenie),
  aplikácia naň sama otvorí premietacie okno. Preto padla požiadavka na
  Chromecast aj na vlastný server.
- **GitHub Pages nestačí** na prenos stavu medzi dvoma zariadeniami – statická
  stránka nemá kam ukladať stav. Možnosti boli Chromecast prijímač, lokálny
  server s SSE alebo natívna druhá obrazovka; vybrala sa tretia.
- **Žalmy:** `lc.kbs.sk/#YYYYMMDD` sa skladá až v prehliadači, kým
  `lc.kbs.sk/?den=YYYYMMDD` vracia hotové HTML – preto sa sťahuje s `?den=`.
  Refrén je riadok `R.:` v úvodných súradniciach stránky; značka `R.:` zostáva
  v texte, „alebo Aleluja“ sa odreže. Názov uloženého žalmu je dátum + názov
  dňa/sviatku, pričom riadok s meninami sa preskakuje aj vtedy, keď je deň
  napísaný na tom istom riadku.
- **Vlastný XML parser**, aby tá istá logika bežala v prehliadači aj v testoch
  v Node bez akejkoľvek závislosti.
- **Ukladanie setu:** rovnaký názov sa spýta na prepísanie, iný názov uloží
  nový set. Tlačidlo *Vyprázdniť* maže len rozpracovaný set.
- **Stav na obrazovku ide okamžite** (`display-core.js`): obsah sa vypíše hneď
  a prelínanie je len rozsvietenie nového textu. Žiadny `setTimeout` medzi
  prijatím stavu a jeho vykreslením – v okne na druhej obrazovke sa časovače
  môžu oneskoriť a obraz potom zaostával o krok. Každá správa nesie `ts`
  a staršie sa zahadzujú; v Androide ide stav len natívnou cestou.
- **Zbierka = podpriečinok** (od a0.2.0, na želanie používateľa). `buildSong`
  berie `<zbierka>`/`<subor>` len pri `context.restore` a súbore so zoznamom
  `<piesne>` (záloha celej knižnice – `restoreFromAutoBackup`, ručný import
  `handleFiles` s `restore: true`); inak rozhoduje priečinok. `songToXml`
  značky stále zapisuje (kvôli zálohe). Identifikátor piesne je
  `zbierka/súbor` (pri viacerých piesňach v súbore s `#poradím`), takže po
  obnove zo zálohy sedia aj uložené sety. Obnovené / ručne načítané piesne sa
  hneď zapíšu do priečinka (`writeSongsToFolder`).
  `loadSongsFolder`: piesne v knižnici bez súboru v priečinku („siroty“) –
  keď je súbor s rovnakým názvom v inom podpriečinku (`matchMovedSongs` v
  `songindex.js`), sirota sa zmaže a `remapSongIds` prepne set, uložené sety
  aj premietanie na nové id; inak sa jej súbor dopíše. To isté prepnutie
  platí pre súbor presunutý medzi podpriečinkami.
  `writeSongFile`/`removeSongFile` pri piesni s `#` zapíšu celý súbor so
  zvyšnými piesňami (`fileSiblings`, `songsXml`).
  Editor (a0.2.1): pri zmene zbierky `currentSong()` nepodá pôvodné id, takže
  pieseň dostane nové `zbierka/súbor` → `replacedId` → `onSave` zmaže starý
  súbor a `remapSongIds` prepne sety a premietanie; obsadené id v cieľovej
  zbierke sa potvrdzuje (`askConfirm`).
- **Súpis súborov s piesňami** (`js/songindex.js`, od a0.1.11): pri štarte
  `loadSongsFolder()` zavolá natívne `scanSongsFolder` (len cesta, zbierka,
  veľkosť, čas zmeny – bez obsahu; v SAF jedným dotazom
  `DocumentsContract` na priečinok), porovná to so súpisom (`store.songIndex()`,
  v Androide súbor `data/songindex.json`) a cez `readSongFiles` si vypýta len
  nové a zmenené súbory. Súbor sa číta znova aj vtedy, keď niektorá jeho
  pieseň chýba v knižnici, alebo keď veľkosť / čas nie sú známe. Piesne zo
  zmazaných súborov sa odoberú (okrem identifikátorov, ktoré dáva aj iný
  súbor); zbierka, ktorá tým ostane prázdna, zmizne (`refreshFolderCounts`).
  `↻ Znovu načítať priečinok` = `loadSongsFolder({ full: true })`.
  Pri zmene parsovania piesní zvýš `INDEX_VERSION` – prvý štart potom
  načíta všetko.
  Číslo z názvu súboru (`numberFromFileName`) berie `buildSong` len pri
  `context.folderSystem` (od a0.2.22, `INDEX_VERSION` = 3); `importFiles`
  berie číselník zbierky najprv z uložených zbierok (`store.folders()`),
  až potom `systemForFolder`, a uložený číselník neprepisuje.
- **Priečinok `Stiahnuté/Organista/piesne` je úložisko piesní.** Číta sa pri
  každom spustení (`loadSongsFolderAtStart`), nové a upravené piesne sa doň
  zapisujú (`writeSongFile`) a zmazané sa z neho mažú (`removeSongFile`) –
  inak by sa pri ďalšom štarte vrátili.
- **Prístup k priečinku:** hlavná cesta je povolenie
  `MANAGE_EXTERNAL_STORAGE` („Prístup ku všetkým súborom“) a potom bežné
  `java.io.File` – vďaka tomu sa nič nevyberá a priečinok je predvolený.
  Cesta sa dá zmeniť (`moveSongsDir` presunie obsah). Keď povolenie nie je,
  použije sa pôvodná cesta cez SAF (strom potvrdený používateľom, uložený
  v `SharedPreferences`).
- **Živý režim ukazuje slohy ako malé obrazovky pod sebou**
  (`renderVerseScreens`), ťuknutím sa premietnu, premietaná má zelený rámik
  (`.vscreen.is-live`). Dva pôvodné náhľady sú preč. Riadky majú výšku
  `flex: 0 0 calc(50% - 4px)`, aby ich bolo pri scrollovaní vidno vždy dve.
  Obrazovka je v `.vscreen__frame` (`container-type: size`) a má rozmery
  `min(100cqw, 100cqh*16/9)` × `min(100cqh, 100cqw*9/16)` – vždy presne
  16:9. Samotné `aspect-ratio` pri `flex: 1` nefungovalo (šírka vyhrala,
  na šírku to bolo ~2,3:1). Rámik má navyše `aspect-ratio: 16/9`, aby mal
  výšku aj vtedy, keď riadok pevnú výšku nemá (tablet na výšku) – size
  containment by ho inak zrazil na nulu.
  Pod číslom slohy je `.vscreen__size` – veľkosť písma v % výšky plochy
  s textom (od a0.1.20; `createDisplay(root, { onFit })` ju ohlási po
  každom prepočte, `formatPercent` s desatinnou čiarkou) a pod ňou
  `.vscreen__px` – px prepočítané na TV 1920 × 1080 (od a0.1.21; % je z
  plochy s textom, pri zapnutom názve vyjde vyššie, hoci písmo je menšie).
  Z premietania sa dá pieseň rovno upraviť (ceruzka `#liveEdit`,
  `editCurrentSong`, návrat cez `editorReturn`).
- **Premietanie je hlavná stránka a hlavička je jednotná** (od a0.1.12,
  dizajn odsúhlasený cez HTML náhľad, kópie v projekte `dizajn/`).
  Hlavička: `Knižnica · Set · Premietanie` (`[data-goto]`, aktívne
  `is-active`), `#jumpToggle` (123 Číslo piesne – od a0.1.22 aktívny v premietaní, knižnici aj sete; `disabled` mimo
  nich; od a0.1.25 v `.topbar__mid` – v strede medzi záložkami a pravou časťou, žltý rámik a písmo), vpravo, `#displayStatus` (len natívne, ikonka `.dispstat.is-on/is-off`,
  ťuknutie = `openDisplaySettings`), ⚙ nastavenia (`.iconbtn[data-goto=settings]`)
  a úplne vpravo `.statusbar` (čas veľký, batéria pod ním). Záložky majú
  ikonky `svg.tab__icon` (nevybraté záložky majú od a0.1.32 výraznejší rámik, gradient, tieň a žlté ikonky; od a0.1.16; písmo 22 px od a0.1.20, do 1100 px 20 px, do 900 px 19 px); pod 900 px šírky sa
  skryje text „Číslo piesne“, pod 700 px sa zmenšia odstupy – natívna
  hlavička sa tak zmestí aj do 600 px (tablet na výšku). Štart:
  `showStartView()` – Premietanie, ale s prázdnym setom Knižnica (od
  a0.1.17); volá sa znova po `restoreCurrentSetBackup()`, kým organista
  sám neprepne záložku (`startViewAuto`). Prepnutie záložky **premietanie nezastaví** –
  `publish()` posiela `blank` len podľa `state.live.blank`; `#liveDot`
  (červená bodka na „Premietanie“) svieti, keď ide text na TV a organista
  je inde (`updatePresentingIndicator`). Okno `liveSetDialog` a tlačidlo
  „Set“ v premietaní sú preč, rovnako `presentingInBackground`, `#goLive`,
  `#exitLive`, `#startSet`, `#quickAdd`.
- **Stĺpec SET v premietaní** (`renderSetColumn`, `.setwrap/.setcol/.setitem`):
  zbierka + číslo (bez čísla zbierka + skrátený názov), hraná `is-current`
  (oranžová), `is-onair` zelený okraj **vnútri** políčka (`inset` box-shadow
  – vonkajší obrys `.setcol` s `overflow` po stranách orezával, a0.1.17).
  Odohraté piesne sa **nestlmujú** (`is-done` zrušené v a0.1.17 na
  želanie používateľa – všetky piesne vyzerajú rovnako). Na výšku je to
  vodorovný pás.
- **Set ↔ premietanie** (`syncSetToLive`, volá ho `renderSetList` po každej
  zmene setu): keď premietanie ukazuje set (`state.live.fromSet`) alebo je
  prázdne, `state.live.songs` sa prestavia podľa `state.set.items` a hraná
  pieseň (podľa id) zostane vybraná. Prvé naplnenie začína čiernou
  obrazovkou. Premietanie mimo setu (žalm „Premietať teraz“, `fromSet:
  false`) sa neprepisuje – späť na set sa ide ťuknutím na pieseň v sete.
  Opačný smer (rýchly výber čísla) robí ďalej `syncLiveToSet`.
  Žltý riadok v záložke Set (`.setrow.is-active`, do a0.2.11 zelený) = pieseň
  vybraná v premietaní, zelený `inset` rámik `.setrow.is-onair` = na TV; `renderLive` volá `updateSetActive()` (od a0.2.11 – predtým sa
  obnovoval len pri zmene setu a ukazoval starú pieseň). Tá istá funkcia
  ukazuje v riadku setu značku `.setrow__onair` („N. sloha“ / „Refrén“, v `.setrow__subline` vedľa `.song__sub`) pre
  `state.live.air`, keď nie je `screenBlank()`; volá ju aj
  `updatePresentingIndicator`.
- **Šípky ▲▼ v Sete** (`moveInSet`, od a0.2.6): krajné sú `disabled`;
  presun je animovaný (FLIP cez `element.animate` – polohy `.setrow` pred
  a po `renderSetList`, presunutá má `z-index` a žltý rámik ~480 ms – `inset` box-shadow, vonkajší `#setList` vpravo odrezal (a0.2.7)).
- **Zamknuté piesne v sete** (od a0.2.9): `settings.lockedSongs` (pole id,
  `lockedSongIds`/`isLocked`/`setLockedSongIds`/`toggleLock`). Tlačidlo
  `[data-lock]` (`.btn--lock.is-on`) v riadku setu (riadok od a0.2.11 bez žltého rámika), ✕ má `visibility:
  hidden`. Stráže: `removeFromSet`, `removeSongFromSet`, `startSetSwipe`
  (len upozornenie), `removeLiveSong`, kôš v `startSetColumnDrag`
  (`canRemove`); `#clearSet` nechá zamknuté, otvorenie uloženého setu ich
  pridá na koniec; `deleteSong` a `remapSongIds` zoznam upravia. V stĺpci SET
  `.setitem.is-locked` s `.setitem__lock`. Detail piesne: `#dialogLock` (`.btn--locktext`),
  `#dialogAdd` je pri zamknutej `disabled`, `#dialogInSet.is-locked`; v Knižnici
  `.btn--add.is-locked` (zámok + „V sete“). `openSongPreview` sa dá volať aj na otvorený dialóg.
- **Presúvanie v sete prstom** (`startSetDrag`): úchyt `.draghandle`
  (`touch-action: none`), presúva sa priamo DOM uzol (prekreslenie by
  prerušilo ťahanie), listenery na `window`, poradie sa zapíše po pustení.
- **Odobratie zo setu potiahnutím do strany** (`startSetSwipe`, od a0.1.35):
  `.setrow` má `touch-action: pan-y` (zvislo sa zoznam posúva), vodorovný pohyb
  > 12 px zapne švihanie, pod riadok sa vloží absolútny `.setswipe` (červený
  pás; `.list--set` je `position: relative`). Za tretinou šírky / rýchlym
  švihnutím riadok odletí, zmrští sa (výška 0, `margin-top: -8px` zje `gap`) a
  až potom `removeFromSet`. `row.dataset.swiped` zahodí klik po švihnutí.
  Poradové čísla sú od a0.1.35 mimo boxov: `#setList` je mriežka (40 px +
  zvyšok), `.setpos` má pevné `grid-row`, `.setrow` idú v stĺpci 2 za sebou –
  pri presúvaní aj švihaní čísla stoja. Drag/poradie berú len `.setrow`.
- **Presúvanie v stĺpci SET v premietaní** (`startSetColumnDrag`, od a0.1.14):
  stĺpec nemá úchyt, aby sa dal posúvať a ťukať – ťahanie sa zapne až
  **podržaním ~220 ms** (do a0.2.7 350 ms) (pohyb > 10 px predtým = posúvanie). Počas ťahania
  `touchmove` s `preventDefault` (nepasívny) zabráni posúvaniu stĺpca,
  `setColumnDrag.justDropped` zahodí klik po pustení. Od a0.2.16 sa podržanie bez pohybu (≤ 10 px) a pustenie mimo koša
  berie ako ťuknutie (`selectLiveSongById`) – predtým sa dlhšie ťuknutie zahodilo. Na výšku (`.setcol`
  má `flex-direction: row`) sa ťahá vodorovne. `reorderLiveSongs` prestaví
  `state.live.songs` podľa id, hraná pieseň ostane, potom `syncLiveToSet`.
  Od a0.2.3 sa pri podržaní ukáže kôš `#setTrash` (od a0.2.4 ikona zoznamu s mínusom, „Odobrať zo setu“) (`.settrash`, `position:
  fixed`, vytvára ho `setTrash()`): na šírku vpravo od stĺpca, na výšku pod
  pásom, ide s políčkom (od a0.2.8 poloha z `item.getBoundingClientRect()`, nie zo súradníc prsta). Prst za okrajom stĺpca = `is-over`, poradie sa vtedy
  nemení a pustenie zavolá `removeLiveSong` (mimo setu odoberie aj zo
  `state.set.items`; `air` sa nemení).
- **Premietaná sloha je oddelená od výberu** (od a0.1.15): `state.live.air`
  (`{ song, verseIndex }` alebo `null`) je to, čo ide na TV; `songIndex` /
  `verseIndex` je len výber. `air` mení iba `putOnAir()` – volá ho
  `selectVerse` (náhľad, číselné tlačidlo, klávesy čísel), `stepVerse`
  a prvé „Zobraziť text“ (`toggleBlank`, keď `air` je ešte `null`).
  Prepnutie piesne, číslo piesne, zmena / vyprázdnenie setu ani zmazanie
  premietanej piesne `air` nemenia (drží si objekt piesne; `airSong()`
  vezme novšiu podobu z `state.live.songs` podľa id, napr. po úprave).
  `publish()` posiela `airSong()`, `screenBlank()` = `blank || !air`.
  Zvýraznenie slohy (`is-active`, `is-selected`, `is-live`) = `isOnAir`.
  „Ďalšia sloha“ v piesni, ktorá nie je na TV, premietne vybranú (prvú).
  `stepSong` a `playSong` (a0.2.16) volajú `putFirstVerseOnAir()` – `air`
  ide na 1. slohu novej piesne, `blank` ostane, aké bolo (pri premietaní sa
  1. sloha hneď ukáže na TV).
  Od a0.2.8 `stepVerse` neprechádza do inej piesne: `#prevVerse` je vypnuté
  na prvej slohe, `#nextVerse` na poslednej (len keď je pieseň na TV).
- **Šírka stĺpca s náhľadmi bez JS:** `.live__body` je `container-type: size`
  a `.live__left` má šírku `52px + 4px + ((100cqh - 8px)/2 - 12px)*16/9 + 14px`
  (max 62cqw) – box je presne taký široký ako obrazovka 16:9 v riadku
  s polovičnou výškou + číslo slohy (`.vscreen__label`, 34 px). Pri zmene
  paddingov `.vscreen` treba upraviť aj tento vzorec.
- **Premietanie aj s aplikáciou na pozadí** (od a0.1.13, `PresentationService.kt`):
  okno `Presentation` patrí k obrazovke aktivity a Android ho pri `onStop`
  schová. Keď má appka povolenie „Zobrazovať cez iné aplikácie“
  (`Settings.canDrawOverlays`), `MainActivity.onStart` spustí službu v
  popredí (`specialUse`, notifikácia s „Ukončiť“), ktorá má vlastný
  `PresentationController(overlay = true)` – okno dostane typ
  `TYPE_APPLICATION_OVERLAY`. **Od a0.1.19 to nie je `Presentation`**, ale
  `OverlayScreen` (WebView cez `WindowManager.addView` s
  `createDisplayContext(display).createWindowContext(TYPE_APPLICATION_OVERLAY)`):
  `Presentation` si v Androide 11+ vytvorí window context typu prezentácia
  a `setType(OVERLAY)` potom pri `show()` hodí „Window type mismatch“ –
  appka padala hneď po pripojení TV (a0.1.13–a0.1.18). Spoločný WebView je
  `TvWebView`, rozhranie `TvScreen`. Každá chyba pri otváraní okna sa
  zachytí; zo služby potom `PresentationService.fail()` → `failed = true`,
  služba skončí a premieta aktivita (`onFailure`). Stav ide cez `publishState` do oboch
  (`PresentationService.lastState`/`instance`). Služba končí pri „Ukončiť“,
  `onTaskRemoved` a pri `finish()` aktivity. Bez povolenia ide všetko po
  starom (kontrolér aktivity). JS: `canPresentInBackground`,
  `requestOverlayPermission`, `renderBackgroundPresenting()` v nastaveniach.
  **Overené len kompiláciou v CI** – reálne správanie na tablete treba
  vyskúšať.
- **Build pri pull requeste** (`pull_request` v `android.yml`): len zostaví
  APK a uloží artefakt, kroky so zverejnením vydania sa preskočia.
- **Tablet na šírku s menšou CSS plochou** (2000×1200 pri hustote 2× =
  1000×600): stĺpce v premietaní zostávajú vedľa seba – skladanie pod seba
  je len `(orientation: portrait) and (max-width: 1024px)`.
- **Zmeny počas premietania sa prenášajú do setu** (`syncLiveToSet`): keď
  premietanie vzniklo z pripraveného setu (`state.live.fromSet`, t. j.
  `startLive(state.set.items, …)`), po každej zmene (rýchly výber čísla
  `jumpToSong`, pridanie, poradie, odobratie) sa `state.set.items` prepíše
  podľa `state.live.songs` – zostane to aj po odchode z premietania (a ide
  to do zálohy setu). Pri premietaní jednej piesne mimo setu (náhľad, žalm)
  sa do setu len pridá nová pieseň.
- **Toast notifikácie** (`toast()` v `app.js`): vždy sa okamžite ukáže
  posledná správa. Viditeľnosť riadia **časovače** (`hidden` → `display:
  none` 260 ms po odobratí `is-visible`), nie dobehnutie CSS prechodu –
  prechod vo WebView vedel zamrznúť. `is-visible` je bez prechodu (objaví sa
  hneď), doznieva len opacity pri skrývaní; `pointer-events: none`.
  Predtým bola „skrytá“ notifikácia len posunutá transformom – v premietaní
  (`top: 88px`, `translate(-50%,-200%)`) zostávala viditeľná ako prúžok hore.
  Front rady sa zámerne nepoužíva – spôsoboval zastarané správy pri
  rýchlom opakovanom ťukaní.
- **Výber slohy posunie náhľady tak, že vybraná je navrchu**
  (`updateVerseScreens`, `box.scrollTo`) a pod ňou vidno nasledujúcu.
  Posúva sa len pri zmene výberu (`verseScreens.scrolledTo`), takže napr.
  čierna obrazovka nevráti zoznam, ktorý si organista sám posunul.
  Od a0.2.19 `selectVerse` nastaví `verseScreens.force` (ťuknutie na už vybranú slohu
  posunie späť; od a0.2.20 nie vynulovaním `scrolledTo` – to vypínalo plynulý posun) a `selectLiveSongById` pri piesni s `air` vyberie `air.verseIndex`
  (pri premietaní), inak 1. slohu – vybraná je vždy len jedna sloha. Od a0.2.21
  `renderLive` pri `screenBlank()` presunie `air` do zobrazenej piesne (`blank = true`,
  `putOnAir()`), takže pri čiernej obrazovke je „kurzor“ vždy v nej (`is-cued` zrušené). Na výšku
  majú náhľady pevnú výšku (`.live__left { flex: 1 }`, `.live__right` max.
  34vh) – predtým `flex: none` nechal stĺpec rásť a vytlačil tlačidlá von.
- **Klik do textového poľa ho posunie navrch** jeho scrollovaného kontajnera
  (globálny `focusin` listener v `bindEvents()`, `input/textarea → scrollIntoView`).
  Overené len na skutočný klik/ťuknutie – programové `.focus()` cez
  Playwright/DevTools protokol niekedy `scrollIntoView({behavior:'smooth'})`
  nevykoná (automatizačná zvláštnosť, reálny dotyk funguje).
- **Veľkosť textu** (`display-core.js`): binárne hľadanie hľadá najväčšie
  písmo medzi `fontMin` a `fontMax` (% výšky plochy s textom). Riadkovanie zo
  súboru sa zachová, ak by zalomenie prinieslo menej než 10 % veľkosti navyše
  alebo ak by bolo písmo pod `fontMin`. Na záver `shrinkToFit` overí, že text
  naozaj nepreteká.
- **Rozloženie „Najväčší text“** (`js/textfit.js`, od a0.1.17, nastavenie
  `layout: 'classic' | 'max'`, **predvolené `max` od a0.1.21** – uložené
  nastavenia bez `layoutDefault: 2` sa v `loadSettings` raz prepnú na `max`,
  prepínač – od a0.2.23 zaškrtávatko `#layoutMax` v Nastaveniach
  (karta Písmo); predtým ikonka `#layoutToggle` v hlavičke). Pôvodné rozloženie (`fit()` vyššie) je nezmenené. V režime
  `max` `bestLayout()` ide v **dvoch krokoch** (na želanie používateľa:
  „ak pomôže zlúčiť / preniesť slová, urob to, ak nie, nechaj logické
  riadky“): 1) veľkosť – slohu rozdelí na slová a pre každý počet riadkov k
  nájde DP rozdelenie s najkratším najdlhším riadkom; písmo = min(strop
  `fontMax`, výška / (k × riadkovanie), šírka / najdlhší riadok), najväčšie
  je cieľ (bez ohľadu na logiku); 2) logika – pri cieli (tolerancia
  `TOLERANCE` 1,5 %) DP vyberie medzi rozloženiami, ktoré sa zmestia,
  to s najmenšou cenou (`COST`: zlom na konci pôvodného riadku 0, za
  interpunkciou 1, uprostred vety 3, spojenie pôvodných riadkov 0,5). Šírky slov
  meria canvas (`measurer()` v `display-core.js`, rovnaké písmo, pri
  veľkých písmenách `toLocaleUpperCase`), na záver DOM poistka zmenší písmo,
  keby text pretiekol. Prázdny riadok v slohe je od a0.1.37 pevný predel
  (`blankAfter` v `tokenize`, `lineWidth` cez predel = ∞, výška počíta
  `k + blanks` riadkov, vo výsledku ostane `''` → `&nbsp;`). Prázdne `.meta` (vypnutý názov / číslo slohy) sa
  v tomto režime skryjú (`hidden`), takže ich miesto dostane text. Testy:
  `tests/textfit.test.js`.
- **Keď sa zalamuje, tak vyvážene** (`setWrap()` v `display-core.js`):
  v režime `pre-wrap` sa nastaví `text-wrap: balance`, takže dlhý riadok sa
  rozdelí na rovnako dlhé časti a nezostane osamelé slovo („… jeho /
  anjeli“). Každý riadok piesne je samostatný `.line`, takže sa vyvažuje
  len v rámci neho. Balance nepridáva riadky, výpočet veľkosti platí.
  Skratka `text-wrap` nastavuje aj `text-wrap-mode` – preto sa nastavuje
  až **po** `white-space` a len pri zalamovaní (v režime `pre` by inak
  zapla zalamovanie a rozbila riadky slôh).
- **Ukladanie piesne bez prekreslenia celej knižnice** (`onSave` v
  `setupEditor()`): namiesto `store.putSongs` + `store.putFolder` +
  `reloadLibrary()` (čo pri veľkej zbierke znamená viacnásobné čítanie a
  zápis celej JSON tabuľky cez most do Androidu) sa `state.songs`/`folders`
  upravia v pamäti a zapíšu sa raz cez `store.replaceSongs`/`replaceFolders`
  (`nativeBackend.replaceAll` – len zápis, žiadne interné čítanie). Na
  strane Androida (`MainActivity.kt`) pribudla aj medzipamäť SAF priečinkov
  a súborov (`safDirCache`, `safFileCache`), lebo `DocumentFile.findFile()`
  robí pri každom volaní celý výpis priečinka cez ContentProvider – pomáha
  to len pri opakovanom ukladaní do toho istého priečinka v rámci behu
  appky, nie pri prvom uložení.
- **Nastavenia** (od a0.1.27): navrchu **O aplikácii** v jednom riadku
  (`.about`): názov, verzia, `#updateStatus` a jedno tlačidlo `#checkUpdate`
  – bez novej verzie „↻ Skontrolovať“ (`findUpdate`), s novou „⬇ Aktualizovať“
  (`btn--primary`, `onUpdateButton` → od a0.2.18 najprv `await findUpdate()`
  a stiahne najnovšiu; pri chybe kontroly ostane známa `update.latest` → `installUpdate`, bez `confirm`;
  `renderUpdateButton`). `findUpdate()` beží aj 3 s po štarte (natívne).
  Druhá obrazovka má len krátke nadpisy (`.card__point`) bez vysvetliviek.
  Priečinok s piesňami: „Zmeniť priečinok“ + cesta (`#songsDirInfo`,
  `.badge--path`), „Povoliť prístup k súborom“ + stav `#songsDirAccess`
  (`renderSongsDir`, obnovuje sa aj pri návrate do appky).
  Od a0.1.28 je `#defaultSystem` (Predvolený číselník) v karte *Zbierky
  piesní* nad `#folderAdmin` (ten `renderFolderAdmin` celý prepisuje, preto
  je select mimo neho).
  Vzhľad premietania má od a0.1.28 tri karty so skupinovými nadpismi
  `h3.card__group` (Písmo · Farby a prepínanie · Údaje; hlavička aj číslo slohy sú zaškrtávatká v `.checkgroup`; `#headerNumber` + `#headerTitle` sa skladajú do `settings.header` both/number/title/none).
  Od a0.1.36 má každá zbierka voliteľne vlastné *Údaje*: `settings.folderLook`
  (`{ zbierka: { header, showVerseLabel, verseNumberInline } }`). Navrchu Údajov
  sú predvolené zaškrtávatká, pod nimi `#folderLookList` – zbierky so
  zaškrtávatkom „použiť vlastné“, po zaškrtnutí sa pod zbierkou rozbalia jej
  nastavenia (`renderLookSettings`, `setFolderLookOwn`, `lookToChecks`/`checksToLook`). Uplatní sa
  v `displayState` cez `lookSettings(settings, song)` z `bus.js` (TV, náhľady,
  editor); `verseScreensKey` zahŕňa `folderLook` zbierky. Testy `tests/look.test.js`.
  Vysvetlivka k písmu `#fontInfo` je skrytá, ukáže ju `#fontInfoBtn` (`.infobtn`).
  Posuvníky `#fontScale` a `#fontMin` sú od a0.1.28 skryté (`label hidden`,
  prvky ostali kvôli väzbám v JS) a `loadSettings` vždy vráti `fontScale: 1`,
  `fontMin: 12`.
- **Odložený zápis knižnice po uložení piesne** (od a0.1.26): `onSave`
  najprv zapíše súbor piesne (`writeSongFile`), prekreslí a ukáže toast,
  celú knižnicu zapíše až `store.replaceLibraryLater` (~350 ms). Každé iné
  volanie úložiska najprv počká (`backend()` → `flushLibrary()`), pri
  `visibilitychange`/`pagehide` sa zapíše hneď. Editor ukáže „Ukladám…“ a
  počká jeden snímok. V Kotline `Storage.commit` zapisuje na disk na
  pozadí (jedno vlákno), `read` medzitým vracia obsah z pamäte (`latest`).
- **Sety sa ukladajú aj do súborov** vedľa priečinka s piesňami
  (`Stiahnuté/Organista/sety`, `setsDir()` v `MainActivity.kt` odvodené z
  `songsDir().parentFile`) – funguje len s povoleným `MANAGE_EXTERNAL_STORAGE`
  (bez SAF fallbacku, lebo `DocumentFile` strom sa nedá jednoducho posunúť
  na súrodenecký priečinok mimo pôvodne vybraného stromu). Načítavajú sa pri
  štarte rovnako ako piesne (`loadSetsFolderAtStart()`).
- **Načítavací pásik ukazuje každé číslo aj percentá** (`showProgress()`):
  signalizácia priebehu je oddelená od prenosu obsahu – nová správa
  `organistaImportTick` chodí za každý súbor zvlášť (lacná, len číslo),
  zatiaľ čo `organistaImportChunk` posiela obsah dávkovo po 25 (kvôli
  rýchlosti mosta).
- **Rýchly výber čísla pri premietaní hľadá podľa predpony**
  (`quickMatches()`): zadanie „25“ nájde všetky piesne, ktorých číslo
  predponou „25“ začína (25, 250, 251, …), zoradené tak, že presná zhoda je
  vždy prvá.
- **Čas a batéria vo vrchnom paneli** (`.statusbar`, `startStatusBar()`):
  čas sa počíta v JS (`toLocaleTimeString`), batéria ide cez nový natívny
  most `OrganistaNative.batteryLevel()` (Kotlin `BatteryManager`,
  `MainActivity.batteryLevel()`) – webová Battery Status API je vo väčšine
  prehliadačov zrušená/skrytá, natívny most je spoľahlivejší. Prvky majú
  spoločnú triedu (`.statusbar__time`, `.statusbar__battery`), nie id, lebo
  sa vykresľujú na dvoch miestach naraz (vrchný panel aj premietanie) a
  aktualizujú sa spolu (`$$(...).forEach`).
  Od a0.1.32 je batéria SVG (`batteryIcon()` – naplnenie podľa %, blesk),
  `is-low` (≤ 20 % a nenabíja sa: červené políčko, blikanie) a `is-charging`
  (zelená); nabíjanie dáva natívne `batteryCharging()` – od a0.1.33 zo sticky
  `ACTION_BATTERY_CHANGED` (`EXTRA_PLUGGED`/`EXTRA_STATUS`), `isCharging` je len záloha;
  batéria sa obnovuje každých 5 s a pri návrate do appky.
- **Opakovaná automatická záloha každých 20 minút je vypnutá**
  (`startAutoBackup()` už nevolá `setInterval`) – zbytočná odkedy sa
  knižnica zapisuje priamo do priečinka s piesňami pri každej zmene. Záloha
  pri spustení a pred inštaláciou aktualizácie (`autoBackup()`) zostáva.
- **Vyhľadávanie v Knižnici stojí na mieste** (od a0.1.17): `.content`
  knižnice má `overflow: hidden` a posúva sa len `#songList`
  (`overflow-y: auto`). Od a0.1.22 má pole plnú klávesnicu a `#searchKbd`
  („123“) otvorí číselnú klávesnicu `#jumpPanel` (predtým prepínal
  `inputmode` numeric/search).
- **Číselná klávesnica `#jumpPanel` je spoločná** (od a0.1.22 mimo
  `section` premietania, za `</main>`, `position: fixed`): `#jumpToggle`
  je aktívny v `JUMP_VIEWS` (premietanie, knižnica, set), pri prepnutí
  záložky sa panel zavrie. `pickFromJump`: v premietaní `jumpToSong`,
  inde `addToSet` a panel ostane otvorený s prázdnym číslom. Pri otvorenom
  paneli má `body` triedu `is-jumping` a toast ide nahor. Od a0.2.13 ho zavrie
  `focusin` na ľubovoľnom `input`/`textarea` mimo panela (inak ostal pod
  systémovou klávesnicou). Od a0.2.14 `#searchKbd` otvára panel v režime
  hľadania (`toggleJumpPanel(true, { search: true })`, `jump.search`,
  `.jumppanel.is-search` dole v strede na 2/3 šírky, `body.is-kbdsearch` dá `#songList`
  rezervu dole): klávesy píšu do `#searchInput` (`state.query`,
  `renderSongList`), chips/hodnota/výsledky sú skryté. `#searchAbc` (ikonka
  klávesnice vedľa 123) a `#jumpAbc` (ABC v paneli) panel zavrú a dajú
  fokus do poľa na koniec textu. `pointerdown` (capture) mimo panela, poľa a
  tlačidiel 123/ABC panel v režime hľadania zavrie. Od a0.2.15 `pointerdown` na `#searchInput`
  pri `searchPrefersNumbers()` (Všetky alebo zbierka so `system`) nastaví
  `inputMode = 'none'` a otvorí panel; `searchAbc` (ABC) dá `inputMode =
  'search'`, blur + focus, platí do `blur` poľa. `focusin` na poli pri
  `jump.search` panel nezatvára.
  Od a0.2.17 (mimo hľadania) je panel v strede na 60vw (na výšku celá šírka),
  od 76 px zhora po spodok, klávesnica zaberie zvyšok výšky (`grid-auto-rows:
  1fr`), výsledky majú stálu výšku 25vh. `.jumppanel__pad` = klávesnica +
  užší `.jumpactions` (`#jumpAdd` „+ Do setu“, `#jumpPlay` „▶ Premietať“; od
  a0.2.18 `flex: 1 1 0` = výška dvoch riadkov číselníka, rovnaký `gap` 10 px).
  `renderJump` vyrába výsledky sám
  (`renderQuickResults`/`pickFromJump`/`jumpToSong` sú preč); `jump.picked`
  (`.quickhit.is-picked`) = prvý výsledok, ťuknutie vyberie iný
  (`renderJump({ keepPick: true })`), klávesy a číselník znova prvý; `addFromJump` = `addToSet`
  (panel ostane), `playFromJump` = `playSong`.
  Od a0.2.18 ho zavrie aj `pointerdown` (capture) mimo `#jumpPanel`/`#jumpToggle`;
  nasledujúci `click` sa zahodí (jednorazový capture listener, max. 700 ms).
- **Pás so stovkami v Knižnici** (od a0.2.10, `renderHundreds`,
  `jumpToHundred`, `updateHundredsActive`): `#songList` je v `.librow` vedľa
  `nav#hundreds`. Ukáže sa (od a0.2.11 aj vo Všetkých piesňach) pri prázdnom hľadaní, aspoň
  20 piesňach s číslom a čísle ≥ 100; vtedy `renderSongList` nereže zoznam na
  400. Riadky `.song` majú `data-number`,
  aktívna stovka sa obnovuje pri `scroll` (rAF). Od a0.2.11 skok animuje
  `animateListScroll` – pevne 220 ms (ease-out) bez ohľadu na vzdialenosť,
  `pointerdown`/`wheel` ho preruší (`scroll-behavior: smooth` by bol pri
  dlhom skoku pomalý).
- **Vyhľadávanie v knižnici sa vyprázdňuje** (`clearLibrarySearch()`) pri
  prepnutí zbierky a pri pridaní nájdenej piesne do setu – inak filtrovalo
  knižnicu podľa starého textu aj potom, čo už nebol dôvod.
- **Tlačidlo čiernej obrazovky a rámik premietanej slohy sú teraz zelené**,
  keď je obrazovka čierna (šípka, „ZOBRAZIŤ TEXT“) a **červené**, keď sa
  premieta text („ZASTAVIŤ“) – opačne než pôvodne, pretože červená má
  organistu upozorniť na akciu, ktorú spraví ďalším ťuknutím (zastaviť), nie
  na aktuálny stav.
- **Rozpracovaný set sa priebežne zálohuje** (`persistCurrentSetBackup()`,
  volané z `renderSetList()` pri každej zmene, teda po každej mutácii
  `state.set.items`) pod pevným id `aktualny-set-zaloha` – medzi uložené
  sety aj do priečinka `sety`. Prázdny set zálohu zase zmaže. Pri štarte
  appky ho `restoreCurrentSetBackup()` obnoví do `state.set`, ak appka
  spadla s rozpracovaným (neuloženým) setom. **Pozor:** kým
  `restoreCurrentSetBackup()` neprebehne, zálohovanie je vypnuté
  (`setBackupReady`) – prvé `renderSetList()` v `reloadLibrary()` vidí ešte
  prázdny set a v a0.1.8 tým zálohu zmazalo skôr, než sa obnovila.
- **Sety a preinštalovanie** (`loadSetsFolderAtStart()`): priečinok `sety`
  je to, čo odinštalovanie prežije. Pri načítaní sa pri rovnakom id berie
  novší set (`updatedAt`) a sety, ktoré v priečinku chýbajú (napr. zo
  starších verzií), sa doň dopíšu. Po preinštalovaní appka prístup
  k súborom ešte nemá – sety sa preto načítajú aj neskôr, keď sa používateľ
  vráti s povolením (`visibilitychange` + `setsFolderLoaded`).
- **Neuložené piesne v sete** (žalm cez „+ Do setu (neukladať)“,
  `addPsalmToSet`): žijú v mape `tempSongs` (nie v `state.songs` – tú
  `reloadLibrary()` prepisuje a `store.replaceSongs` by ich uložila do
  knižnice), `songById` ich hľadá aj tam. Id majú predponu `docasny:`.
  Set (záloha aj uložený set) si ich nesie v poli `inline`
  (`inlineSongsFor`) a pri načítaní setov sa znovu zaregistrujú
  (`registerInlineSongs` v `reloadLibrary` a `loadSetsFolderAtStart`).
  „▶ Premietať“ (od a0.1.29, predtým „Premietať teraz“ mimo setu) robí
  `tempPsalmSong()` + `playSong()` – žalm pridá do setu a prepne naň.
  Dátum žalmu od a0.1.29 nie je `input type=date`, ale tlačidlo `#psalmDate`
  (`dataset.value` = ISO, text `#psalmDateText`) a vlastný kalendár
  `#calDialog` (`openCalendar`/`renderCalendar`/`pickCalendarDay`, týždeň od
  pondelka) – systémový výber sa nedal zladiť s appkou.
  Ťuknutie na `#calTitle` prepne `calendar.months` – mriežka `#calMonths`, šípky menia rok.
- **Po `reloadLibrary()` aj po uložení piesne v editore (`onSave`, od a0.2.5) sa obnovia aj piesne v premietaní** (`refreshLiveSongs`,
  od a0.2.0): `state.live.songs` drží objekty piesní, takže po znovunačítaní
  priečinka by premietanie a TV ukazovali starý text až do reštartu.
  Priečinok sa od a0.2.0 prezrie (bez `full`) aj pri `visibilitychange` (návrat
  do appky) a 4 s po „↻ Znovu načítať priečinok“ – na tablete sa po kopírovaní
  z počítača raz ukázal starý text aj v Knižnici (v prehliadači sa to
  nezopakovalo; podozrenie: oneskorená zmena veľkosti / času súboru).
- **Poradie pri štarte** (`main()`): `reloadLibrary()` → sety z priečinka a
  obnova rozpracovaného setu → až potom priečinok s piesňami (môže trvať).
  Kým beží, `songsLoading` ukazuje chýbajúce piesne setu ako „Načítavam
  pieseň…“ namiesto „Pieseň sa nenašla“.
- **Detail piesne v Knižnici** (`openSongPreview`): `#dialogAdd` (+ Do setu, od
  a0.1.25 zelené `btn--inset`), od a0.1.24 je vedľa `#dialogPlay` (▶ Premietať, od a0.1.25 tiež žlté)
  = `playSong`: pridá pieseň na koniec setu (ak tam nie je), premietanie
  mimo setu vráti na set, prepne na Premietanie a vyberie túto pieseň
  (od a0.2.16 `putFirstVerseOnAir()` – na TV ide 1. sloha, pri čiernej
  obrazovke len pripravená). Pieseň v sete má
  tlačidlo „− Odobrať zo setu“ (od a0.1.25 červené `btn--danger`). Vpravo hore je `.dialog__corner` s ✎ (`#dialogEdit`) a ✕ (`data-close-dialog`), a0.1.25; spodné „Zavrieť“ je preč. Ceruzka je všade SVG z `#liveEdit` (`EDIT_ICON` v `app.js`, trieda `.icon-edit`). Vedľa názvu je `#dialogInSet` („✓ V sete“). Od a0.1.31 je v rohu aj kôš `#dialogDelete` (`btn--danger`, `confirm`) → `deleteSong()` – spoločné s editorom (`onDelete`); pri dočasnej piesni je skrytý. Od a0.1.34 sa zavrie aj ťuknutím mimo okna (`pointerdown` aj `click` mimo obdĺžnika dialógu; od a0.1.36 rovnako `#psalmDialog` a `#calDialog`). Ťuknutie na riadok v záložke **Set** otvorí
  tiež tento detail (od a0.1.24; predtým hneď premietalo).
- **Upraviť text naraz** v editore (`#edPasteAll`, od a0.1.31; predtým
  „Vložiť celý text naraz“ s prázdnym oknom): `#pasteText` sa naplní slohami
  z `form.verses` (sloha „N. “, refrén „R: “, prázdne riadky vnútri slohy sa
  zlúčia, aby sa nerozdelila) – `splitPastedText` ich pri „Nahradiť“ znovu
  rozdelí.
- **Editor piesní** (od a0.2.1, hlavička upravená v a0.2.2): pri
  `body.is-editor` je v hlavičke len `.topbar__editor` – ← Späť
  (`#editorCancel`), `.topbar__edtitle` s `#editorHeading` (Úprava / Nová
  pieseň, žltý) a `#editorHeadTitle` („· názov“, `renderHeadTitle` pri
  písaní), `#editorDirty`, `#editorDelete` (kôš + Zmazať), `#editorSave`
  (disketa + Uložiť) – `.btn.edbtn` s `svg.tab__icon`, Späť `.edbtn--back`
  v štýle nevybranej záložky so žltou šípkou; `#editorExport` je zatiaľ `hidden`
  – a `.statusbar`; ostatné časti hlavičky CSS skryje. Pod hlavičkou je
  `.editor__top` – v jednom riadku polia Názov (`#edTitle`), Zbierka
  (`#edFolder` / `#edNewFolderField`), Číslovanie (`#edSystem`, predtým
  „Spevník“) a Číslo (`.field--title/--folder/--system/--number`), pod ním
  `#edNumberWarn`. V `.editor__meta` pod „Náhľadom“ je `#edPasteAll` (Upraviť text
  naraz, `.editor__pasteall`; riadok `.verses-head` so „Slohy“ je od a0.2.2
  preč) a autor s melódiou; na výšku je náhľad a údaje vedľa seba nad slohami
  (`column-reverse`, grid). Pri ukladaní sa obsah `#editorSave` dočasne nahradí „…“.
- **Pokračovanie slohy bez čísla** (od a0.2.24): `verse.continued = true`,
  `label: ''` (na TV preto žiadne číslo ani „Refrén“), druh preberá od
  predchádzajúcej; v XML `<sloha pokracovanie="ano">`. Nepočíta sa do číslovania
  ani do `pluralVerses`. Organista vidí `verseTag()` = „7b“, „7c“ (`songs.js`),
  `verseHead()` vráti začiatok slohy. V editore `.versecard__join`; presun,
  kópia a zmazanie držia skupinu pokope (`groupEnd`), v „Upraviť text naraz“
  je značka `+`. Prvá sloha pokračovaním byť nemôže.
- **Hlavička editora stojí** (od a0.2.24): `body.is-editor` a jeho `main` majú
  `overflow: clip` (predtým sa na nízkej ploche posúval `<main>`), a keď
  klávesnica zmenší len `visualViewport`, `fitEditor()` v `bindEvents()` zmenší
  `body` na viditeľnú výšku a posunie ho o `offsetTop`. Overené len v prehliadači
  s napodobnenou klávesnicou, nie na tablete.
- **Otvorený dialóg sa pri otvorenej klávesnici posunie nad ňu**
  (`visualViewport.resize`/`scroll` v `bindEvents()`).

## 6. Na čo si dať pozor (naučené po tvrdom)

- `[hidden]` musí mať `display: none !important;`, inak ho prebije
  `display: flex` a neviditeľný panel blokuje klikanie.
- `.view` potrebuje `min-width: 0` (a `main` `overflow-x: hidden`), inak sa
  aplikácia na tablete posúva do strán.
- Pri hromadnej úprave súboru vždy over každý zásah (`grep`/`assert`) –
  `str.replace` ticho neurobí nič, keď sa kotva nenájde.
- V premietanom texte sa veľkosť písma dopočítava binárnym hľadaním podľa
  kontajnera; `text-wrap: balance` na celý blok alebo v režime `pre` rozbíja
  riadky slôh (pozri `setWrap()` – používa sa len pri zalamovaní).
- **Tlačidlá s nezalomeným textom vo flex riadku potrebujú `min-width: 0`**
  (a `flex: 1 1 0`) – inak je ich minimálna šírka celý text a dlhý názov
  piesne roztiahne tlačidlo cez obrazovku (`.btn--nav`).
- V GitHub Actions nikdy nevkladaj text z `CHANGELOG.md` priamo do príkazu –
  spätné apostrofy by sa vykonali. Používa sa `printf` s premennými prostredia
  a `--notes-file`.
- `android-actions/setup-android` potrebuje `packages: ''` (predvolený zoznam
  obsahuje zrušený balík `tools`).
- **Okno na druhej obrazovke (`Presentation`) sa prekreslí len vtedy, keď ho
  o to niekto požiada.** Jedno `invalidate()` po zmene stavu nestačí – animácia
  potom zamrzne v prvom snímku. Preto sa prekresľuje v slučke po dobu
  prelínania a JS má poistku (`is-settled`), ktorá prechod ukončí natvrdo.
- **V okne druhej obrazovky nie je `window.OrganistaNative`** (most sa pridáva
  len hlavnému WebView). Režim televízora sa preto pozná podľa `?rezim=tv`
  v adrese.
- **Nepoužívaj `confirm()`/`alert()`/`prompt()`** – vo WebView majú v
  systémovom okne hlavičku s adresou stránky (`https://assets.androidplatform.net`).
  Od a0.1.32 je na to `js/ask.js`: `await askConfirm(text, { title, ok, danger })`
  a `await askText(text, predvolené, { title, ok })` – vlastný `<dialog class="ask">`
  (názov sa inak odhadne z textu, `danger` = červené `btn--danger-fill`).
- **WebView na veľkej obrazovke sám zväčšuje písmo** („text autosizing“).
  Bez `settings.layoutAlgorithm = NORMAL` (a `textZoom = 100`) text vytečie
  a na televízore je vidieť menej riadkov než v náhľade.
- Natívne testovanie sa dá obísť falošným mostom `window.OrganistaNative`
  cez Playwright `addInitScript` – takto sa dá overiť aj obnova zo zálohy.
  **Falošný most musí mať skutočné názvy metód**, ktoré volá `store.js`
  (`read`, `writeBegin`, `writeChunk`, `writeCommit`) – `call()` pri
  neexistujúcej metóde potichu vráti `null`, úložisko je potom prázdne
  a chyby okolo reštartu sa neprejavia (tak prekĺzla chyba zálohy setu
  v a0.1.8). Stav „súborov“ drž v `localStorage`, aby prežil
  `page.reload()`; preinštalovanie = zmazať len súkromné kľúče. Metódy mosta
  musia byť synchrónne – `page.exposeFunction` vracia Promise, takže sa na
  ne nehodí.
- **V Playwright testoch blokuj service worker**
  (`browser.newContext({ serviceWorkers: 'block' })`). `sw.js` inak vybaví
  `fetch` sám, `page.route` (napr. podvrhnutá stránka žalmu pre
  `api/liturgia`) sa neuplatní a test môže bežať proti staršej kópii
  súborov z cache.
- **Panel rýchleho výberu čísla je ukotvený dole**, preto musia mať nájdené
  piesne stálu výšku a byť **nad** klávesnicou – inak sa tlačidlá pri písaní
  posúvajú.

## 7. Obmedzenia prostredia, v ktorom Claude pracuje

- **Android SDK nie je k dispozícii** (proxy blokuje `dl.google.com`), takže
  APK sa lokálne nezostaví – overuje sa až v GitHub Actions. Lokálne sú Gradle
  8.14.3 a JDK 21.
- Proxy blokuje aj `lc.kbs.sk` a `jakugi.github.io` – žalm sa testuje proti
  uloženým stránkam v `tests/fixtures/`.
- Playwright má prehliadač v `/opt/pw-browsers/`; `setInputFiles` nemá rado
  názvy súborov s diakritikou.
- Na GitHub sa chodí cez nástroje `mcp__github__*`, príkaz `gh` v tomto
  prostredí nie je. Čo `mcp__github__*` nevie (napríklad upraviť vydanie alebo
  značku), sa rieši krokom vo workflow.

## 8. Otvorené veci pre používateľa

1. Prepnúť predvolenú vetvu repozitára na `main`.
2. ~~Nastaviť tajomstvá s podpisovacím kľúčom~~ – hotové (a0.1.22).
3. Ak sa aplikácia inštaluje nanovo (odinštalovať + inštalovať), knižnica sa
   po spustení obnoví z automatickej zálohy v `Stiahnuté/Organista/autosave/`.
   Čítanie tejto zálohy po preinštalovaní závisí od toho, či Android nechá
   aplikácii prístup k jej starým súborom – ak nie, piesne treba načítať ručne
   cez *Načítať priečinok*.
