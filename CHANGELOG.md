# Zoznam zmien

Popisy jednotlivých verzií aplikácie. Text pod nadpisom verzie sa automaticky
použije ako popis vydania na GitHube.

Aplikácia je zatiaľ v **alfa verzii**, preto majú všetky vydania číslo
`a0.x.y` – písmeno `a` znamená *alfa* (skúšobná verzia, nie všetko funguje
spoľahlivo). Pôvodné čísla `1.0.0` – `1.1.1` sa premenovali takto:
`1.0.0 → a0.0.0`, `1.0.1 → a0.0.1`, `1.1.0 → a0.1.0`, `1.1.1 → a0.1.1`.
Číslo `1.0.0` dostane až prvá verzia, ktorá bude na bežné používanie v kostole
overená.

## a0.2.24

- **Dlhá sloha na viac obrazoviek:** v editore má každá sloha (okrem prvej)
  prepínač *Bez čísla – patrí k predchádzajúcej*. Na televízore je taká časť bez
  čísla a ďalšia sloha pokračuje v číslovaní (7., bez čísla, bez čísla, 8.).
  Rovnako sa dá rozdeliť aj dlhý refrén.
- V premietaní sú tieto časti označené `7b`, `7c`, aby sa dali rozoznať – toto
  označenie vidí len organista, na televízor nejde.
- Šípky ▲▼ v editore presúvajú slohu aj s jej pokračovaniami.
- V okne *Upraviť text naraz* sa pokračovanie označuje znakom `+` na začiatku.

## a0.2.23

- **Prepínač „Najväčší text“ je presunutý z hlavičky do Nastavení**
  (Vzhľad premietania → Písmo, zaškrtávatko *Najväčší text*). V hlavičke
  premietania už nie je ikonka s dvoma „A“.

### Známe chyby (opravené vo verzii a0.2.24)

- V editore piesní sa pri otvorenej klávesnici hlavička (Späť, Zmazať, Uložiť)
  aj riadok s názvom mohli odsunúť mimo obrazovky.

## a0.2.22

- **Číslo na začiatku názvu súboru sa berie ako číslo piesne len v zbierke
  s číslovaním** (JKS, LS alebo zbierka, ktorej je v Nastaveniach nastavený
  číselník). V ostatných zbierkach ostane číslo súčasťou názvu piesne.
- Číselník zbierky nastavený v Nastaveniach sa pri znovunačítaní priečinka
  už neprepisuje odhadom z piesní.
- Prvé spustenie po aktualizácii načíta priečinok s piesňami celý znova.

## a0.2.21

- **Pri čiernej obrazovke je vybraná sloha vždy v zobrazenej piesni:**
  po prepnutí piesne (stĺpec SET, šípky, číslo piesne) sa vyberie jej
  1. sloha a „Zobraziť text“ ukáže práve ju. Počas premietania sa
  prepnutím piesne nič nemení – TV ostane na premietanej slohe.
- Oranžový prerušovaný rámik v stĺpci SET (z a0.2.19) je preč – už nie je
  potrebný.

### Známe chyby (opravené vo verzii a0.2.22)

- Pri načítaní priečinka sa číslo na začiatku názvu súboru prenieslo do čísla
  piesne aj v zbierkach bez číslovania.

## a0.2.20

- **Prepínanie slôh má znova plynulé posúvanie náhľadov** (v a0.2.19 sa
  zoznam posunul skokom).

## a0.2.19

- **Ťuknutie na číslo vybranej slohy posunie náhľady späť na ňu** – aj keď
  je to tá istá sloha, ktorá už je vybraná (napr. po odscrollovaní).
- **Návrat na pieseň s vybranou slohou** (premietanou alebo pripravenou pri
  čiernej obrazovke, ťuknutím v stĺpci SET) vyberie túto slohu a náhľady sa
  na ňu posunú (predtým sa vybrala 1. sloha a zoznam ostal navrchu).
- **Stĺpec SET pri čiernej obrazovke** označí pieseň so slohou pripravenou na
  „Zobraziť text“ oranžovým prerušovaným rámikom (premietaná má plný zelený).

### Známe chyby (opravené vo verzii a0.2.20)

- Pri prepínaní slôh sa náhľady posúvali skokom namiesto plynulej animácie.

## a0.2.18

- **„⬇ Aktualizovať“ najprv znova overí verziu:** keď od poslednej kontroly
  vyšla ešte novšia verzia, stiahne a nainštaluje tú (nie tú staršiu, ktorú
  appka našla pri spustení). Keď sa GitHub nedá overiť, stiahne už známu.
- **Tlačidlá „+ Do setu“ a „▶ Premietať“ v paneli Číslo piesne** majú výšku
  presne dvoch riadkov číselníka.
- **Ťuknutie mimo panela Číslo piesne ho zavrie.** Samo ťuknutie potom nič
  iné neurobí (napr. v Premietaní neprepne slohu na TV).

### Známe chyby (opravené vo verzii a0.2.19)

- Po odscrollovaní náhľadov slôh ťuknutie na číslo už vybranej slohy
  náhľady na ňu neposunulo (posúvalo sa len pri zmene výberu).

## a0.2.17

- **Nový panel Číslo piesne:** je v strede na 3/5 šírky, siaha od hlavičky
  po spodok obrazovky (väčšia klávesnica) a vpravo od číselníka má pod sebou
  tlačidlá **+ Do setu** (pridá pieseň na koniec setu, panel ostane
  otvorený) a **▶ Premietať** (ako v detaile piesne: pridá do setu, prepne
  na Premietanie a ukáže 1. slohu). Obe pracujú s vybranou piesňou (žltý
  rámik) – predvolene prvou (presná zhoda), ťuknutím sa dá vybrať iná a
  zmena čísla vyberie znova prvú. Názvy v zozname sú väčšie.

## a0.2.16

- **Dlhšie ťuknutie na pieseň v stĺpci SET (v Premietaní) ju vyberie.**
  Doteraz sa po podržaní prsta dlhšie ako ~0,2 s zaplo presúvanie a po
  pustení sa ťuknutie zahodilo – pieseň sa vybrala až na ďalší pokus.
  Presúvanie (podržať a potiahnuť) funguje ďalej rovnako.
- **Ďalšia / predchádzajúca pieseň v Premietaní a „▶ Premietať“ v detaile
  piesne prejdú na jej 1. slohu:** keď sa premieta text, na TV sa hneď
  ukáže 1. sloha novej piesne; keď je obrazovka čierna, ostane čierna a
  „Zobraziť text“ ukáže práve 1. slohu.

## a0.2.15

- **Ťuknutie do hľadania v Knižnici vyberie klávesnicu podľa zbierky:**
  vo *Všetkých piesňach* a v zbierke s číslovaním (JKS, LS) sa otvorí
  číselná klávesnica appky, v zbierke bez čísel bežná systémová. Tlačidlo
  ABC prepne na bežnú klávesnicu a tá ostane, kým z poľa neodídeš.
- **Väčšie číslo a názov piesne v Premietaní** (vpravo nad tlačidlami
  slôh): 28/26 px, na tablete 24 px (predtým 20, resp. 17 px).

### Známe chyby (opravené vo verzii a0.2.16)

- Ťuknutie na pieseň v stĺpci SET, pri ktorom prst ostal na displeji
  dlhšie ako ~0,2 s, nič neurobilo (zaplo sa presúvanie a klik sa zahodil).

## a0.2.14

- **Číselná klávesnica v Knižnici len píše do hľadania:** tlačidlo „123“
  vedľa poľa hľadania otvorí dole (v strede, na 2/3 šírky) číselnú klávesnicu, ktorá
  píše čísla priamo do poľa hľadania; nájdené piesne ukazuje zoznam
  Knižnice (klávesnica už nemá vlastný zoznam).
- **Prepínanie na bežnú klávesnicu:** vedľa „123“ je tlačidlo s ikonkou
  klávesnice a v číselnej klávesnici tlačidlo „ABC“ – obe zavrú číselnú
  klávesnicu a otvoria systémovú, ktorá pokračuje v písaní do toho istého
  poľa. Tlačidlo „Číslo piesne“ v hlavičke funguje ako doteraz.
- Číselnú klávesnicu v Knižnici zavrie aj ťuknutie kamkoľvek mimo nej a mimo
  poľa hľadania.

## a0.2.13

- **Oprava:** keď je otvorená číselná klávesnica (napr. „123“ v Knižnici) a
  ťukneš do poľa na hľadanie, číselná klávesnica sa zavrie a ostane len
  systémová.
- **▶ Premietať v detaile piesne:** keď sa práve nič nepremieta (čierna
  obrazovka), pripraví sa na TV prvá sloha tejto piesne – „Zobraziť text“
  potom ukáže ju, nie slohu piesne premietanej predtým. Keď sa premieta, na
  TV ostáva doterajšia sloha.

## a0.2.12

- **Oprava:** riadok premietanej piesne v Sete má zelený okraj presne na
  mieste rámika a je rovnako vysoký ako ostatné.
