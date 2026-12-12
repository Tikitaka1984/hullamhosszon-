# Egy hullámhosszon! 2.2 – Question Bank Edition

![A játék nyitóképe](docs/tv/nyitokep.jpg)

Két változat található a tárolóban, mindkettő ugyanazon a címen érhető el:

| Változat | Cím | Forrás | Megjegyzés |
|---|---|---|---|
| **Tantermi** (egy eszköz, papíralapú válaszok) | `/` | `tanterem/`, `demo/engine.js`, `web/questions.js` | Statikus oldal, adatbázis nélkül |
| **Telefonos** (szobakód, a diákok saját telefonon játszanak) | `/telefon/` | `web/`, `supabase/setup.sql` | Supabase-adatbázist használ |

## Kérdésválasztás a 2.2-es kiadásban

A két változat ugyanazt az [500 kérdést](web/questions.js) használja. Az **Általános (különkiadások nélkül)** beállítás 430 kérdésből sorsol. A **Harry Potter**, **Marvel**, **Karácsony** és **Évszakok és ünnepek** csak külön kiválasztva kerül játékba. Új játék vagy újratöltés után a különkiadást válassza ki újra. A már elindított kérdés megmarad.

**50 körre** az általános készlet ad tartalékot. Az **Iskolai élet** és a **Hétköznapi helyzetek** egyenként pontosan 50 kérdést tartalmaz. Az átugrott vagy érvénytelenített kérdés is elfogy. Ha kevesebb a kérdés a hátralévő köröknél, a tanári előnézet figyelmeztet. Ilyenkor válthat kategóriát vagy folytathatja saját kérdésekkel.

A választós kérdéseknél csak a betűt, a számosaknál csak az egész számot kérje a játékosoktól. A megszokott válaszcsoportosítás és pontozás érvényes.

**Frissítés 2.1-ről** – A 2.2-höz nincs új SQL-lépés. Az offline változathoz cserélje le a tantermi HTML-fájlt, a webes kiadáshoz használja a frissített `public/` tartalmát a saját telefonos konfigurációjával. A korábbi kategórianeveket a játék az új nevükre állítja át. Ha nincs megfelelő kategória, az előnézet jelzi a visszatérést az általános készlethez.

[Kategóriák és szerkesztői döntések](docs/question-bank.md) · [Mind a 349 eredeti kérdés auditja (CSV)](docs/question-audit.csv) · [2.2-es tesztjelentés](docs/question-tests.md)

## Indítás és vetítés

A **Játékszabály** gomb a nyitóképernyőn érhető el. A játékban 4–40 játékos indulhat egyénileg. A tanár a **Játékmód** mezőben választhat. A számok beírhatók, a + és − gombbal módosíthatók vagy a gyorsgombokkal beállíthatók. Indítás előtt az összegzés mutatja a választott célt.

| Mód | Határ | Mikor ér véget? |
|---|---|---|
| Körszám | 1–50 érvényes kör, alapérték 10 | A megadott számú érvényes kör után. A bárány nélküliek között a legtöbb pozitív ponttal közösen is lehet nyerni. |
| Pontszám | 1–30 pont, alapérték 8 | Ha a bárány nélküliek között egyetlen éllovas van, aki elérte a határt. Holtversenynél a játék folytatódik. |
| Körszám vagy pontszám | Mindkét határ aktív | Az első teljesülő feltétel dönt. Ha egyszerre teljesülnek, a ponthatár az első. |

Az első indításkor a klasszikus 8 pontos beállítás jelenik meg. A böngésző megjegyzi az utolsó érvényes beállítást. Ha a ponthatár nagyobb a körszámnál, a játék elindulhat, de a körlimit fog dönteni.

**Két kör között** az eredmény után nyissa meg a **Játékhossz módosítása** részt. Tanteremben ez a **Tanári előnézet megnyitása** alatt található. Az új körszám legyen nagyobb a már teljesített érvényes körök számánál. A ponthatárt csak az aktív játékosok legmagasabb pontszáma fölé lehet csökkenteni, a bárány gazdáját is beleszámítva. Nyomja meg a **Határok mentése** gombot. A mód, a pontok és a bárány gazdája megmarad.

A kérdés sorszáma az átugrott vagy érvénytelen kérdéseket is tartalmazza. A haladási sáv válaszadás és moderálás alatt az éppen játszott kör helyét mutatja. Érvénytelenítés után a teljesített körök száma nem nő. Ha kevés a kérdés, váltson kategóriát vagy adjon meg saját kérdéseket.

[Képernyőképek, tesztjelentés és korlátok](docs/control/README.md)

