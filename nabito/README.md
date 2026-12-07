# Nabito

Webová aplikace na proplácení domácího nabíjení služebních elektroaut.
Spočítá náhradu podle vyhlášky o cestovních náhradách a připraví výkaz pro účetní.

Tohle je zkušební verze (MVP). Běží jako statický web na GitHub Pages a data ukládá jen v prohlížeči uživatele.

## Co obsahuje

- `index.html` – úvodní stránka s kalkulačkou náhrady, ceníkem a formulářem pro zájemce
- `app.html` – aplikace: auta a řidiči, měsíční záznamy nabíjení, import CSV z wallboxu, výkaz (PDF přes tisk, CSV), záloha dat
- `assets/config.js` – sazby podle roku, e-mail a adresa formuláře pro zájemce
- `ukazka-import.csv` – ukázkový export z wallboxu

## Jak upravit sazbu na nový rok

V `assets/config.js` doplň do `rates` nový řádek, např. `2027: 7.40`.

## Jak dostávat žádosti zájemců

V `assets/config.js` vyplň `contactEmail` (otevře se e-mail) nebo `formEndpoint` (např. Formspree, žádost přijde e-mailem automaticky).

## Výpočet

Náhrada = nabité kWh × sazba z vyhlášky × proplácený podíl (pracovní km / celkové km).
Odečet soukromých jízd jde v Nastavení vypnout. Postup si ověřte s daňovým poradcem.

## Další kroky

1. Účty firem a ukládání dat na serveru (např. Supabase)
2. Platby přes Stripe
3. Napojení na cloudy wallboxů a auta
4. Export do Pohody a Money
