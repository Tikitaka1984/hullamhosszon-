# Tesztjelentés – 2026-11-25
Környezet: helyi PostgreSQL 16 + saját tesztszerver, amely a Supabase RPC-végpontot utánozza (anon szerepkör); Chromium (Playwright).
**Valódi Supabase-projekten, nyilvános tárhelyen, fizikai telefonon, iOS Safariban és iskolai hálózaton: NEM FUTOTT.**

## API-tesztek
40 kliens helyben, teljes kör (ms): 210
PASS Pontozás 5/2/1
PASS Pontozás 4/4
PASS Pontozás 4/2/1/1
PASS Pontozás 1/1/1/1
PASS Pontozás 8 azonos
PASS Pontozás 3/1 (szabálykönyv)
PASS Pontozás 2/1/1 (szabálykönyv)
PASS Pontozás 2/2 (szabálykönyv)
PASS Bárány: megtartás több egyedinél, majd átadás
PASS 8 pont báránnyal nem nyer; 10 bárányos mellett a 8 pontos bárány nélküli nyer
PASS Holtverseny 8-nál folytatódik, egyedüli éllovas nyer
PASS A bárány leadása után a 8 pontos játékos azonnal nyerhet
PASS 5 körös mód: közös győzelem; érvénytelen kör nem számít
PASS Összevonás, szétválasztás, elrejtés; pont csak jóváhagyáskor
PASS Dupla küldés és 10 párhuzamos jóváhagyás: nincs dupla pont
PASS Titkosság: válaszadás közben más válasza egyik API-ban sem látszik
PASS Lejárt idő: késő válasz elutasítva
PASS Jogosultság: anon nem olvas táblát; diák/kivetítő token nem ad tanári jogot; rossz jelmondat és kód elutasítva
PASS 40 játékos párhuzamosan: 41. elutasítva, 40 válasz megmarad
PASS Eltávolítás és szobatörlés: minden adat törlődik
20/20 sikeres

## Böngészős teljes játék (tanár, kivetítő, 5 diák 360 px szélességen)
PASS – belépés, gépelés megőrzése, frissítés utáni visszaállás, összevonás, pontozás, bárány, 5 körös győzelem, szöveges XSS-próba, szobatörlés; oldalhiba nem volt.

A 40 klienses próba helyi gépen futott: a késleltetés nem jellemzi az éles környezetet.