**Papírral** nyissa meg a `tanterem/egy-hullamhosszon-tantermi.html` fájlt vagy válassza a főoldalon a **Tantermi játék** gombot. A letöltött fájl tartalmazza a grafikát, a betűket, a motort és az 500 kérdést. Fájlba mentve, internet nélkül is játszható. A telefonos gomb az internetes kiadásban jelenik meg.

1. Adjon meg egy névsort, vagy készítsen számozott listát. Takarja el a kivetítést a névsor, az előnézet és a moderálás idejére.
2. Válasszon kategóriát, ha szükséges, a **Másik kérdés** gombbal válasszon újat. A **Játék indítása** az előnézetben látható kérdést indítja. Saját kérdéseknél a megadott sorrend érvényes.
3. Vetítse ki a kérdést, és igény szerint indítsa el a visszaszámlálást. A papíros időmérő jelzésként működik. Lejárata után is rögzíthetők válaszok.
4. A **Tollakat le!** gomb használata előtt takarja el a képet. Az Enter a következő sorra visz. Az ismétlődő válasz gyorsgombja kitölti a kijelölt sort és a következő üres mezőre lép.
5. Ellenőrzés és jóváhagyás után újra vetíthető az eredmény és a ranglista. A következő kérdés a **Tanári előnézet megnyitása** gomb mögött marad.

**Telefonnal** a `/telefon/` címen a diákok, a `/telefon/#tanar` címen a tanár lép be. A tanári nézetből külön kivetítőablak nyitható. A diákok beolvashatják az ott látható QR-kódot. A jóváhagyásig a kivetítő a kérdést és a várakozást mutatja. A még el nem indított kérdés a tanári böngészőben marad.

**Hang és mozgás.** A hang minden ablakban kikapcsolva indul. A hangszóró gombot csak abban az ablakban kapcsolja be, amelyből hallani szeretné a jelzéseket. A rövid hangokat a böngésző állítja elő. A felfedés az **Átugrás** gombbal befejezhető. A rendszer csökkentett mozgás beállításával az eredmények azonnal látszanak.

**Mentés.** A tantermi játék, a névsor és a saját kérdések az adott böngésző tárhelyét használják. A frissítés utáni visszaállításhoz engedélyezni kell a helyi tárolást. A mobilos válaszpiszkozat az adott lapon, játékosonként és körönként külön tárolódik a munkamenetben. A szerver csak küldéskor kapja meg.

## Frissítés 2.0-ról 2.1-re

A tantermi játék önmagában frissíthető a `tanterem/egy-hullamhosszon-tantermi.html` fájllal. A telefonos változatot az alábbi sorrendben frissítse. A migráció nem fut le a weboldal telepítésével.

1. A meglévő játék Supabase-projektjében ellenőrizze a projektazonosítót és a mentést. Válasszon órán kívüli időpontot, mert a táblakorlát cseréje rövid időre zárolja a szobákat. Először elkülönített tesztkörnyezetben próbálja ki a frissítést.
2. A **SQL Editor → New query** ablakba másolja be a [teljes migrációt](supabase/teacher-control-2.1.sql) a `begin;` és a `commit;` sorral együtt. Projektgazdai jogosultsággal egyben futtassa. Hiba esetén ne telepítse a klienst. Ha a tranzakció nyitva maradt, ugyanabban a munkamenetben futtassa a `rollback;` utasítást. A hiba javítása után az egész migráció újrafuttatható.
3. Ellenőrizze a telepítést a következő lekérdezéssel. A három eredmény rendre `{0,8}`, `{15,8}` és a függvény aláírása legyen. A migráció a PostgREST sémafrissítését is kéri.

```sql
select hh.limits('classic'), hh.limits('c15-8'),
       to_regprocedure('public.eh_host_limits(uuid,integer,text,text)');
```

4. Frissítse együtt a `public/` állományait, beleértve a `telefon/limits.js` fájlt is. Töltse újra a korábban nyitva hagyott lapokat. Egy próbaszobában indítson kombinált játékot négy játékossal, majd az első eredmény után változtasson határt és ellenőrizze a kivetítőt.
5. Új telepítésnél a frissített `supabase/setup.sql` már tartalmazza a változásokat. A meglévő 2.0-s telepítés frissítéséhez elég a külön migráció. A régi jelmondatot nem kell újra beállítani.

A migráció nem töröl és nem ír át játéksorokat. A `classic`, `r5` és `r10` változatlanul olvasható. A `mode` mezőben például `r15` 15 kört, `p12` 12 pontot, `c15-8` 15 kört vagy 8 pontot jelöl. A tanári RPC zárolja a szobasort, és ellenőrzi a tokent, a fázist, a fordulót és a korábbi beállítást. Versengő módosításkor a régi állapotból küldött kérés hibát kap. Frissítse a nézetet, és ellenőrizze az aktuális értékeket.

## Fejlesztés