- Premietaná pieseň má v Sete aj jemný zelený nádych pozadia (ako vybraná
  pieseň žltý).

### Známe chyby (opravené vo verzii a0.2.13)

- Po otvorení číselnej klávesnice v Knižnici a ťuknutí do poľa na hľadanie
  zostala číselná klávesnica otvorená pod systémovou.

## a0.2.11

- **Stovky aj vo Všetkých piesňach:** pás s tlačidlami 1, 100, 200 … v
  Knižnici je aj pri zbierke *Všetky piesne*, nielen pri jednej zbierke.
- **Krátka animácia pri skoku na stovku:** zoznam sa k stovke rýchlo
  posunie (vždy asi pätinu sekundy, aj cez stovky piesní), takže je vidieť,
  kam sa skočilo. Ťuknutie do zoznamu posun zastaví.
- **Set ukazuje, čo je na TV:** pieseň, ktorej text sa práve premieta, má
  v záložke Set zelený rámik a vedľa počtu slôh zelenú
  značku so slohou, ktorá je na TV (napr. „1. sloha“, „Refrén“); pri čiernej
  obrazovke sa neukazuje. Pieseň vybraná v Premietaní je v Sete žltá, rovnako
  ako v stĺpci SET v premietaní (predtým zelená).
- Zamknutá pieseň v sete už nemá žltý rámik, ostal len žltý zámok.
- **Oprava:** zvýraznená (žltá) pieseň v záložke Set teraz vždy zodpovedá
  piesni vybranej v Premietaní.

### Známe chyby (opravené vo verzii a0.2.12)

- Zelený rámik premietanej piesne v Sete bol vnútri sivého okraja a značka so
  slohou zväčšila riadok textu, takže riadok vyzeral nižší než ostatné.

## a0.2.10

- **Rýchly skok na stovky v Knižnici:** keď je vybraná zbierka s číslovaním
  (napr. JKS) a nič sa nehľadá, vpravo od zoznamu sú tlačidlá 1, 100, 200 …
  Ťuknutím sa zoznam posunie na prvú pieseň s takým číslom; žltá je stovka,
  na ktorej zoznam práve stojí. V takejto zbierke sa ukážu všetky piesne
  (predtým najviac 400).

### Známe chyby (opravené vo verzii a0.2.11)

- Zelené zvýraznenie v záložke Set sa obnovovalo len pri zmene setu, takže
  po prepnutí piesne v Premietaní ukazovalo inú pieseň, než bola vybraná.

## a0.2.9

- **Zamknutie piesne v sete:** v záložke Set má každá pieseň tlačidlo so
  zámkom. Zamknutá pieseň (žltý zámok) ostane v sete, kým ju neodomkneš:
  - nemá tlačidlo ✕ a nedá sa odobrať švihnutím,
  - „Vyprázdniť“ ju v sete nechá,
  - v premietaní sa pri podržaní neukáže „Odobrať zo setu“, dá sa len preradiť
    (v stĺpci SET má malý zámok),
  - pri otvorení uloženého setu sa pridá na jeho koniec.
  - v detaile piesne (Knižnica aj Set) je tlačidlo Zamknúť / Odomknúť,
    pri zamknutej piesni je „Odobrať zo setu“ vypnuté a vedľa názvu je
    „Zamknutá v sete“; v zozname Knižnice má namiesto „✓ V sete“ zámok.
  Zámok si appka pamätá aj po reštarte.

## a0.2.8

- Políčko „Odobrať zo setu“ v stĺpci SET v premietaní je vždy presne vedľa
  podržanej piesne (aj pri piesňach nižšie v sete).
- Presúvanie v stĺpci SET sa zapne kratším podržaním prsta (asi 0,2 s namiesto 0,35 s).
- **Predošlá / Ďalšia sloha v premietaní neprechádzajú do inej piesne.**
  Na prvej slohe je „Predošlá sloha“ vypnutá, na poslednej „Ďalšia sloha“.
  Pieseň sa mení v stĺpci SET.

## a0.2.7

- Žltý rámik presúvanej piesne v Sete je celý viditeľný (je vnútri riadku).
- Animácia presunu piesne šípkami v Sete je o niečo rýchlejšia.

### Známe chyby (opravené vo verzii a0.2.8)

- Políčko „Odobrať zo setu“ v stĺpci SET v premietaní sa pri nižších
  piesňach ukazovalo nižšie ako pieseň – čím nižšie bola pieseň, tým viac.

## a0.2.6

- **Šípky ▲▼ v Sete:** prvá pieseň má šípku hore a posledná šípku dole
  vypnutú. Pri presune sa pieseň plynulo posunie na nové miesto a krátko sa
  rozsvieti, takže je vidno, že sa presun vykonal.

### Známe chyby (opravené vo verzii a0.2.7)

- Žltý rámik presúvanej piesne v Sete bol vpravo odrezaný.

## a0.2.5

- **Úprava piesne sa hneď prejaví v premietaní:** keď upravíš pieseň z
  Knižnice alebo Setu a tá je v premietaní, po uložení sa tam (aj na TV)
  ukáže nový text.

## a0.2.4

- **Oznámenie v editore piesní je hore:** „Uložené“ a ďalšie správy sa v
  editore ukážu hneď pod hlavičkou, nie dole pod slohami.
- Políčko na odobratie v stĺpci SET má ikonu zoznamu s mínusom a nápis **„Odobrať zo setu“**, aby bolo
  jasné, že sa pieseň nezmaže z knižnice.

### Známe chyby (opravené vo verzii a0.2.5)

- Po úprave piesne z Knižnice alebo Setu sa nový text neukázal v
  premietaní, keď pieseň bola v sete, ale práve sa nepremietala. Zmena sa
  prejavila až po reštarte appky.

## a0.2.3

- **Odobratie piesne zo setu priamo v premietaní:** keď v stĺpci SET
  chvíľu podržíš pieseň, vedľa nej sa objaví kôš (na šírku vpravo, na výšku
  pod pásom). Keď pieseň potiahneš naň a pustíš, odoberie sa zo setu.
  Ťahaním hore a dole sa ďalej mení poradie ako doteraz. Na televízore
  zostáva doterajšia sloha.

## a0.2.2

- Editor piesní: v hlavičke je ← Späť, nápis *Úprava piesne* alebo *Nová
  pieseň* s aktuálnym názvom piesne, Zmazať, Uložiť, čas a batéria. Tlačidlá
  majú ikonku aj popis, Späť má výraznú žltú šípku v štýle záložiek. Pole na
  úpravu názvu je pod hlavičkou v jednom riadku so zbierkou, číslovaním
  a číslom. Pod náhľadom je *Upraviť text naraz* a autor s melódiou – riadok
  „Slohy“ nad textom zmizol, slohy začínajú hneď pod údajmi.

## a0.2.1

- Zmena zbierky v editore piesne presunie súbor piesne do podpriečinka novej
  zbierky (starý sa zmaže) a set, uložené sety aj premietanie prejdú na
  presunutú pieseň. Ak v novej zbierke už je súbor s rovnakým názvom, appka
  sa spýta, či ho nahradiť.
- Editor piesní (návrh): ovládanie editora je v hlavnej hlavičke (← Späť,
  názov piesne, kôš, uloženie ikonou; čas a batéria ostávajú), zbierka,
  číslovanie, číslo a autor sú pod náhľadom – slohám ostal celý ľavý stĺpec.
  „Náhľad na televízore“ → „Náhľad“, „Spevník“ → „Číslovanie“. Náhľad
  uplatní aj vlastné Údaje zbierky.

## a0.2.0

- Po *↻ Znovu načítať priečinok* (alebo inom znovunačítaní knižnice) sa
  hneď obnovia aj piesne v premietaní a na televízore – netreba reštart.
- Priečinok s piesňami sa prezrie aj pri návrate do appky a ešte raz pár
  sekúnd po *↻ Znovu načítať priečinok* – zmeny súborov skopírovaných
  z počítača, ktoré tablet ohlási s oneskorením, sa tak načítajú bez reštartu.
- **Zbierku piesne určuje len podpriečinok**, v ktorom súbor leží
  (`Stiahnuté/Organista/piesne/<zbierka>/`). Značka `<zbierka>` v súbore sa
  už neberie do úvahy (platí len pri obnove zo zálohy celej knižnice).
  Presunutím súboru do iného podpriečinka sa pieseň presunie aj v appke –
  stará sa odoberie a sety aj premietanie sa prepnú na novú.
- Piesne v knižnici, ktoré v priečinku nemajú súbor (napr. načítané z iného
  priečinka alebo obnovené zo zálohy), sa doň zapíšu do podpriečinka svojej
  zbierky. Ak je súbor s rovnakým názvom v inom podpriečinku, pieseň sa
  presunie tam.
- Prvé spustenie po aktualizácii načíta priečinok s piesňami celý nanovo.
- Úprava alebo zmazanie piesne zo súboru s viacerými piesňami už neprepíše
  ostatné piesne z toho istého súboru.


### Známe chyby (opravené vo verzii a0.2.1)

