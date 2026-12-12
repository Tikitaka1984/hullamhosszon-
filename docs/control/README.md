# Egy hullámhosszon! 2.1 – Teacher Game Control

A kiinduló állapot a `main` ág `7389b81` commitja. A két kiadás ugyanazt a beállítófelületet és ugyanazt a határérték-értelmezőt használja. A szerver a kiválasztott módot külön ellenőrzi. Nem volt adatbázis-módosítás vagy éles telepítés.

[Használat és a Supabase-migráció lépései](../../README.md#frissítés-20-ról-21-re) · [SQL-migráció](../../supabase/teacher-control-2.1.sql)

## Képernyőképek

A Playwright a tanári felületen a 15 körös, 8 pontos indítást rögzítette. A kivetítőképeken három érvényes kör után módosultak az aktív határok. A negyedik kérdésre hat játékosból négyen már válaszoltak.

![Tantermi beállítások](tanari-beallitas.jpg)

| Körszám | Pontszám |
|---|---|
| [![Körszám szerinti játék](rounds.jpg)](rounds.jpg) | [![Ponthatáros játék](points.jpg)](points.jpg) |

![Kombinált játék, két előrehaladási sávval](combined.jpg)

## Ellenőrzések

A tesztek Node 24, Python, Playwright és a gépen elérhető Chromium használatával futottak. A Playwright indításakor a rendszer Chromiumát adtuk meg. A telefonos böngészőtesztekhez a helyi kiszolgáló a közzétett telefonos fájlokat használta, az RPC-hívásokat a projekt memóriamotorja szolgálta ki. Az éles Supabase-kapcsolatot ezek a próbák nem ellenőrzik.

| Ellenőrzés | Eredmény |
|---|---|
| `node tests/control.test.js` | Sikeres JS-futtatás. 1, 5, 10, 15, 25, 50 kör és 1, 5, 8, 12, 20, 30 pont. A formátumellenőrzés mind az 1500 kombinációt elfogadta. |
| Lezárás | Sikeres. Pontlimit, körlimit, egyidejű teljesülés pontelsőséggel, holtverseny, bárány, érvénytelen és kihagyott kör, kétszeri jóváhagyás, indítás lezárás után. |
| Tanári jogosultság és módosítás | Sikeres a memóriamotorban. Érvénytelen határ, módváltás, hibás fázis, korábbi állapot, diák- és kivetítőtoken elutasítva. Két ütköző mentésből egy érvényesült. A játékosállapot és a pontok megmaradtak. |
| Mentés | Sikeres. A 2.0-s motorral külön létrehozott `classic`, `r5` és `r10` mentéseket az új motor betöltötte, és a megkezdett fordulót pontozta. |
| `tests/control_ui.py` | Sikeres. Offline újratöltés, gyorsgombok, léptetés, tört érték elutasítása, elérhetetlen ponthatár jelzése, utolsó kör, kategóriakészlet, módosítás, újratöltés, mobilnézet és három kivetítőkép. |
| `tanterem/test.py` | Sikeres 1366 képpontos elkülönített keretben, 1366 és 390 képpontos önálló nézetben. |
| `tests/e2e.py`, `tests/e2e_own.py` | Sikeres helyi játék és sajátkérdés-kezelés. |
| `tests/tv_show.py` | Sikeres offline indítás és 9, 12, 30, 40 játékosos helyi szimuláció. |
| Régi módok | 60 azonos, véletlenszerű 2.0-s és 2.1-es JS-játék 773 fordulójában egyeztek a tanári állapotok az új éllovasmező és a részletesebb lezárási ok kivételével. |
| Demó | A `demo/test_demo.py`, `demo/test_count.py`, `demo/test_newq.py` és `demo/test_own.py` sikeres. A létszámpróba 4, 6, 10, 30 és 39 szimulált diákkal futott 1280 és 390 képponton. |
| `demo/test_moderation.py` | 1280 és 390 képponton sikeres. Mobilméretben a Visszaállít gomb kétszer nem stabilizálódott az újrarajzolás után. A teszt most előbb félreviszi az egérmutatót, majd változatlan kattintással és ellenőrzésekkel folytatódik. |
| Build | A tantermi HTML és a `public/index.html` bájtra egyezik. A `web/` és a `public/telefon/` tartalma azonos. A kérdésbank mindkét példánya változatlan a kiinduló ághoz képest. |

## SQL és ismert korlátok

A migráció hat függvényének szövege egyezik a friss telepítéshez adott SQL megfelelő részével. A PostgreSQL futtatókörnyezet és a Node `pg` modul hiányzott. A `tests/api.test.js` és a `tests/parity.test.js` modulbetöltéskor leállt. A migráció első és ismételt futása, az adatbázis-jogosultságok, a tényleges párhuzamos tranzakciók és a két motor futásidejű egyezése még ellenőrizendő. Éles adatbázison egyik tesztet se indítsa el.

A README-ben leírt elkülönített helyi SQL-tesztszerver mellett az alábbi parancsokkal ellenőrizhető az egyezés. A `CONTROL_SQL=1` kapcsoló ugyanazokat a játékmeneteket futtatja a helyi RPC-végpontokon és a JS-motorban, majd összehasonlítja az állapotokat.

```sh
PGHOST=/tmp PGPORT=5499 node tests/api.test.js
PGHOST=/tmp PGPORT=5499 node tests/parity.test.js
CONTROL_SQL=1 node tests/control.test.js
python3 tests/control_ui.py /tmp/control
```

A tantermi változatban a tanári jogosultság az egyetlen játékvezetői eszközhöz kötődik. A tárolás letiltása esetén a frissítés utáni helyreállítás nem garantált. A telefonos kiadáshoz a migrációt a webes fájlok frissítése előtt kell alkalmazni.
