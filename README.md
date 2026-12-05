# Kroppskoden

Lucas pluggsajt inför biologiprovet: Från cell till individ (Biologi 2 kap 2), Förälskelse och fortplantning (Biologi 2 kap 4) och Sex och samliv (Naturkunskap 1b kap 8).

Statisk sajt utan byggsteg. Publiceras med GitHub Pages från grenen `main`.

- `index.html` och `assets/` är skalet: flikar, sök och hemsida.
- `chapters/<id>.html` är kapitelsidorna och `content/<id>.json` deras ordlistor, flashcards och quiz.
- Nytt kapitel: lägg till en rad i `content/chapters.json`, en sida i `chapters/` och en JSON-fil i `content/`.
- Källmaterial (bokfoton, PowerPoints) hör hemma i `_material/`, som inte laddas upp.

Lokalt: kör `python3 -m http.server` i mappen och öppna http://localhost:8000.