- Zmena zbierky v editore zapísala pieseň do novej zbierky, ale starý súbor
  ostal – po ďalšom načítaní priečinka bola pieseň v oboch zbierkach
  (v pôvodnej so starým textom).
## a0.1.37

- Prázdny riadok vnútri slohy (v editore dvakrát Enter v poli slohy) sa na
  televízore zobrazí aj v rozložení *Najväčší text*: je to pevný predel,
  slová cez neho neprechádzajú a medzera zostane.

### Známe chyby (opravené vo verzii a0.2.0)

- Po úprave piesní v priečinku a *↻ Znovu načítať priečinok* ukazovalo
  premietanie (náhľady slôh aj TV) stále starý text piesní, ktoré už boli
  v sete – až do reštartu appky. Na tablete bol niekedy starý text aj
  v detaile piesne v Knižnici (pravdepodobne tablet ohlásil zmenu súboru
  z počítača oneskorene).


### Známe chyby (opravené vo verzii a0.2.0)

- Značka `<zbierka>` v súbore mala prednosť pred podpriečinkom. Súbor
  upravený na počítači (napr. „Zalmy“ bez dĺžňa) tak vytvoril novú zbierku
  a stará verzia piesne zostala v pôvodnej.
- Úprava piesne zo súboru s viacerými piesňami prepísala súbor len touto
  jednou piesňou.
## a0.1.36

- Okno *Žalm na dnes* aj jeho kalendár sa zavrú ťuknutím mimo okna, rovnako ako detail piesne.
- *Údaje* (hlavička, číslo slohy) sa dajú nastaviť pre každú zbierku zvlášť.
  Navrchu sú predvolené hodnoty, pod nimi zoznam zbierok; po zaškrtnutí
  *použiť vlastné* sa pod zbierkou rozbalia jej nastavenia. Inak zbierka
  používa predvolené.
  Napríklad číslo slohy pred textom len pre JKS.

### Známe chyby (opravené vo verzii a0.1.37)

- V rozložení *Najväčší text* sa prázdny riadok vnútri slohy stratil – slová
  sa preliali cez neho.

## a0.1.35

- V záložke *Set* sa pieseň dá odobrať potiahnutím do strany (doľava aj
  doprava). Pod riadkom sa ukáže červený pás „🗑 Odobrať“, po potiahnutí cez
  tretinu šírky (alebo rýchlom švihnutí) riadok odletí a zoznam sa zatiahne.
  Kratšie potiahnutie riadok vráti na miesto.
- Poradové čísla piesní v sete sú vľavo pred boxmi a pri presúvaní či
  odoberaní stoja na mieste.

## a0.1.34

- Detail piesne (Knižnica, Set) sa zavrie aj ťuknutím mimo okna, na stmavené pozadie.

## a0.1.33

- Pri nabíjaní už batéria pod 20 % nesvieti na červeno: nabíjanie sa zisťuje
  spoľahlivejšie (podľa pripojenej nabíjačky) a stav batérie sa obnovuje každých
  5 sekúnd a pri návrate do appky, takže po pripojení nabíjačky sa zmena ukáže hneď.

## a0.1.32

- Okná s otázkou (napr. *Naozaj zmazať pieseň?*) sú vlastné, v štýle appky,
  namiesto systémových s adresou „https://assets.androidplatform.net“ v
  hlavičke. Majú rozumný názov (*Zmazanie*, *Prepísanie*, *Vyprázdnenie setu*,
  *Neuložené zmeny*), veľké tlačidlá *Zrušiť* a podľa akcie *Zmazať* (červené),
  *Prepísať*, *Odísť* … Rovnako aj otázka na zbierku pri načítaní súborov.
- Nevybraté záložky v hlavičke (*Knižnica*, *Set*, *Premietanie*) viac vyzerajú
  ako tlačidlá: výraznejší rámik, svetlejšie pozadie s tieňom a žlté ikonky.
  *Knižnica* je trochu ďalej od názvu *Organista*.
- **Batéria** v hlavičke má vlastnú ikonku, ktorá sa plní podľa percent.
  Pri 20 % a menej je celé políčko (ikonka aj percentá) červené a jemne bliká.
  Keď sa tablet nabíja, ikonka má blesk a je zelená.

### Známe chyby (opravené vo verzii a0.1.33)

- Pri nabíjaní pod 20 % batéria ďalej svietila na červeno – nabíjanie sa na
  niektorých tabletoch nerozpoznalo a stav sa obnovoval len raz za minútu.

## a0.1.31

- V detaile piesne (Knižnica aj Set) je vedľa ceruzky červené tlačidlo
  s košom na zmazanie piesne (s potvrdením). Pieseň sa zmaže z knižnice,
  z priečinka s piesňami aj zo setu.
- V editore sa tlačidlo *Vložiť celý text naraz* volá **Upraviť text naraz**
  a okno sa otvorí s textom všetkých slôh piesne („1. …“, „R: …“), takže sa
  dá upraviť naraz a potvrdiť cez *Nahradiť všetky slohy*.

## a0.1.30

- V okne žalmu zostal navrchu len text o liturgickom kalendári, veta o refréne
  je preč. Názov, pod ktorým sa žalm uloží, je zvýraznený.

## a0.1.29

- Okno **Responzóriový žalm**: tlačidlo *Zavrieť* nahradil ✕ v pravom hornom
  rohu, *+ Do setu (neukladať)* je zelené ako ostatné tlačidlá do setu.
  Všetky tri tlačidlá sú v jednom riadku.
- *▶ Premietať teraz* sa volá **▶ Premietať** a robí to isté ako pri piesni:
  žalm (neuložený) pridá na koniec setu a premietanie prepne rovno naň.
- Dátum žalmu sa vyberá vo **vlastnom kalendári** v štýle appky (väčšie
  políčka, slovenské dni, nedele červené, dnešok orámovaný, vybraný deň žltý,
  šípky na mesiace, tlačidlo *Dnes*) namiesto systémového. Po výbere dňa sa
  žalm hneď načíta.
  Ťuknutím na názov mesiaca sa ukáže výber mesiacov (šípky potom menia rok).

## a0.1.28

- **Predvolený číselník** je v nastaveniach presunutý z časti *Vzhľad
  premietania* do časti **Zbierky piesní**, nad číselníky jednotlivých zbierok.
- **Vzhľad premietania** je rozdelený do troch skupín: *Písmo* (veľkosť,
  riadkovanie, najmenšie a najväčšie písmo, veľké písmená), *Farby a
  prepínanie* (farebná téma, prelínanie, *Čierna obrazovka pri spustení*,
  *Tablet stále svieti*) a *Údaje* (*Hlavička* – zaškrtávatká číslo piesne /
  názov piesne, *Číslo slohy* – v rohu obrazovky / pred textom). Popisy volieb
  sú kratšie.
- Posuvníky **Veľkosť písma** a **Najmenšie písmo** sú z nastavení odstránené,
  platí pevne 100 % a 12 %.
- V časti **Údržba** v tablete zostala len informácia o automatickej zálohe
  (text o súkromnom priečinku aplikácie je preč).
  Vysvetlenie k veľkostiam písma sa ukáže až po ťuknutí na tlačidlo *i*.

## a0.1.27

- V nastaveniach v časti **Druhá obrazovka** sú namiesto dlhých vysvetliviek
  len krátke nadpisy (písmom ako *Farebná téma*, *Veľkosť písma*): *Pripojenie televízora* a *Premietanie, aj keď
  je appka na pozadí*. Stav pri tlačidlách je tiež kratší.
- Sekcia **O aplikácii** je v nastaveniach navrchu, všetko v jednom riadku:
  *Organista*, verzia, stav (*Verzia je aktuálna* / zelené *Dostupná nová
  verzia …*) a jedno tlačidlo. Bez novej verzie je to **↻ Skontrolovať**,
  keď je nová verzia, zmení sa na žlté **⬇ Aktualizovať**, ktoré ju rovno
  stiahne a nainštaluje. Appka novú verziu hľadá aj pri každom spustení.
  Samostatná sekcia *Aktualizácia aplikácie* je preč.
- Časť **Priečinok s piesňami** v nastaveniach je bez dlhých vysvetliviek:
  *Zmeniť priečinok* a vedľa neho cesta k aktuálnemu priečinku, pod tým
  *Povoliť prístup k súborom* so stavom *Povolené* / *Nepovolené* – rovnako
  ako pri premietaní na pozadí.

## a0.1.26

- **Rýchlejšie uloženie piesne v editore.** Po ťuknutí na *Uložiť pieseň*
  sa hneď ukáže „Ukladám…“, pieseň sa zapíše do priečinka s piesňami
  a výsledok vidno okamžite. Celá knižnica sa do pamäte tabletu zapíše až
  chvíľu potom a na pozadí, takže rozhranie nečaká.

## a0.1.25

- V detaile piesne je hlavné (žlté) tlačidlo **▶ Premietať**; **+ Do setu**
  má zelený rámik a písmo.
- Tlačidlo **− Odobrať zo setu** v detaile piesne je červené (ako ✕ v Sete),
  nie zelené.
