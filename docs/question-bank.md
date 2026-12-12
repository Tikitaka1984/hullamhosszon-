# Egy hullámhosszon! – Kérdésbank 2.0

A kiinduló `main` ág (`7389b81`) 349 kérdést tartalmazott 23 kategóriában. A végleges bankban 500 kérdés szerepel 18 kategóriában. Az első 14 kategóriából 430 kérdés sorsolható általános módban. Az utolsó négyből 70 csak külön kiválasztással érhető el.

| Kategória | Változatlan szöveg | Átírt szöveg | Új ID | Összesen |
|---|---:|---:|---:|---:|
| Iskolai élet | 21 | 3 | 26 | **50** |
| Hétköznapi helyzetek | 21 | 6 | 23 | **50** |
| Humor és kínos helyzetek | 11 | 9 | 20 | **40** |
| Ételek és italok | 16 | 9 | 5 | **30** |
| Generációs kérdések | 1 | 0 | 29 | **30** |
| Digitális világ és AI | 12 | 9 | 9 | **30** |
| Lehetetlen döntések – A vagy B | 0 | 9 | 31 | **40** |
| Választós – A, B vagy C | 0 | 10 | 20 | **30** |
| Gyors asszociációk | 14 | 2 | 14 | **30** |
| Számos kérdések | 0 | 8 | 12 | **20** |
| Film és popkultúra | 4 | 2 | 14 | **20** |
| Sport és szabadidő | 11 | 5 | 4 | **20** |
| Utazás és földrajz | 15 | 4 | 1 | **20** |
| Magyarország és történelem | 11 | 1 | 8 | **20** |
| Harry Potter | 13 | 2 | 0 | **15** |
| Marvel | 13 | 2 | 0 | **15** |
| Karácsony | 9 | 1 | 10 | **20** |
| Évszakok és ünnepek | 5 | 3 | 12 | **20** |
| **Összesen** | **177** | **85** | **238** | **500** |

## Hogyan olvasható az audit?

A [CSV](question-audit.csv) minden régi kérdéshez egyetlen döntést rendel. A példatippek szerkesztői becslések, nem diákoktól gyűjtött adatok. Nem kerülnek a játékba, és nem befolyásolják a pontozást.

| Státusz | Darab | Jelentés |
|---|---:|---|
| KEEP | 137 | Azonos szöveg és azonosító, szükség esetén új kategória |
| EDIT | 77 | Pontosítás, szűkítés vagy egységesített válaszforma |
| SPECIAL | 48 | Megmaradó tematikus tétel, ebből 40 változatlan és 8 szerkesztett |
| MERGE | 26 | A végleges ID mutatja, melyik kérdés maradt játékban |
| REPLACE | 61 | A régi azonosító kikerült, a pótlás külön új azonosítót kapott |

262 eredeti tétel maradt saját azonosítóval. A 238 új azonosító közül 61 cserét, további 177 bővítést jelöl. A Q343 továbbra is hiányzik. A 350 fölötti azonosítók a tároló előzményeiben nem szerepeltek.

## A tartalmi átfedések kezelése

A szerkesztésnél a várható válaszokat és a döntési helyzetet is összevetettük. A Q002 és a Q294 esetében a tolltartó ad pontosabb keretet. A Q045, Q218 és Q273 közül a házimunka eltörléséről szóló maradt. A Q081 és Q281 ellentétes jelzője ugyanazt az állatos lakótárspoént hívta elő. A Q335 és Q202 közül egyetlen úti célpár maradt.

A Q010 az otthon felejtett tanfelszerelések gyakoriságát kérdezi, a Q047 a legkellemetlenebb hiányt. A Q275 kikerült. A Q022 népszerű pizzafeltétet kér, a Q350 szokatlan magyar ételt. A Q027 beolvadt az utóbbiba. A generációs kérdések közös kulturális tapasztalatokra építenek, családi beszámoló nélkül.

A 21 külön jelzett tételt lecseréltük. A Q185 kitalált neve helyett a Q469 ismert főzeléknevekkel játszik. A Q229 helyett a Q534 azt kérdezi, hány próbálkozás kell egy jó csoportképhez. Valós osztálytermi válaszeloszlásokat ebben a körben nem mértünk.
