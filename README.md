<div align="center">

# 💸 Botkasse

**Hold styr på bøtene i vennegjengen, laget eller kollektivet.**

Hvem kom for sent? Hvem glemte bursdagen? Hvem skylder mest? Botkassa vet.

### [👉 Prøv appen her](https://lonesundem.github.io/Botkasse/)

![Skjermbilder av Botkasse](docs/skjermbilder.png)

</div>

## ✨ Funksjoner

- 💸 **Gi bøter** med paragraf, begrunnelse og dato
- 💰 **Marker som betalt** og se hvor mye som ligger i kassa
- 🏆 **Toppliste** med pall og 👑 til den som har fått mest i bøter
- 📜 **Eget lovverk**: legg til, endre og slett paragrafer med beløp
- ↩️ **Angre**: slettet noe ved en feil? Trykk «Angre»
- 🎨 **Fire fargetemaer**: blå, rosa, grønn og lilla
- 💾 **Eksport og import** av all data som JSON, til sikkerhetskopi eller for å flytte botkassa til en annen enhet
- 📱 Laget for mobil, men fungerer like bra på PC

## 🚀 Bruk den som mal

Botkasse er laget for å kunne gjenbrukes. Lag din egen kopi på to minutter:

1. Trykk **Use this template** eller **Fork** øverst på denne siden.
2. Gå til **Settings → Pages** i din kopi, velg **Deploy from a branch** og branchen `main`, og trykk **Save**.
3. Etter et minutt eller to ligger appen på `https://<brukernavnet-ditt>.github.io/Botkasse/`.

Første gang du åpner appen, velger du navn på gjengen og legger inn medlemmene. Du kan også trykke **«Prøv med eksempeldata»** for å se hvordan den ser ut med innhold.

Vil du endre standardreglene, endrer du `STANDARD_REGLER` øverst i `app.js`.

## 🛠️ Teknologi

Appen er ren **HTML, CSS og JavaScript**, uten rammeverk, byggesteg eller avhengigheter.

| Fil | Hva den gjør |
|---|---|
| `index.html` | Selve siden og bunnmenyen |
| `style.css` | Utseende og de fire fargetemaene (CSS-variabler) |
| `app.js` | All logikk: bøter, toppliste, lovverk, lagring og angre |

Data lagres i nettleserens `localStorage`. Det betyr:

- ✅ Ingen server, ingen innlogging og ingen kostnad
- ✅ Dataene forlater aldri enheten din
- ⚠️ Hver enhet har sin egen botkasse. Bruk eksport og import for å flytte data mellom enheter

All tekst fra brukeren blir escapet før den settes inn i siden, så navn som `<script>` ikke kan kjøre kode (XSS).

## 🐍 Bonus: kommandolinjeversjon i Python

I mappa [`python/`](python/) ligger en versjon som kjøres i terminalen og lagrer i en **SQLite**-database:

```bash
cd python
python botkasse.py init --regler regler.eksempel.json
python botkasse.py medlem legg-til Ola
python botkasse.py bot gi Ola "For sent" -k "45 minutter!"
python botkasse.py status
```

```text
#  Navn              Bøter       Sum    Betalt   Skylder
--------------------------------------------------------
1  Emil                  1     30 kr      0 kr     30 kr 👑
2  Ola                   2     25 kr      0 kr     25 kr
3  Kari                  1     50 kr     50 kr      0 kr
```

Den har fire tabeller: `members`, `rules`, `fines` og `payments`. Hvor mye hver person skylder regnes ut med SQL. Testene kjøres med `python -m unittest discover -s tests`.

## 🗺️ Videre ideer

- [ ] Delt botkasse for hele gjengen, med en database i skyen
- [ ] Bildebevis på bøter
- [ ] Mulighet for den som får boten til å skrive forsvar
- [ ] «Månedens synder»-oppsummering
- [ ] Eksport til Excel/CSV

## 📄 Lisens

[MIT](LICENSE). Bruk, kopier og endre som du vil.

<div align="center"><sub>Laget av <a href="https://github.com/Lonesundem">Lone Sundem-Eriksen</a> 💙</sub></div>