- Detail piesne sa zatvára krížikom **✕** vpravo hore (tlačidlo *Zavrieť*
  dole je preč), vedľa neho je ceruzka **✎** na úpravu piesne.
- Ikonka *Upraviť* (ceruzka) je všade rovnaká ako v premietaní – v detaile
  piesne, v zozname Knižnice aj na tlačidle *Nová pieseň*.
- V Knižnici je tlačidlo **📖 Žalm na dnes** zvýraznené žltým rámikom
  a písmom a tlačidlá na načítanie piesní sú oddelené od dvoch hlavných
  tlačidiel nad nimi.
- Zbierky v Knižnici (*Všetky piesne*, *JKS*, …) majú rovnako veľké písmo
  ako ostatné tlačidlá v stĺpci.
- **123 Číslo piesne** v hlavičke je zvýraznené žltým rámikom a písmom
  a je v strede voľného miesta medzi *Premietaním* a tlačidlami vpravo.
- Keď pieseň v sete už je, vedľa jej názvu v detaile svieti zelené
  **✓ V sete**.

**Známe chyby (opravené vo verzii a0.1.26)**

- Uloženie piesne v editore trvalo pri väčšej knižnici 1–2 sekundy a počas
  toho sa nič nedialo.

## a0.1.24

- V Knižnici v detaile piesne je späť tlačidlo **▶ Premietať**, s novým
  správaním: pieseň pridá na koniec rozpracovaného setu (ak v ňom ešte nie
  je), prepne na Premietanie a vyberie v ňom túto pieseň. Na televízore
  zostáva doterajšia sloha, kým neťukneš na slohu novej piesne.
- Hlavné (žlté) tlačidlo detailu zostáva **+ Do setu**.
- Keď pieseň v sete už je, tlačidlo sa volá **− Odobrať zo setu**
  (predtým *✓ V sete – odobrať*).
- V **Sete** ťuknutie na pieseň otvorí ten istý detail piesne ako
  v Knižnici (predtým hneď prepol na Premietanie). *▶ Premietať* tu pieseň
  nikam nepridáva, len prepne na Premietanie s touto piesňou; v detaile sa
  dá pieseň aj upraviť alebo odobrať zo setu.

## a0.1.23

- V Knižnici v detaile piesne už nie je tlačidlo *▶ Premietať*. Hlavné
  (žlté) tlačidlo je **+ Do setu**; keď pieseň v sete už je, je zelené
  *✓ V sete – odobrať*.

## a0.1.22

**Prvá verzia podpísaná vlastným kľúčom.** Túto verziu treba ešte raz
nainštalovať s odinštalovaním starej (mení sa podpis). Všetky ďalšie verzie
už pôjdu ako bežná aktualizácia – knižnica, súpis piesní, nastavenia aj
povolenia zostanú.

**Číselná klávesnica z premietania aj v Knižnici a v Sete**

- Tlačidlo **123 Číslo piesne** v hlavičke funguje aj v Knižnici a v Sete.
  Otvorí tú istú veľkú číselnú klávesnicu ako v premietaní; ťuknutím na
  nájdenú pieseň sa pridá do setu. Klávesnica zostane otvorená a hneď sa
  dá zadať ďalšie číslo; piesne, ktoré už v sete sú, majú „✓ v sete“.
- Tlačidlo **123** pri vyhľadávaní v Knižnici otvára tiež túto klávesnicu.
  Samotné pole na hľadanie má teraz plnú klávesnicu (na hľadanie názvu).
- Správa „Pridané: …“ sa pri otvorenej klávesnici ukáže hore, aby
  nezakryla tlačidlá.

## a0.1.21

- **Najväčší text** je predvolené rozloženie. Po aktualizácii sa zapne
  aj tam, kde bolo doteraz pôvodné rozloženie len preto, že bolo
  predvolené. Ikonkou s písmenami A v hlavičke sa dá kedykoľvek prepnúť
  späť a táto voľba už zostane.
- Pod veľkosťou písma v % je aj veľkosť v **pixeloch** – prepočítaná na
  televízor s rozlíšením 1920 × 1080. Percentá sú z plochy s textom, takže
  pri zapnutom názve a čísle slohy môžu vyjsť vyššie, hoci písmo je menšie;
  pixely ukážu skutočnú veľkosť.

## a0.1.20

- V premietaní je pod číslom slohy (vedľa malej obrazovky) malým písmom
  **veľkosť písma** použitého v slohe – v % výšky plochy s textom, teda
  v tej istej jednotke ako *Najmenšie / Najväčšie písmo* v nastaveniach.
- Texty v hlavičke sú ešte väčšie (22 px). Na užšom tablete (do 1100 px
  šírky) 20 px, na výšku 19 px, aby sa hlavička zmestila.

## a0.1.19

**Oprava: aplikácia padala, keď sa pripojil televízor**

- Ak mala aplikácia povolené *Zobrazovať cez iné aplikácie* (premietanie
  na pozadí), spadla hneď, ako sa pripojil televízor alebo zaplo
  zdieľanie obrazovky. Okno na televízore sa teraz v tomto prípade otvára
  iným spôsobom, ktorý Android 11 a novší prijme.
- Poistka: keď sa okno na televízore z akéhokoľvek dôvodu nedá otvoriť,
  aplikácia už nespadne. Premietanie na pozadí sa vtedy vypne a okno
  otvorí obrazovka aplikácie (ako bez povolenia).

## a0.1.18

**Známe chyby (opravené vo verzii a0.1.19)**

- S povolením *Zobrazovať cez iné aplikácie* aplikácia spadla, keď sa
  pripojil televízor alebo zapol zdieľanie obrazovky (chyba od a0.1.13).

- Prepínač **Najväčší text** sa presunul z premietania do hlavičky vedľa
  *Čísla piesne*. Je to len ikonka – malé A vzadu, veľké A vpredu; keď je
  Najväčší text zapnutý, svieti oranžovo.
- Aby sa hlavička zmestila: na tablete na šírku sa skryje nápis
  „Organista“ (ostane ikonka), na výšku ikonky záložiek Knižnica / Set /
  Premietanie.
- Texty v hlavičke sú väčšie (Knižnica, Set, Premietanie, Číslo piesne:
  19 px namiesto 17 px); pod 900 px šírky sú tlačidlá užšie, aby sa to
  zmestilo.

## a0.1.17

**Štart a stĺpec SET**

- Keď je set pri spustení aplikácie prázdny, aplikácia sa otvorí
  v **Knižnici** (s pripraveným alebo obnoveným setom ostáva Premietanie).
- Zelený okraj premietanej piesne v stĺpci SET je teraz vnútri políčka –
  nepresahuje do strán a neprekrýva susedné piesne.
- Piesne v stĺpci SET nad vybranou piesňou už nie sú stlmené – všetky sa
  zobrazujú rovnako. Odlíši sa len vybraná (oranžová) a premietaná
  (zelený okraj).

**Najväčší text (skúšobné rozloženie)**

- V premietaní pri názve piesne pribudol prepínač **A Pôvodný / Najväčší**.
  Pôvodné rozloženie zostáva bez zmeny.
- *Najväčší* poskladá riadky slohy nanovo tak, aby bolo písmo čo najväčšie
  (so stropom z nastavení – najväčšie písmo). Keď pomôže spojiť riadky
  alebo preniesť slová z dlhého riadku do ďalšieho, urobí to; keď to písmo
  nezväčší, nechá pôvodné riadky. Zlomy radšej robí na konci pôvodného
  riadku alebo za čiarkou.
- Keď je vypnutý názov piesne alebo číslo slohy, ich prázdne miesto využije
  text.
- *Nastavenia → Najväčšie písmo* sa dá stiahnuť až na **10 %** (predtým
  najmenej 20 %). Keď ho stiahneš pod najmenšie písmo, najmenšie sa
  posunie s ním.

**Knižnica**

- Vyhľadávacie pole zostáva stále na svojom mieste hore – posúva sa len
  zoznam piesní pod ním.
- Vyhľadávanie otvára predvolene **číselnú klávesnicu**. Tlačidlo **ABC**
  vedľa poľa ju prepne na plnú (tlačidlo sa zmení na **123** a vráti
  číselnú).
- V ľavom stĺpci zmizol vysvetľujúci text o priečinku s piesňami nad
  tlačidlom *Načítať priečinok*.

## a0.1.16

**Hlavička**

- Tlačidlá Knižnica, Set a Premietanie (a v prehliadači Okno na TV) majú
  ikonky.
- Texty v hlavičke sú o 1 px väčšie (tlačidlá 17 px, čas 23 px).
- Na užšej obrazovke (tablet na výšku) sa pri „Číslo piesne“ ukazuje len
  ikonka 123, aby sa hlavička zmestila.

**Známe chyby (opravené vo verzii a0.1.17)**

- Zelený obrys premietanej piesne v stĺpci SET (od a0.1.12) bol nakreslený
  mimo políčka – stĺpec ho po stranách orezával a prekrýval sa so susednými
  vecami.

