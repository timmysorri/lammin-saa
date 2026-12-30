# Lammin sääobservatorio

Paikallinen, riippumaton säätilastopalvelu. Päivittäinen seuranta 1.1.2026 alkaen; historialliset päiväkohtaiset vertailuarvot 1.7.1963–31.12.2025. Sääasema Hämeenlinna Lammi Pappila (FMISID 101154).

## Julkaisu ja päivitys

GitHub Pagesin lähde: GitHub Actions (Settings → Pages → Build and deployment → Source). Workflow `.github/workflows/weather.yml` hakee FMI:n vuorokausitietoja kahdesti päivässä (06:17 ja 09:17 UTC), tallentaa päivitykset ja julkaisee sivun. Ajastuksen voi käynnistää myös käsin Actions-välilehdeltä (`Run workflow`). Rajapintavirheestä jää lokimerkintä, eikä epäonnistunut haku korvaa jo tallennettuja havaintoja. Ajastuksen kellonaika ei ole täsmällinen palvelulupaus.

Paikallinen esikatselu: `python3 -m http.server 8000 -d site`. Päivitys: `python3 scripts/update.py`.

## Aineisto

- `site/data/baseline.json`: kiinteä 366 kalenteripäivän vertailutilasto; kylmin ja lämpimin vuorokausikeskiarvo, ennätysvuodet (kaikki tasatulokset), keskiarvo ja havaintomäärä.
- `site/data/observations.json`: päiväkohtaiset havaintoarvot vuodesta 2026 alkaen.
- Lähde: Ilmatieteen laitoksen avoin data, sääasemahavainnot (https://www.ilmatieteenlaitos.fi/avoin-data). Lisenssi CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/deed.fi). Aineistosta on laskettu kalenteripäivien tilastoja; lähteen puuttuvia mittauksia ei korvata.
- Sääennustekilpailu: ensimmäinen havaintopäivä 28.12.2026. Ennusteiden arkistointi ja pisteytys eivät vielä ole käytössä.
