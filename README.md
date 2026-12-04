# Egy hullámhosszon!

Két változat található a tárolóban, mindkettő ugyanazon a címen érhető el:

| Változat | Cím | Forrás | Megjegyzés |
|---|---|---|---|
| **Tantermi** (egy eszköz, papíralapú válaszok) | `/` | `tanterem/`, `demo/engine.js`, `web/questions.js` | Statikus oldal, adatbázis nélkül |
| **Telefonos** (szobakód, a diákok saját telefonon játszanak) | `/telefon/` | `web/`, `supabase/setup.sql` | Supabase-adatbázist használ |

A közzétett oldalak előállítása a forrásból (a Vercel nem fordít, a `public/` mappát szolgálja ki):

```
python3 tanterem/build.py     # a tantermi oldal újjáépítése
python3 tools/publish.py      # public/index.html és public/telefon/ frissítése
```

Az oldalak indexelését a `vercel.json` tiltja.

**Adatbázis:** a telefonos változat a DöntőPont szavazórendszer Supabase-projektjében fut, saját `hh` sémában és `eh_*` függvényekkel; a DöntőPont táblái érintetlenek. A tanári jelmondatot a projekt tulajdonosa állítja be az SQL Editorban (lásd lent), a titkos kulcs soha nem kerülhet a tárolóba. A `web/config.js` csak a nyilvános adatokat tartalmazza.

Saját névvel és grafikával készült, a Csordaszellem (Herd Mentality) társasjáték ötlete alapján. A játék és a kiadó nem kapcsolódik hozzá; jogi egyeztetés nem történt.

---

# Egy hullámhosszon! – egyszerű online változat (v0.1)

Telefonos, szobakódos osztályjáték: **tanári felület, kivetítő, diáknézet**.
Diákregisztráció nincs. A pontozás a szerveren (adatbázisban) fut.

## Tartalom
| Mappa / fájl | Szerep |
|---|---|
| `web/` | A weboldal (ezt kell közzétenni; fordítás nem kell) |
| `web/config.js` | **Itt kell megadni** a két nyilvános Supabase-adatot |
| `web/questions.js` | 230 kérdés, szabadon szerkeszthető |
| `supabase/setup.sql` | Adatbázis és játékszabályok |
| `tests/` | Automatikus tesztek (a játékhoz nem szükségesek) |

## Beállítás
### 1. Adatbázis (Supabase)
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
1. Tanár: `https://…/#tanar` → jelmondat, játékhossz, válaszidő → **Új szoba**.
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
- Sorrend: 1. pont, 2. bárány, 3. győzelem. Aki leadja a bárányt és legalább 8 pontja van, azonnal nyerhet.
- Klasszikus mód: a bárány nélküliek közül az egyedüli, legalább 8 pontos éllovas nyer.
- 5 / 10 körös mód (saját kiegészítés): bárány nélküli legtöbb (0-nál több) pont; holtversenynél közös győzelem.
- 4-nél kevesebb érvényes válasz: nincs pont, a bárány nem mozdul, a kör nem számít.
- Elrejtett válasz: nem számít a létszámba, bárányt sem ér.
- Eltávolított báránygazda esetén a bárány gazdátlan lesz.
- Kézzel befejezett játéknak nincs hivatalos győztese.
- A kis- és nagybetű, valamint a felesleges szóköz eltérése automatikusan összevonódik. Az ékezet- és írásjeleltérést a program csak jelzi („hasonló”), a döntés a tanáré.

## Ami ebből az egyszerű változatból kimaradt
Szünet gomb, állítható későn csatlakozás, becenév átírása (eltávolítani lehet), avatar, hang, a beépített kérdésbank szerkesztőfelülete, fájlimport és -export, jóváhagyott eredmény utólagos javítása.

## Korlátok, adatkezelés
- Nincs hívásszám-korlátozás: a szobakód-találgatás és a jelmondat tömeges próbálgatása ellen csak a kód véletlenszerűsége, a hosszú jelmondat és hibás jelmondatnál 1 mp késleltetés véd.
- A későn érkező a következő kérdéstől vehet részt.
- A becenevek és válaszok a törlésig az adatbázisban maradnak. A 24 órája nem használt szobák **csak a következő új szoba létrehozásakor** törlődnek automatikusan; garantált törléshez használja a törlés gombot.
- A szolgáltatók naplóira és mentéseire ez nem vonatkozik.
- Órai bevezetés előtt intézményi adatvédelmi és informatikai jóváhagyás szükséges.
- Az ingyenes Supabase-projekt inaktivitás után szünetelhet: óra előtt próbálja ki.
- A játék ötlete a Csordaszellem (Herd Mentality, Big Potato) játékot követi. A név, a grafika és a kérdések eltérnek, de ez **nem jogi tisztázás**. Nyilvános közzététel előtt kérjen jogi véleményt vagy a jogtulajdonos engedélyét.

## Tesztek (fejlesztőknek)
PostgreSQL 16, Node 18+ (`pg` csomag), Python + Playwright szükséges.
`tests/startdb.sh` → `setup.sql` futtatása → `select hh.set_teacher_password('teszt-jelmondat-123');` →
`PGHOST=/tmp PGPORT=5499 node tests/devserver.js` → másik ablakban ugyanezekkel `node tests/api.test.js`, majd `python tests/e2e.py`.
**A tesztjelmondatot éles projektben ne használja.**

## Harmadik féltől származó kód
- Betűtípus: Bricolage Grotesque (SIL OFL 1.1), `web/fonts/`; a licenc: `web/fonts/OFL.txt`. A `fonts` mappát is fel kell tölteni a tárhelyre.
`web/qrcode.js`: QR Code Generator, © 2009 Kazuhiko Arase, MIT licenc.