## a0.1.15

**Premietaná sloha sa mení len ťuknutím na slohu**

- Na televízore zostáva premietaná sloha, kým neťukneš na inú – na náhľad
  slohy alebo na jej číselné tlačidlo (prípadne **Predošlá / Ďalšia sloha**).
- Prepnutie piesne (stĺpec SET, šípky piesní, *Číslo piesne*, ťuknutie
  v Sete) ani zmena setu – vrátane odobratia práve premietanej piesne –
  premietanie nezmení. Na TV ide ďalej posledná sloha.
- V práve vybranej piesni je zvýraznená len sloha, ktorá je na TV; keď je
  na TV iná pieseň, nie je zvýraznené nič. V stĺpci SET má zelený obrys
  pieseň, ktorá je na TV, oranžová je vybraná.
- **Ďalšia sloha** v piesni, ktorá ešte nie je na TV, premietne jej prvú
  slohu.

## a0.1.14

**Presúvanie piesní v stĺpci SET v premietaní**

- Poradie piesní sa dá meniť priamo v ľavom stĺpci SET: **podrž prst na
  piesni chvíľku (asi tretinu sekundy)** a potom ju potiahni na nové miesto.
  Krátke ťuknutie ďalej preskočí na pieseň a obyčajné potiahnutie posúva
  stĺpec, ako doteraz.
- Na výšku, kde je set vodorovný pás, sa ťahá do strán.
- Hraná pieseň zostane vybraná a nové poradie sa hneď zapíše aj do setu.

## a0.1.13

**Premietanie aj s aplikáciou na pozadí**

- Text zostane na televízore, aj keď dáš aplikáciu do pozadia (napríklad
  otvoríš noty alebo inú aplikáciu). Treba to raz povoliť: *Nastavenia →
  Druhá obrazovka → Povoliť premietanie na pozadí* a v systéme zapnúť
  **Zobrazovať cez iné aplikácie** pre Organistu.
- Kým premietanie beží mimo aplikácie, Android ukazuje notifikáciu
  „Organista premieta“. Tlačidlo **Ukončiť** v nej premietanie zastaví,
  rovnako zatvorenie aplikácie (Späť alebo zo zoznamu posledných aplikácií).
- Bez povolenia sa aplikácia správa ako doteraz – premieta len vtedy, keď je
  na obrazovke.

## a0.1.12

**Nový vzhľad – premietanie je hlavná stránka**

- **Jednotná hlavička vo všetkých režimoch:** Knižnica · Set · Premietanie.
  Zvýraznené je to, kde práve si. Aplikácia sa otvára rovno v Premietaní.
- Vpravo v hlavičke: **123 Číslo piesne** (rýchly výber čísla, aktívne
  v premietaní), **ikonka obrazovky** (zelená = televízor pripojený,
  červená preškrtnutá = nepripojený; ťuknutím sa otvoria nastavenia
  zobrazenia), **⚙ Nastavenia** a úplne vpravo väčší **čas a batéria**.
- **Prepnutie na inú záložku premietanie nezastaví.** Text na televízore
  svieti ďalej, kým neťukneš „Zastaviť“; na „Premietanie“ vtedy bliká
  červená bodka.

**Premietanie**

- Vľavo pribudol **stĺpec SET** – zbierka a číslo každej piesne, hraná
  pieseň je oranžová (zelený obrys, keď ide text na TV). Ťuknutím sa na
  pieseň preskočí.
- Náhľady slôh sú v užšom boxe presne podľa obrazovky 16:9 a vedľa nich je
  už len **veľké číslo slohy**. Ušetrené miesto dostali tlačidlá slôh.
- Namiesto vrchného riadku s „← Späť“ je nad tlačidlami slôh len **názov
  piesne a ceruzka** na úpravu. Tlačidlo „Set“ a okno so setom sú preč –
  set je v hlavičke a v stĺpci vľavo.

**Set**

- **Presúvanie piesní prstom** – chyť pieseň za úchyt ⠿ vľavo a potiahni
  ju. Tlačidlá ▲ ▼ zostali.
- Zmeny setu sa hneď prejavia v premietaní (hraná pieseň zostane vybraná).
  Ťuknutím na pieseň v sete sa premietne.
- Odstránené pole na rýchle pridávanie a tlačidlo „Spustiť premietanie“.
  Piesne sa pridávajú z Knižnice alebo cez „Číslo piesne“.

**Nastavenia**

- Na konci nastavení pribudla časť **O aplikácii** s číslom verzie.

## a0.1.11

**Známe chyby (opravené vo verzii a0.1.12)**

- Na tablete na šírku s menšou plochou (napr. 2000×1200 pri hustote 2× =
  1000×600 bodov) sa premietanie poskladalo pod seba – náhľady slôh boli
  drobné a tlačidlá slôh orezané.

**Rýchlejšie spustenie**

- **Priečinok s piesňami sa pri spustení len prezrie.** Aplikácia si vedie
  súpis súborov (cesta, veľkosť a čas zmeny) a pri štarte načíta iba nové
  a zmenené súbory. Keď sa v priečinku nič nezmenilo, nečíta sa nič a
  knižnica je hneď pripravená.
- **Zmazaný súbor = zmazaná pieseň.** Keď súbor s piesňou zmažeš z priečinka
  (napríklad z počítača), pieseň pri ďalšom spustení zmizne aj z aplikácie.
  Predtým v aplikácii zostala a pri ďalšom štarte sa do priečinka zapísala
  späť. Zbierka, v ktorej po tom nezostane žiadna pieseň, zmizne tiež.
- Tlačidlo **↻ Znovu načítať priečinok** načíta celý priečinok ako doteraz
  a súpis zostaví nanovo – keby aplikácia nejakú zmenu prehliadla.
- Počty piesní v zbierkach sa rátajú z celej knižnice.

## a0.1.10

**Spustenie appky**

- **Set sa načíta hneď**, ešte pred piesňami. Kým sa priečinok s piesňami
  dočíta, piesne, ktoré v appke ešte nie sú, sa v sete ukazujú ako
  „Načítavam pieseň…“ a hneď potom sa doplnia.

**Premietanie**

- **Rýchly výber čísla pridá pieseň do setu natrvalo** – hneď za práve
  premietanú pieseň. Zostane tam aj po odchode z premietania a po reštarte.
- V okne **Set** počas premietania sa dajú piesne aj **odoberať** (✕).
  Práve premietaná pieseň sa odoberie až po potvrdení a premietanie prejde
  na ďalšiu. Odobratie, zmena poradia aj pridanie piesne v tomto okne sa
  prenesú aj do setu v záložke *Set*.
- **Vybraná sloha je v náhľadoch vždy navrchu** a pod ňou vidno nasledujúcu –
  pri ťuknutí na číslo slohy aj pri tlačidlách *Ďalšia / Predošlá sloha*.
  Predtým sa zoznam posunul len toľko, aby bola vybraná sloha vidno (často
  až dole).
- **Na tablete na výšku** sa pri piesni s viac než dvoma slohami náhľady
  roztiahli a vytlačili tlačidlá slôh a piesní mimo obrazovky. Teraz majú
  náhľady pevnú výšku (dva naraz) a scrollujú sa vo vnútri.
- **Tlačidlá Predošlá / Ďalšia pieseň** sú vždy rovnako široké. Dlhý názov
  piesne (napríklad žalmu s celým názvom sviatku) sa na tlačidle skráti
  s „…“ – predtým tlačidlo roztiahol a to druhé vytlačil mimo obrazovky,
  takže sa nedalo prejsť na inú pieseň.

**Text na obrazovke**

- **Keď sa dlhý riadok musí zalomiť, rozdelí sa na rovnako dlhé časti** –
  na samostatnom riadku už nezostáva jedno-dve slová (napr. „… všetci jeho /
  anjeli“ je teraz „Chváľte Pána z nebies, / chváľte ho na výsostiach, /
  všetci jeho anjeli“). Pravidlo, kedy sa zalamuje, zostáva rovnaké:
  riadkovanie piesne sa drží, kým by kvôli nemu nebolo písmo primalé; pri
  dlhých riadkoch sa radšej zalomí, než aby sa text zmenšil.

**Notifikácie**

- **Zelené notifikácie sa už nezasekávajú.** O tom, kedy sa ukážu a kedy
  zmiznú, rozhoduje časovač, nie dobehnutie animácie, takže po 3 sekundách
  naisto zmiznú. V premietaní navyše „skrytá“ notifikácia zostávala ako
  prúžok pri hornom okraji obrazovky. Notifikácia tiež už nikdy neblokuje
  ťuknutie na tlačidlo pod ňou.

**Žalmy**

- Nové tlačidlo **+ Do setu (neukladať)**: žalm pribudne do setu bez toho, aby
  sa uložil medzi žalmy alebo do knižnice. V sete zostane – aj po reštarte,
  preinštalovaní a v uloženom sete (text žalmu sa ukladá spolu so setom) –,
  kým ho zo setu neodoberieš. V sete je označený ako *neuložený*.

## a0.1.9