A `web/studio.js` tartalmazza a logót, az ikonokat, a stúdiót és a karakter nyolc állapotát. A karakter neve a fájl eleji `name` értékkel módosítható. A megosztott megjelenítési logika a `web/app.js` és a `web/style.css` fájlban található. A tantermi és a demóváltozat építőszkriptje ezeket is felhasználja.

![Hullám Bandi nyolc állapota](docs/tv/bandi.jpg)

A közzétett oldalak előállítása a forrásból (a Vercel nem fordít, a `public/` mappát szolgálja ki):

```
python3 tanterem/build.py     # a tantermi oldal újjáépítése
python3 tools/publish.py      # public/index.html és public/telefon/ frissítése
```

Az oldalak indexelését a `vercel.json` tiltja.

**Adatbázis:** a telefonos változat a DöntőPont szavazórendszer Supabase-projektjében fut, saját `hh` sémában és `eh_*` függvényekkel; a DöntőPont táblái érintetlenek. A tanári jelmondatot a projekt tulajdonosa állítja be az SQL Editorban (lásd lent), a titkos kulcs soha nem kerülhet a tárolóba. A `web/config.js` csak a nyilvános adatokat tartalmazza.

Saját névvel és grafikával készült, a Csordaszellem (Herd Mentality) társasjáték ötlete alapján. A játék és a kiadó nem kapcsolódik hozzá; jogi egyeztetés nem történt.

---

## Telefonos változat

Telefonos, szobakódos osztályjáték: **tanári felület, kivetítő, diáknézet**.
Diákregisztráció nincs. A pontozás a szerveren (adatbázisban) fut.

## Tartalom
| Mappa / fájl | Szerep |
|---|---|
| `web/` | A weboldal (ezt kell közzétenni; fordítás nem kell) |
| `web/config.js` | **Itt kell megadni** a két nyilvános Supabase-adatot |
| `web/questions.js` | 500 kérdés 18 kategóriában, szabadon szerkeszthető |
| `supabase/setup.sql` | Adatbázis és játékszabályok |
| `tests/` | Automatikus tesztek (a játékhoz nem szükségesek) |

## Beállítás
### 1. Adatbázis (Supabase, kizárólag új telepítéshez)
1. A supabase.com oldalon hozzon létre **új, külön projektet** (EU-s régió javasolt).
2. **SQL Editor** → illessze be a `supabase/setup.sql` teljes tartalmát → **Run**.
3. Új lekérdezésben, saját (legalább 12 karakteres, máshol nem használt) jelmondattal:
   ```sql
   select hh.set_teacher_password('IDE-A-SAJAT-JELMONDAT');
   ```
   A helykitöltő szöveget a rendszer nem fogadja el. A `hh` sémát **ne** tegye elérhetővé az API-ban.
4. Másolja ki a **Project URL** és a **publishable** (`sb_publishable_…`) kulcsot, és írja be a `web/config.js` fájlba.
   **A secret / service_role kulcs soha ne kerüljön a fájlokba.**

Anonim bejelentkezést és Realtime-ot **nem kell** bekapcsolni: a játék másfél–két másodpercenként lekérdezi az állapotot.

### 2. Közzététel (statikus tárhely)
A `web/` mappa **tartalmát** töltse fel egy statikus tárhelyre, például:
- **GitHub Pages:** új repository → fájlok a gyökérbe → *Settings → Pages → Deploy from a branch*.
- **Vercel:** új projekt a `web` mappából, „Other” sablonnal. A Hobby csomag feltételeit előbb ellenőrizze.

Helyi fájlként (dupla kattintással) megnyitva a diákok telefonja nem éri el.

## Használat órán
1. Tanár: `https://…/telefon/#tanar` → jelmondat, játékhossz, válaszidő → **Új szoba**.
2. **Kivetítő megnyitása új ablakban** → ezt az ablakot húzza a projektorra.
   A Windows kijelzőmódja **„Kiterjesztés”** legyen, ne „Tükrözés” (Win+P): a tanári képernyőn nevek és nyers válaszok látszanak.
   Ha nem tud kiterjeszteni, moderálás idején takarja le a projektort.
3. Diákok: QR-kód vagy link, becenév. Indítás legalább 4, legfeljebb 40 fővel.
   - **Saját kérdések:** a „Kérdések forrása” mezőben válassza ezt, és soronként egy kérdést írjon be (3–200 karakter). A játék a lista sorrendjében halad, az elhangzott kérdés nem ismétlődik. A lista menet közben bővíthető; az adott böngésző tárolja (nem az adatbázis), a szoba törlése nem törli.
4. Körönként: kérdés → lezárás → ellenőrzés (összevonás / külön / elrejtés) → **Jóváhagyás és pontozás**.
5. A végén: **Szoba törlése (minden adat)**.

