# Egy hullámhosszon! 2.2 – Tesztjelentés

A kiindulási pont a 2.1-es `main` ág `8eb92bb` commitja. A két új Python-teszt ebből olvassa ki az eredeti kérdéseket, illetve az előző tantermi HTML-t. A futtatási parancsok a [README-ben](../README.md#tesztek-fejlesztőknek) találhatók.

## Kiadási ellenőrzések

| Ellenőrzés | Eredmény | Mit ellenőriztünk? |
|---|---|---|
| `python3 tanterem/build.py`, `python3 tools/publish.py` | Sikeres | Az önálló HTML és a `public/index.html` megegyezik. A `web/` és a `public/telefon/` könyvtárak tartalma azonos. |
| `node tests/questions.test.js` | Sikeres | 500 egyedi azonosító, 500 különböző szöveg a kis- és nagybetűk, illetve a szóközök egységesítése után. Mind a 18 kategória darabszáma egyezik. Nincs üres vagy 200 karakternél hosszabb szöveg, hiányzó záró írásjel vagy Q343. |
| Ugyanez a teszt, válaszformák | Sikeres | 40 A/B és 30 A/B/C kérdés különböző válaszlehetőségekkel, egyetlen betűt kérő utasítással. Mind a 20 számos kérdés „Hány” szóval indul és egész számot kér. A számolandó egységeket szerkesztéskor külön is ellenőriztük. |
| Ugyanez a teszt, sorsolás és játék | Sikeres | Mindkét kiadás sorsolóját végigfuttattuk az összes kategórián és az általános készleten. Az utóbbi 430 ismétlésmentes húzás után üres, akkor is, ha a 70 tematikus kérdés még szabad. A memóriabeli motor a kiadott kérdésekkel 5, 10, 15, 30 és 50 körnél a beállított körben zárt. Mindkét 50 elemű kategória önállóan elég volt 50 érvényes körre. |
| `python3 tests/question_audit.py` | Sikeres | Mind a 349 eredeti szöveg és kategória egyezik az alapcommittal. A végleges azonosítók, célkérdések, státuszok és mintaválaszok ellenőrzése lefutott. Mind a 21 kiemelt kérdés új azonosítójú cserét kapott. |
| `python3 tests/question_picker.py` | Sikeres | A 2.1-es HTML-ben mentett tantermi játék a 2.2-ben az eredeti kérdéssel folytatódott. Átnevezett kategóriánál helyreállt a választás, megszűntnél megjelent a tájékoztatás. A korábbi különkiadás nem indult el magától. |
| Ugyanez a böngészőteszt, mindkét felület | Sikeres | Kategóriaváltás, újrasorsolás, előnézet és indítás. Ötven körre minden kisebb kategóriánál előre megjelent a hiány. Egyetlen kérdésre szűkített tesztkategória átugrása után az indítás letiltódott. Másik kategóriával, majd saját kérdéssel folytatni lehetett. |

## Regressziók

| Futtatott teszt | Eredmény és hatókör |
|---|---|
| `tests/control.test.js` | Sikeres a JavaScript-motorral. Kör- és ponthatár, kombinált játék, holtverseny, lila bárány, menet közbeni módosítás és az SQL-fájlok függvényszövegének összevetése. |
| `tests/control_ui.py` | Sikeres. Mindhárom játékmód, beállítások, határmódosítás és készletjelzés. |
| `tanterem/test.py` | Sikeres. A tantermi játék nagy és kisméretű nézetben is működött. |
| `tests/e2e.py`, `tests/e2e_own.py` | Sikeres. Telefonos játék és saját kérdések helyi szerverrel. |
| `tests/tv_show.py` | Sikeres. Tanári nézet, kivetítő, mobilos piszkozat, csökkentett mozgás és offline indítás. A 9, 12, 30 és 40 fős szimulációk egy diákböngészőt és további API-játékosokat használtak. |
| `demo/test_demo.py`, `demo/test_count.py`, `demo/test_moderation.py`, `demo/test_newq.py`, `demo/test_own.py` | Mind az öt sikeres a `python3 demo/build.py` által készített 60 kérdéses demóval. Játékmenet, létszám, moderálás, kérdéstípusok és saját kérdések. |

A teljes regressziós kör után néhány kérdés megfogalmazása még pontosabb lett. Az újraépített kiadáson ismét lefutott a bank, az audit, a kérdésválasztó, a vezérlés, a tantermi játék, a két telefonos végponttól végpontig tartó teszt és a demó kérdéstípusainak ellenőrzése.

A demó kérdéstípusainak ismételt tesztje egyszer megállt. A véletlenszerű válaszokkal a játékosok a kilencedik körre elérték a nyolcpontos célt, miközben a teszt még a következő előnézetet várta. A teszt most tízkörös játékban ellenőrzi a kilenc mintakört. A játék eredeti határértékei változatlanok.

## Mit nem igazolnak a tesztek?

A Playwright Chromiumot használt. A telefonos kliens helyi RPC-kéréseire a projekt saját `demo/engine.js` motorja válaszolt. Ez a kliens működését ellenőrzi. Az éles Supabase-kapcsolatot, a PostgreSQL-jogosultságokat, az adatbázis párhuzamos terhelését és fizikai telefonokat nem teszteltünk.

A `tests/api.test.js` és a `tests/parity.test.js` indításkor megállt a hiányzó `pg` modul miatt. A `CONTROL_SQL=1` összehasonlítást kihagytuk. Az adatbázis és a 2.1-es migráció változatlan, új függőséget nem telepítettünk.