**Premietanie**

- **Náhľady slôh sú naozaj 16:9** – obrazovka v náhľade má vždy presne pomer
  televízora, na šírku ani na výšku sa už nenaťahuje (keď je pre ňu v riadku
  priveľa miesta, zostane po stranách voľný okraj).
- V okne **Set** počas premietania sa dá **meniť poradie piesní** šípkami
  ▲ ▼. Práve premietaná pieseň sa pritom nezmení a premietanie beží ďalej.

**Zálohovanie setov**

- **Rozpracovaný set po reštarte appky zostane.** Vo verzii a0.1.8 sa jeho
  záloha pri štarte omylom zmazala skôr, než sa stihla obnoviť.
- **Sety prežijú preinštalovanie appky:**
  - keď appka po preinštalovaní ešte nemá prístup k súborom, sety
    z priečinka `sety` sa načítajú hneď, ako ho povolíš (predtým sa
    načítali len pri spustení, takže sa už nikdy neobjavili),
  - sety uložené staršou verziou (ešte pred a0.1.7), ktoré boli len vnútri
    appky, sa pri štarte samy dopíšu do priečinka `sety` – predtým sa pri
    odinštalovaní stratili spolu s appkou,
  - ak je ten istý set v appke aj v priečinku, použije sa novšia verzia.

**Známe chyby (opravené vo verzii a0.1.10)**

- **Zelené notifikácie sa vedeli zaseknúť** na obrazovke a v premietaní
  zostával po skrytej notifikácii prúžok pri hornom okraji.
- **Na tablete na výšku** náhľady slôh pri piesni s viac než dvoma slohami
  vytlačili tlačidlá slôh a piesní mimo obrazovky.
- Pieseň pridaná **rýchlym výberom čísla** bola len v bežiacom premietaní – po
  jeho skončení v sete nebola.
- Pri štarte sa set ukázal až po dočítaní všetkých piesní z priečinka.
- Pri dlhom názve piesne vedelo tlačidlo Predošlá / Ďalšia pieseň vytlačiť
  to druhé mimo obrazovky.
- Zalomený dlhý riadok vedel nechať jedno-dve slová na samostatnom riadku.

## a0.1.8

**Vrchný panel**

- **Vždy vidno čas a batériu** – vo vrchnom paneli aj v premietaní, bez
  toho, aby sa panel zväčšil. Pod 20 % sa batéria sfarbí oranžovo, pod
  10 % červeno.

**Automatická záloha**

- Opakovaná záloha knižnice **každých 20 minút je vypnutá** – knižnica sa aj
  tak zapisuje rovno do priečinka s piesňami pri každej zmene, takže
  priebežná záloha navyše bola zbytočná. Záloha pri spustení appky a pred
  inštaláciou aktualizácie zostáva.

**Vyhľadávanie v knižnici**

- Pole na vyhľadávanie sa **vyprázdni** pri prepnutí na inú zbierku a pri
  pridaní nájdenej piesne do setu – predtým zostalo filtrovať knižnicu podľa
  starého textu aj potom, čo už nebol potrebný.

**Premietanie**

- Tlačidlo na čiernu obrazovku je teraz **zelené so šípkou**, keď je čierna
  obrazovka aktívna (ťuknutím sa vrátiš k textu), a **červené s nápisom
  „Zastaviť“**, keď sa premieta text (ťuknutím zhasneš obrazovku).
- Rámik, ktorý na „televízorkoch“ so slohami označuje práve premietanú
  slohu, je teraz **zelený** namiesto červeného.
- „Televízorky“ so slohami majú pomer strán **16:9**, rovnaký ako skutočná
  obrazovka.
- **Menšie okraje na premietanej ploche** – text teraz zaplní viac miesta
  (menší okraj okolo textu aj nižšie pásy s názvom/číslom slohy hore a dole).
- Tlačidlo **Set** počas premietania už neotvorí klávesnicu hneď pri
  otvorení – len po ťuknutí do vyhľadávania. Keď sa klávesnica otvorí, celý
  dialóg sa posunie k vrchu obrazovky, aby bolo vidno aj to, čo sa vyhľadáva.

**Sety**

- **Rozpracovaný set sa priebežne zálohuje** medzi uložené sety (aj do
  priečinka vedľa piesní) pod každou zmenou – bez toho, aby si musel
  ťuknúť na Uložiť. Ak appka spadne alebo sa reštartuje, rozpracovaný set sa
  pri ďalšom spustení obnoví z tejto zálohy.

**Známe chyby (opravené vo verzii a0.1.9)**

- **Rozpracovaný set sa po reštarte appky neobnovil** – jeho záloha sa pri
  štarte zmazala skôr, než sa z nej dalo obnoviť.
- **Sety sa po preinštalovaní appky stratili**, ak appka pri prvom spustení
  ešte nemala prístup k súborom, a sety zo starších verzií neboli
  v priečinku `sety` vôbec.
- **Náhľady slôh boli na šírku roztiahnuté** (na tablete na šírku približne
  2,3 : 1 namiesto 16 : 9).

## a0.1.7

**Úprava piesne počas premietania**

- Keď je zapnuté premietanie a priamo z neho otvoríš úpravu premietanej
  piesne, **premietanie na televízore beží ďalej** – neprepne sa na čiernu
  obrazovku. Vrchný panel sa počas úpravy **sfarbí načerveno** a ukazuje
  odznak „🔴 Premieta sa: <názov piesne>“, aby bolo jasné, že sa stále
  niečo premieta na pozadí. Po uložení sa premietanie vráti k upravenej
  piesni; keď z úpravy odídeš inam bez uloženia, premietanie sa až vtedy
  zastaví (čierna obrazovka).

**Rýchlejšie ukladanie piesne**

- Uloženie upravenej piesne už neprečíta a neprepíše celú knižnicu cez most
  do Androidu – zmena sa uloží rovno do rozpracovaného zoznamu a zapíše sa
  len raz. Na zariadeniach bez povolenia *Prístup ku všetkým súborom* je
  navyše priečinok s piesňami (zbierky aj súbory) v pamäti vďaka čomu sa
  opakované ukladanie do rovnakého priečinka už neprehľadáva odznova.

**Sety v priečinku s piesňami**

- **Sety vytvorené v appke sa teraz ukladajú aj ako súbory** – do priečinka
  `sety` vedľa priečinka `piesne` (na tom istom mieste ako `Stiahnuté/Organista`).
  Pri každom spustení appky sa odtiaľ načítajú, rovnako ako piesne z priečinka
  `piesne`. Funguje to na zariadeniach s povoleným prístupom ku všetkým
  súborom; bez neho zostávajú sety uložené len v appke ako doteraz.

**Načítavací pásik**

- Pásik pri načítavaní piesní a setov teraz ukazuje **každé jedno číslo**
  (nielen po 25) a k tomu aj **percentá** – je vidieť, že sa naozaj niečo
  deje, aj keď je knižnica veľká.

**Rýchly výber čísla pri premietaní**

- Keď počas premietania zadávaš číslo piesne, výsledky teraz ukazujú
  **všetky piesne, ktorých číslo tým zadaním začína** – napríklad zadanie
  „25“ ukáže aj 250, 251 atď., nielen presné 25 (presná zhoda je v zozname
  vždy prvá).

**Známe chyby (opravené vo verzii a0.1.8)**

- Vyhľadávacie pole v knižnici zostalo filtrovať aj po prepnutí zbierky
  alebo po pridaní nájdenej piesne do setu – trebalo ho vždy ručne vymazať.
- Tlačidlo **Set** počas premietania vedelo otvoriť klávesnicu hneď pri
  otvorení dialógu, ešte pred ťuknutím do vyhľadávania, a keď sa klávesnica
  otvorila, mohla zakryť to, čo sa vyhľadáva.

## a0.1.6

**Rozhranie premietania**

- **Predošlá/Ďalšia pieseň** sa presunuli napravo, pod výber slohy číslami –
  predtým boli naľavo pod obrazovkami slôh.
- **Obrazovky slôh** majú takú výšku, aby ich pri scrollovaní bolo vidno
  vždy **dve naraz**.
- Odstránený popisok „Slohy piesne – ťuknutím premietneš“ nad obrazovkami –
  zaberal miesto a bol zbytočný.
- **Čierna obrazovka už nehlási**, ktorá sloha je vybraná – bola to zbytočná
  správa navyše, výber slohy je aj tak vidieť na obrazovkách vľavo.
- Namiesto polohy v sete („2/5“) je tam tlačidlo **Set**, ktoré otvorí celý
  set: ťuknutím na pieseň naň preskočíš bez toho, aby sa premietanie
  vypínalo, a vo vyhľadávaní vieš do bežiaceho setu **pridať ďalšiu pieseň**
  (pribudne na koniec, aktuálna pieseň sa nezastaví).

**Vrchný panel**

- **Tlačidlo na pripojenie Chromecastu** je preč – premietanie na tomto
  branchi rieši natívna druhá obrazovka, tlačidlo bolo nefunkčné.
  Panel je vďaka tomu aj **užší**.