## Szabályok ebben a változatban
- Pont: az **egyetlen** legnagyobb, legalább 2 fős csoport tagjai +1.
- Lila bárány: ha **pontosan egy** egyedi válasz van, a szerzőjéhez kerül; különben nem mozdul.
- Először a pontokat írjuk jóvá, utána a bárány gazdája változhat, végül ellenőrizzük a győzelmet. A bárányt leadó játékos már ebben a körben nyerhet.
- A ponthatár és a körlimit szabályait az [indítási táblázat](#indítás-és-vetítés) tartalmazza.
- 4-nél kevesebb érvényes válasz: nincs pont, a bárány nem mozdul, a kör nem számít.
- Elrejtett válasz: nem számít a létszámba, bárányt sem ér.
- Eltávolított báránygazda esetén a bárány gazdátlan lesz.
- Kézzel befejezett játéknak nincs hivatalos győztese.
- A kis- és nagybetű, valamint a felesleges szóköz eltérése automatikusan összevonódik. Az ékezet- és írásjeleltérést a program csak jelzi („hasonló”), a döntés a tanáré.

## Ami ebből az egyszerű változatból kimaradt
Szünet gomb, állítható későn csatlakozás, becenév átírása (eltávolítani lehet), avatar, a beépített kérdésbank szerkesztőfelülete, fájlimport és -export, jóváhagyott eredmény utólagos javítása.

## Korlátok, adatkezelés
- Nincs hívásszám-korlátozás: a szobakód-találgatás és a jelmondat tömeges próbálgatása ellen csak a kód véletlenszerűsége, a hosszú jelmondat és hibás jelmondatnál 1 mp késleltetés véd.
- A későn érkező a következő kérdéstől vehet részt.
- A becenevek és válaszok a törlésig az adatbázisban maradnak. A 24 órája nem használt szobák **csak a következő új szoba létrehozásakor** törlődnek automatikusan; garantált törléshez használja a törlés gombot.
- A szolgáltatók naplóira és mentéseire ez nem vonatkozik.
- Órai bevezetés előtt intézményi adatvédelmi és informatikai jóváhagyás szükséges.
- Az ingyenes Supabase-projekt inaktivitás után szünetelhet: óra előtt próbálja ki.
- A játék ötlete a Csordaszellem (Herd Mentality, Big Potato) játékot követi. A név, a grafika és a kérdések eltérnek, de ez **nem jogi tisztázás**. Nyilvános közzététel előtt kérjen jogi véleményt vagy a jogtulajdonos engedélyét.

## Tesztek (fejlesztőknek)

A kérdésbank és a mentések önálló ellenőrzéséhez a 2.1-es alapcommitot is tartalmazó Git-klón kell. A böngészős teszt Playwrightot és Chromiumot használ.

```sh
python3 tanterem/build.py
python3 tools/publish.py
node tests/questions.test.js
python3 tests/question_audit.py
python3 tests/question_picker.py
node tests/control.test.js
```

### Teljes adatbázisos tesztkörnyezet

PostgreSQL 16, Node 18+ (`pg` csomag), Python + Playwright szükséges.
`tests/startdb.sh` → `setup.sql` futtatása → `select hh.set_teacher_password('teszt-jelmondat-123');` →
`PGHOST=/tmp PGPORT=5499 node tests/devserver.js` → másik ablakban ugyanezekkel `node tests/api.test.js`, majd `python tests/e2e.py`.
**A tesztjelmondatot éles projektben ne használja.**

A szerver elindítása után a további ellenőrzések futtathatók az alábbi parancsokkal. Az SQL-tesztekhez csak elkülönített, helyi tesztkörnyezetet használjon.

```sh
PGHOST=/tmp PGPORT=5499 node tests/parity.test.js
python3 tests/e2e_own.py
python3 tests/tv_show.py /tmp/eh-tv
python3 tanterem/test.py
python3 demo/build.py
python3 demo/test_demo.py
python3 demo/test_count.py
python3 demo/test_moderation.py
python3 demo/test_newq.py
python3 demo/test_own.py
```

A `tests/tv_show.py` Playwrighttal ellenőrzi a kivetítőt, a tanári előnézetet, a mobilos piszkozatot, a csökkentett mozgást és az offline indítást. A 9, 12, 30 és 40 fős szimulációk egy diákböngészőt és további API-játékosokat használnak. A képeket a megadott mappába írja.

## Harmadik féltől származó kód
- Betűtípus: Bricolage Grotesque (SIL OFL 1.1), `web/fonts/`; a licenc: `web/fonts/OFL.txt`. A `fonts` mappát is fel kell tölteni a tárhelyre.
`web/qrcode.js`: QR Code Generator, © 2009 Kazuhiko Arase, MIT licenc.
