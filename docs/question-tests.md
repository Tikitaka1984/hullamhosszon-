# Kérdésbank 2.0 – tesztjelentés

A kiinduló verzió a `main` ág `7389b81` commitja. A build és a publikálás helyben futott. Az éles adatbázishoz nem csatlakoztunk.

## A végleges bank ellenőrzése

| Parancs | Eredmény |
|---|---|
| `python3 tanterem/build.py` és `python3 tools/publish.py` | Sikeres. A telefonos másolat és a két önálló HTML a forrással egyezik. |
| `node tests/questions.test.js` | Sikeres. 500 egyedi ID és szöveg, 18 pontos kategóriakeret, 70 betűválaszos és 20 egész számot kérő tétel. Mindkét kiadásban ismétlés nélkül elfogy a 430 általános kérdés, majd külön tesztben minden kategória. |
| `python3 tests/question_audit.py` | Sikeres. Mind a 349 eredeti sor egyezik az előzménnyel, a végleges hivatkozások érvényesek. A futtatáshoz a kiinduló commit is szükséges. |
| `python3 tests/question_picker.py` | Sikeres. A korábban mentett Marvel kategóriával is általános a kezdés. Mindkét felületen mind a 18 kategóriában és az általános módban megfelelő az előnézet és a másik kérdés. |

A kategóriák tartalmi illeszkedését, az egységek értelmét és a jelentésbeli átfedéseket kézzel vizsgáltuk. A [napló](question-audit.csv) és a [kategóriák összesítése](question-bank.md) rögzíti a döntéseket. Az automatizált teszt a darabszámokat, az audit hivatkozásait és a szövegek egyezését ellenőrzi. A többségi válaszok valós gyakoriságáról nincs osztálytermi mérés.

## Böngészős regresszió

A rendelkezésre álló Playwrightot és a rendszer Chromiumát használtuk, helyi indítási beállítással. Új függőséget nem telepítettünk. A telefonos böngészőtesztekhez a helyi tesztszerver ideiglenes változata a `public/telefon` fájljait szolgálta ki, és az RPC-hívásokat a `demo/engine.js` memóriamotorjának adta át. A böngészőtesztek ezen a felületen a klienst ellenőrzik. A végleges szövegfinomítások és a Q163 azonosító helyreállítása után a fenti bank-, audit- és választóteszteket ismét lefuttattuk.

| Teszt | Eredmény és hatókör |
|---|---|
| `tanterem/test.py` | Sikeres. Elszigetelt keret, asztali és mobilméret, helyi mentés, saját kérdések, moderálás és pontozás. |
| `tests/e2e.py` | Sikeres helyi szimuláció tanári, kivetítő- és diáknézettel. |
| `tests/e2e_own.py` | Sikeres helyi szimuláció saját kérdések beírásával, újratöltéssel és váltással. |
| `tests/tv_show.py` | Sikeres helyi szimuláció 9, 12, 30 és 40 játékossal. |
| `python3 demo/build.py` | Sikeres. A demó továbbra is 60, előre megadott válaszokkal ellátott mintakérdést használ. |
| `demo/test_demo.py`, `demo/test_moderation.py`, `demo/test_newq.py`, `demo/test_own.py` | Mind a négy sikeres. |
| `demo/test_count.py` | Sikeres 4, 6, 10, 30 és 39 szimulált diákkal, 1280 és 390 képpontos szélességen. |

Az első futásokban a régi menüpontszámot váró ellenőrzést és a helyi tesztkiszolgáló hibakezelését javítani kellett. A hosszú teszteket az első időkorlát után újraindítottuk. A táblázat a befejezett ismétlések eredményét mutatja.

## Nem ellenőrzött terület

A `tests/api.test.js` és a `tests/parity.test.js` futtatásához szükséges PostgreSQL 16 és Node `pg` modul hiányzott. Ezek a tesztek nem futottak le. Az SQL-jogosultságok, a szerveroldali párhuzamosság, az SQL és a memóriamotor egyezése, valamint az éles telefonos kapcsolat ellenőrizetlen maradt. A szerveroldali kód nem változott.