- Nové tlačidlo **▶ Premietať** – spustí (alebo znovu otvorí, ak už beží)
  premietanie priamo z knižnice, bez nutnosti prejsť cez záložku *Set*.

**Opravy**

- **Zelené notifikácie (napr. „Pridané do setu“) sa vedeli zaseknúť**
  uprostred animácie pri rýchlom ťukaní za sebou. Teraz sa vždy ukáže hneď
  posledná správa a prechod sa pri prerušení korektne reštartuje.
- **Klik do poľa, kam sa píše, ho presunie navrch** jeho scrollovanej časti
  (bočný panel, dialóg, editor) – aby ho na tablete nezakryla klávesnica
  spolu s tým, čo sa pod ním hľadá alebo píše.

**Známe chyby (opravené vo verzii a0.1.7)**

- Úprava práve premietanej piesne priamo z živého režimu **zrušila
  premietanie na televízore** (čierna obrazovka), aj keď šlo len o krátku
  opravu textu.
- Uloženie upravenej piesne vedelo trvať približne **10 sekúnd**.
- Sety vytvorené v appke sa neukladali nikam mimo appky – po preinštalovaní
  alebo obnove sa stratili.
- Pásik pri načítavaní piesní skákal len po 25 kusoch a neukazoval percentá.
- Rýchly výber čísla pri premietaní hľadal len presnú zhodu – zadanie „25“
  neukázalo pieseň číslo 250 ani 251.

## a0.1.5

**Priečinok s piesňami bez pýtania**

- **Po inštalácii sa aplikácia už nepýta, kde má piesne ukladať.** Rovno
  používa priečinok `Stiahnuté/Organista/piesne` a načíta ho pri spustení.
  Stačí jej raz zapnúť **prístup k súborom** (*Nastavenia → Priečinok
  s piesňami → Povoliť prístup k súborom*); Android inak aplikácii do
  bežných priečinkov nevidí.
- **Priečinok sa dá zmeniť** v *Nastavenia → Priečinok s piesňami →
  Zmeniť priečinok*. Celý obsah toho starého sa do nového presunie.

**Premietanie**

- Namiesto dvoch náhľadov sú pod sebou **obrazovky jednotlivých slôh** tak,
  ako budú vyzerať na televízore. Ťuknutím na slohu ju premietneš a práve
  premietaná má **červený rámik**. Výber slôh číslami vpravo aj veľké
  tlačidlá dole zostali bez zmeny.
- Nové tlačidlo **✎ Upraviť** priamo v premietaní: keď v texte nájdeš chybu,
  hneď ju opravíš a uloží sa natrvalo. Po uložení sa vrátiš tam, kde si bol.
- **Rýchly výber čísla už neuteká.** Nájdené piesne sú nad klávesnicou
  a majú stálu výšku, takže sa tlačidlá pri písaní nehýbu.

**Známe chyby (opravené vo verzii a0.1.6)**

- **Zelené notifikácie o pridaní do setu a podobné sa vedeli zaseknúť**
  uprostred miznutia pri rýchlom ťukaní za sebou.
- **Klik do poľa na písanie** (napríklad rýchly výber čísla alebo vyhľadávanie
  v sete) **nezostal viditeľný** – pri menšej obrazovke ho vedela zakryť
  klávesnica spolu s výsledkami vyhľadávania pod ním.

## a0.1.4

**Priečinok s piesňami je úložisko**

- **Piesne sa načítajú pri každom spustení** z priečinka
  `Stiahnuté/Organista/piesne` – s ukazovateľom priebehu, takže vidno, koľko
  toho ešte zostáva. Tlačidlo na načítanie už teda netreba; zostalo len malé
  **↻ Znovu načítať priečinok**, keď do neho niečo pribudne počas behu
  aplikácie.
- **Nová pieseň z aplikácie sa doň uloží sama**, do podpriečinka podľa svojej
  zbierky. Ak zbierka priečinok ešte nemá, vytvorí sa. To isté platí pre
  uložený žalm.
- **Zmazanie piesne alebo zbierky zmaže aj súbor** v priečinku – inak by sa
  pri ďalšom spustení vrátili. Mazanie celej knižnice na to upozorní.
- Piesne, ktoré v priečinku ešte súbor nemajú (napríklad písané v aplikácii
  predtým), sa doň po prvom načítaní dopíšu.

**Veľkosť textu na obrazovke**

- **Na televízore bolo vidieť menej riadkov než v náhľade.** Android na veľkej
  obrazovke sám zväčšoval písmo a spodok textu potom vytiekol mimo plochu.
  Toto zväčšovanie je vypnuté a veľkosť sa navyše po vykreslení ešte overí,
  takže náhľad a televízor ukazujú to isté.
- **Text sa roztiahne tak, aby zaplnil čo najviac obrazovky** a zostalo čo
  najmenej čiernej plochy. Riadkovanie zo súboru sa zachováva; riadok sa
  rozdelí, až keď by kvôli nemu bolo písmo pod nastavenou hranicou.
- Nové nastavenia **Najmenšie písmo** a **Najväčšie písmo** (v % výšky plochy
  s textom). *Najmenšie* rozhoduje, kedy sa riadok radšej rozdelí,
  *najväčšie* drží na uzde krátke slohy, aby jedno slovo nezaplnilo celú
  obrazovku.

**Známe chyby (opravené vo verzii a0.1.5)**

- **Pri prvom spustení sa aplikácia pýtala, ktorý priečinok má používať** –
  namiesto toho, aby rovno použila ten predvolený.
- **V rýchlom výbere čísla počas premietania utekala klávesnica**: len čo sa
  pod ňou objavili nájdené piesne, tlačidlá sa posunuli a ťukalo sa vedľa.

## a0.1.3

**Obraz na televízore**

- **Prelínanie už nezamrzne v polovici.** Okno na druhej obrazovke sa
  prekresľovalo len raz po zmene textu, takže sloha zostala viditeľná na
  polovicu a čierna obrazovka nechala na televízore presvitať text. Teraz sa
  okno prekresľuje počas celého prelínania a na jeho konci sa text natvrdo
  prepne na plnú viditeľnosť.
- **Hlásenia „Pripájam sa k tabletu…“ a „Server nedostupný“ už na televízore
  nezostávajú.** Druhá obrazovka v aplikácii pre Android o sebe vie (otvára sa
  s `?rezim=tv`), takže sa nepokúša spájať so serverom, a akýkoľvek stav
  z tabletu – aj čierna obrazovka – hlásenie schová.
- **Odchod z premietania zhasne televízor okamžite.** Predtým čierna obrazovka
  naskočila až po prechode do knižnice. Po návrate do premietania sa text
  objaví, až keď ho sám zapneš.

**Piesne z počítača**

- Aplikácia si sama vytvorí priečinok **`Stiahnuté/Organista/piesne`**, ktorý je
  z počítača bežne vidieť (*Tablet → Interná pamäť → Download → Organista →
  piesne*). Je v ňom aj súbor `PRECITAJ-MA.txt` s návodom, takže sa dá spoznať
  na prvý pohľad.
- V knižnici pribudlo tlačidlo **⬇ Načítať piesne z tabletu** – načíta všetko
  z tohto priečinka vrátane podpriečinkov, z ktorých sa stanú zbierky.
  Android sa iba prvýkrát spýta na povolenie („Použiť tento priečinok“),
  potom už stačí jedno ťuknutie.
- Systémový výber priečinka sa otvára rovno v tomto priečinku, takže ho netreba
  hľadať. *Načítať priečinok* a *Načítať súbory* fungujú ako doteraz.

**Známe chyby (opravené vo verzii a0.1.4)**

- **Na televízore sa zobrazovalo menej riadkov než v náhľade na tablete** –
  spodné riadky slohy chýbali, lebo Android na druhej obrazovke sám zväčšoval
  písmo a text vytiekol mimo plochu.
- **Piesne z priečinka sa načítavali len po ťuknutí na tlačidlo** a piesne
  napísané v aplikácii sa doň neukladali, takže priečinok a knižnica sa
  rozchádzali.

**Zálohy**

- **Záloha si pamätá zbierky.** Ku každej piesni sa ukladá aj zbierka
  a pôvodný názov súboru, takže po obnove sú piesne späť v *JKS*, *Žalmy*
  a ostatných zbierkach – nie všetky v jednej kope. Piesne si zachovajú aj
  svoje identifikátory, takže **uložené sety zostanú funkčné**.
- **Prázdna knižnica sa pri spustení obnoví sama** z poslednej automatickej
  zálohy v `Stiahnuté/Organista/autosave/`. Po ručnej aktualizácii aplikácie
  (odinštalovanie a nová inštalácia) tak piesne netreba nahrávať znova.
- Staršie zálohy, ktoré zbierku v sebe nemajú, sa načítajú do zbierky
  *Ostatné* – tie treba prípadne roztriediť ručne.

## a0.1.2

**Premietanie na televízore už nezaostáva**

