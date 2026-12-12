# Egy hullámhosszon! 2.2 – A kérdésbank mérlege

A [349 soros auditnapló](question-audit.csv) a 2.1-es kiadás minden kérdéséhez megadja az eredeti szöveget, a döntést, az indokot, a végleges azonosítót, kategóriát és szöveget. A két tipp annak szemléltetésére szolgál, hogyan válaszolhatnak különböző játékosok egy-egy rövid szóval, számmal vagy betűvel. A játékban a csoport válaszai döntik el, melyik a többségi tipp. A példák szerkesztői becslések, osztálytermi mérés nem történt.

## Mi lett a 349 kérdéssel?

| Döntés | Darab | Az eredeti azonosító sorsa |
|---|---:|---|
| KEEP | 116 | Azonos szöveggel megmaradt az általános készletben. |
| EDIT | 79 | Az alapötlet megmaradt, pontosabb lett a kérdés vagy a válaszkérés. |
| SPECIAL | 44 | Különkiadásba került. 22 szöveg változatlan, 22 javított. |
| REPLACE | 84 | Kikerült. A helyére új kérdés érkezett új azonosítóval. |
| MERGE | 26 | Kikerült. A CSV a megmaradt, azonos témájú kérdésre mutat. |
| **Összesen** | **349** | **239 azonosító megmaradt, 110 kikerült.** |

A végleges állományban **138 változatlan és 101 javított kérdés** őrzi eredeti azonosítóját. A **261 új kérdésből** 84 közvetlen csere, 177 további bővítés. A 110 kivezetett tétellel számolva a nettó növekedés 151. A Q343 továbbra is hiányzik. A kategóriaváltás önmagában nem számít szövegjavításnak.

## A végleges 500 kérdés megoszlása

| Kategória | Változatlan | Javított | Új | Összesen | Sorsolás |
|---|---:|---:|---:|---:|---|
| Iskolai élet | 16 | 8 | 26 | 50 | általános |
| Hétköznapi helyzetek | 17 | 8 | 25 | 50 | általános |
| Humor és kínos helyzetek | 7 | 6 | 27 | 40 | általános |
| Ételek és italok | 14 | 9 | 7 | 30 | általános |
| Generációs kérdések | 1 | 0 | 29 | 30 | általános |
| Digitális világ és AI | 9 | 10 | 11 | 30 | általános |
| Lehetetlen döntések – A vagy B | 0 | 9 | 31 | 40 | általános |
| Választós – A, B vagy C | 0 | 10 | 20 | 30 | általános |
| Gyors asszociációk | 13 | 3 | 14 | 30 | általános |
| Számos kérdések | 0 | 8 | 12 | 20 | általános |
| Film és popkultúra | 4 | 1 | 15 | 20 | általános |
| Sport és szabadidő | 10 | 2 | 8 | 20 | általános |
| Utazás és földrajz | 15 | 3 | 2 | 20 | általános |
| Magyarország és történelem | 10 | 2 | 8 | 20 | általános |
| Harry Potter | 4 | 11 | 0 | 15 | külön választva |
| Marvel | 4 | 9 | 2 | 15 | külön választva |
| Karácsony | 9 | 0 | 11 | 20 | külön választva |
| Évszakok és ünnepek | 5 | 2 | 13 | 20 | külön választva |
| **Összesen** | **138** | **101** | **261** | **500** | **430 általános, 70 külön** |

## Szerkesztői döntések

A 21 kiemelt tétel mindegyikét új kérdés váltotta fel. A CSV-ben az eredeti azonosító alapján kereshetők.

Q007, Q018, Q079, Q100, Q103, Q107, Q110, Q112, Q118, Q132, Q159, Q179, Q184, Q185, Q186, Q187, Q189, Q194, Q195, Q199 és Q229.

A Q100 helyén a Q452 egy félreértett integetést idéz fel. A játékos egyetlen mozdulattal mentené a helyzetet, például a haját vagy a szemüvegét igazítaná meg. A Q229 helyén a Q534 azt kérdezi, hány képet készítenének egy jó csoportfotó kedvéért. A közös helyzet szűkíti a tippek körét, a becsléshez mindenki a saját tapasztalatát használhatja.

Az átfedéseknél a várható válaszokat is összevetettük. A Q010 a gyakran otthon hagyott tanszerre, a Q047 a koncert napján hiányzó személyes tárgyra kérdez rá. A tágabb Q275 önállóan kiesett. A büfés mintát lefedte a Q004, az állatos taxisötletet a Q289 átfogalmazásával vettük át.

| Összevont azonosítók | Megmaradt kérdés |
|---|---|
| Q137 | Q001 – Mi jut eszedbe először a pénteki utolsó óráról? |
| Q294 | Q002 – Milyen tárgy tűnik el leggyakrabban egy tolltartóból? |
| Q297 | Q004 – Melyik étel fogyna el leggyorsabban egy iskolai büfében? |
| Q155 | Q006 – Mi az első dolog, amit egy osztálykirándulásra bepakolnál? |
| Q174 | Q008 – Milyen állat lenne a legjobb iskolai kabala? |
| Q316 | Q021 – Melyik ételt ennéd három egymást követő napon? |
| Q276 | Q023 – Melyik fagylaltíz jut először eszedbe? |
| Q068 | Q044 – Mi a legjobb dolog egy esős délutánon? |
| Q275 | Q047 – Melyik személyes tárgyat lenne a legkellemetlenebb otthon felejteni egy koncert napján? |
| Q056 | Q061 – Mit csinálnál egy váratlan szabadnapon? |
| Q281 | Q081 – Melyik állat lenne a legviccesebb lakótárs? |
| Q252, Q311 | Q101 – Melyik szuperképességet választanád egy napra? |
| Q314 | Q109 – Melyik állattá változnál egy mesében? |
| Q309 | Q122 – Melyik tárgyhoz lenne hasznos egy keresőalkalmazás? |
| Q280 | Q149 – Milyen tájat fényképeznél a legszívesebben? |
| Q167 | Q161 – Melyik labdajáték jut először eszedbe? |
| Q312 | Q209 – Mit vinnél egy lakatlan szigetre? A) Kés  B) Gyufa  C) Kötél  Csak a betűt írd! |
| Q245 | Q233 – Melyik roxforti varázslat segítene a legtöbbet egy iskolai napon? |
| Q263 | Q253 – Melyik Marvel-hős lenne a legjobb osztálytárs? |
| Q045, Q218 | Q273 – Melyik házimunkát törölnéd el örökre? |
| Q085 | Q286 – Melyik állat nyerne egy táncversenyen? |
| Q305 | Q301 – Melyik alkalmazás nélkül lenne a legnehezebb egy hétig élni? |
| Q202 | Q335 – Hol pihennél? A) Tengerpart  B) Hegyvidék  Csak a betűt írd! |
| Q027 | Q350 – Melyik magyar étel lenne a legrosszabb pizzafeltét? |