- **Sloha aj čierna obrazovka sa na televízore zmenia hneď.** Predtým sa obraz
  menil až pri ďalšom stlačení, takže televízor ukazoval stále o krok staršiu
  slohu než tablet – a čierna obrazovka naskočila až vtedy, keď si ju už chcel
  vypnúť.
- Prelínanie zostalo zachované, ale nový text sa najprv vypíše a až potom
  rozsvieti. Premietanie sa tak neoneskorí ani pri rýchlom prepínaní slôh.
- Na obrazovku sa už nedostane staršia správa, ktorá dorazí neskoro:
  každá nesie čas odoslania a zastarané sa zahodia.
- V aplikácii pre Android ide stav na druhú obrazovku už len natívne, bez
  druhej, pomalšej cesty, ktorá obraz vracala späť.

**Set**

- **Zelené tlačidlo „✓ V sete“ pieseň zo setu odoberie.** Predtým sa nedalo
  stlačiť. Rovnako sa správa aj tlačidlo v okne s náhľadom piesne.

**Známe chyby (opravené vo verzii a0.1.3)**

- **Prelínanie na televízore zamŕzalo v polovici.** Text sa objavil len
  spolovice viditeľný a takto zostal až do ďalšieho stlačenia; pri čiernej
  obrazovke na televízore presvital text a po jej vypnutí čierna preblikla
  a text sa vrátil opäť polovičný.
- **Na televízore zostávali hlásenia** „Pripájam sa k tabletu…“ a „Server
  nedostupný“, aj keď premietanie bežalo.
- **Po odchode z premietania sa televízor nezhasol** hneď, ale až po prechode
  do knižnice.

## a0.1.1

**Opravy načítania žalmu**

- **Refrén sa berie z úvodu stránky**, spomedzi súradníc s čítaniami – teda
  z riadka označeného `R.:`. Predtým sa hľadal až pri texte žalmu a bral sa
  nesprávny riadok.
- **„alebo Aleluja“ za refrénom sa už nepremieta** – z textu sa odreže.
- **Viac žalmov v jeden deň** (viac formulárov) sa načíta správne; každý je
  samostatná sloha jednej piesne. Opakovanie refrénu v texte žalmu už
  nevytvorí ďalšiu slohu.
- **Názov uloženého žalmu** je dátum a názov dňa so sviatkom, napríklad
  *17. 9. 2026 – štvrtok 24. týždňa v Cezročnom období, Sv. Kornélia…*.
  Meniny sa do názvu nedostanú ani vtedy, keď sú na tom istom riadku ako deň
  (*„17. september 2026 - štvrtok, meniny: …“*), a dátum tam už nie je dvakrát.

**Rozhranie**

- **Dva náhľady v premietaní**: vľavo *Vybraná sloha* (text vidíš aj počas
  čiernej obrazovky), vpravo *Na televízore* (skutočný obraz). Oba majú pomer
  strán ako televízor.
- **Aplikácia sa už neposúva do strán** – knižnica aj set sa zmestia na šírku
  tabletu.
- Uložené sety majú **vlastné okno** (tlačidlo **📂 Uložené sety**), takže pri
  väčšom počte neprekrývajú zoznam piesní v pripravovanom sete.
- **Ukladanie setu**: rovnaký názov sa najprv spýta, či pôvodný set prepísať;
  zmenený názov uloží nový set a pôvodný nechá na pokoji. Tlačidlo *Nový* sa
  premenovalo na **Vyprázdniť** – maže len rozpracovaný set.
- Bočný panel má **oddeľovaciu čiaru** medzi zbierkami a tlačidlami.

**Zálohovanie a aktualizácia**

- **Automatická záloha** knižnice do `Stiahnuté/Organista/autosave/` – pri
  každom spustení aplikácie a potom každých 20 minút. Vždy prepíše
  predchádzajúcu, takže nezaberá viac miesta.
- **Kontrola novej verzie** priamo v aplikácii: *Nastavenia → Aktualizácia
  aplikácie → Skontrolovať novú verziu*. Porovná verziu s vydaniami na GitHube,
  stiahne novú a otvorí inštalátor. Pred inštaláciou sa uloží záloha knižnice.
  Aktualizácia nemaže piesne ani sety.
- Aby sa dala aplikácia aktualizovať bez odinštalovania, musí byť podpísaná
  stále rovnakým kľúčom – postup je v README v časti *Vlastný podpisovací kľúč*.

**Číslovanie verzií**

- Všetky doterajšie verzie sa premenovali na **alfa verzie** `a0.x.y`, pretože
  aplikácia ešte nie je odskúšaná natoľko, aby sa dala označiť za hotovú.
  Táto verzia je teda `a0.1.1` (predtým `1.1.1`).
- Vydania na GitHube majú po novom značku `a0.x.y` (predtým `v1.x.y`).
- Táto jedna verzia sa musí do tabletu stiahnuť ručne; kontrola novej verzie
  v aplikácii totiž v staršej inštalácii porovnáva ešte staré číslo. Ďalšie
  aktualizácie už tlačidlo v nastaveniach nájde samo.

**Známa chyba (opravená vo verzii a0.1.2)**

- Premietanie na televízore bolo **o krok pozadu**: po prepnutí slohy zostal na
  televízore text predchádzajúcej slohy a nová sa objavila až pri ďalšom
  stlačení. To isté platilo pre čiernu obrazovku – zapla sa až o krok neskôr.
  Na tablete bol pritom náhľad vždy správny.

## a0.1.0

**Responzóriový žalm z liturgického kalendára**

- Nové tlačidlo **📖 Žalm na dnes** v knižnici stiahne responzóriový žalm
  z liturgického kalendára KBS (`lc.kbs.sk`) a pripraví ho na premietanie.
- Deň sa vyberá tlačidlami **Dnes / Zajtra / Najbližšia nedeľa** alebo dátumom.
- Premieta sa **refrén označený `R.:`**, ktorý je na stránke nad nadpisom
  *Responzóriový žalm*; do textu sa berie aj samotná značka `R.:`.
- Žalm sa dá buď **premietať jednorázovo** (nikam sa neukladá), alebo
  **uložiť do novej zbierky Žalmy** ~~s názvom podľa dátumu a sviatku.~~
  (zatiaľ zle parsuje názvy dní a sviatkov, iba dátumy sú správne,
  oprava v novej verzii)
- ~~Ak má deň viac formulárov, všetky nájdené žalmy sa uložia ako jedna pieseň
  a každý žalm je samostatná sloha.~~ (zatiaľ nefunkčné, nenačíta žalm vôbec,
  oprava v novej verzii)
- Ak sa žalm nenájde, dá sa zobraziť načítaný text stránky na kontrolu.

**Ostatné**

- Aplikácia má po novom povolenie na **internet**. Používa ho výhradne na
  stiahnutie žalmu z `lc.kbs.sk`; piesne a sety zostávajú v tablete.
- Vo vydaniach na GitHube zostávajú všetky staršie verzie: každá má vlastné
  vydanie `v1.x.y`, ktoré sa už neprepisuje.

## a0.0.1

**Vzhľad premietania**

- Premietanie sa spúšťa s **čiernou obrazovkou** – text sa objaví až na
  stlačenie tlačidla. Dá sa vypnúť v nastaveniach.
- **Prelínanie** pri zmene slohy aj pri čiernej obrazovke, nastaviteľné:
  vypnuté / jemné / stredné / pomalé.
- Nové nastavenie **číslo slohy pred textom** („1. Ó, Bože náš…“, „R: …“).
- **Hlavička na televízore** sa dá prepnúť na číslo aj názov piesne, len číslo,
  len názov, alebo nič. Nahrádza pôvodný prepínač; staré nastavenie sa prenesie.

**Opravy**

- Druhá obrazovka sa v aplikácii pre Android už nepokúša pripájať na server,
  ktorý tam neexistuje.
- Do APK sa pribalila ikona aplikácie (predtým bol v hlavičke rozbitý obrázok).

**Návod**

- Presné cesty k dátam v tablete a postup, ako nahrať piesne z počítača.
- Nová časť o testovaní druhej obrazovky bez televízora.

## a0.0.0

**Prvá verzia aplikácie pre Android**

- Natívna aplikácia (Kotlin) zabalená do `.apk`; rozhranie je spoločné
  s verziou pre prehliadač.
- **Druhá obrazovka**: keď Android ohlási externý displej – HDMI, bezdrôtový
  displej alebo zrkadlenie obrazovky na Chromecast – aplikácia na ňom sama
  spustí premietanie a na tablete zostane ovládanie.
- **Úložisko v tablete**: piesne, zbierky a sety v súkromnom priečinku
  aplikácie, s dvojfázovým zápisom a zálohou predchádzajúcej verzie.
- **Import celého priečinka** s piesňami cez systémový výber, vrátane
  podpriečinkov ako zbierok; export piesne aj zálohy do `Stiahnuté/Organista`.
- Knižnica s vyhľadávaním podľa názvu aj čísla JKS/LS, sety, živý režim
  s veľkými tlačidlami, čierna obrazovka bez straty výberu slohy a editor
  piesní priamo v aplikácii.
