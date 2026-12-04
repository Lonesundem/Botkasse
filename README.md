<div align="center">

# Botkasse

**Hold styr på bøtene i vennegjengen, laget eller kollektivet.**

Hvem kom for sent? Hvem glemte bursdagen? Hvem skylder mest? Botkassa vet.

### [Prøv appen her](https://lonesundem.github.io/Botkasse/)

![Skjermbilder av Botkasse](docs/skjermbilder.png)

</div>

## Funksjoner

- **Gi bøter** med paragraf, begrunnelse og dato
- **Marker som betalt** og se hvor mye som ligger i kassa
- **Kroner eller antall**: tell bøter i kroner (20 kr) eller i antall bøter (1, 2, 3 …)
- **Toppliste** med pall og krone til den som har fått mest i bøter
- **Eget lovverk**: legg til, endre og slett paragrafer med beløp
- **Angre**: slettet noe ved en feil? Trykk «Angre»
- **Fire fargetemaer**: blå, rosa, grønn og lilla
- **Eksport og import** av all data som JSON, til sikkerhetskopi eller for å flytte botkassa til en annen enhet
- Laget for mobil, men fungerer like bra på PC

## Bruk denne som mal

Botkassen er laget for å kunne gjenbrukes. Lag din egen kopi på to minutter:

1. Trykk **Use this template** eller **Fork** øverst på denne siden.
2. Gå til **Settings → Pages** i din kopi, velg **Deploy from a branch** og branchen `main`, og trykk **Save**.
3. Etter et minutt eller to ligger appen på `https://<brukernavnet-ditt>.github.io/Botkasse/`.

Første gang du åpner appen, velger du navn på gjengen og legger inn medlemmene. Du kan også trykke **«Prøv med eksempeldata»** for å se hvordan den ser ut med innhold.

Vil du endre standardreglene, endrer du `STANDARD_REGLER` øverst i `app.js`.

## Teknologi

Appen er ren **HTML, CSS og JavaScript**, uten rammeverk, byggesteg eller avhengigheter.

| Fil | Hva den gjør |
|---|---|
| `index.html` | Selve siden og bunnmenyen |
| `style.css` | Utseende og de fire fargetemaene (CSS-variabler) |
| `app.js` | All logikk: bøter, toppliste, lovverk, lagring og angre |

Data lagres i nettleserens `localStorage`. Det betyr:

- Ingen server, ingen innlogging og ingen kostnad
- Dataene forlater aldri enheten din
- Hver enhet har sin egen botkasse. Bruk eksport og import for å flytte data mellom enheter

All tekst fra brukeren blir escapet før den settes inn i siden, så navn som `<script>` ikke kan kjøre kode (XSS).

## Sikkerhet og personvern

### Hvor lagres dataene?

Botkasse har **ingen server og ingen database i skyen**. Alt lagres i nettleserens [`localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage), en liten lagringsplass som hører til nettstedet (`lonesundem.github.io`) og ligger lokalt på enheten.

Det som lagres er gjengens navn, medlemmer, paragrafer og bøter, med beløp, begrunnelse, dato og om boten er betalt. Ingen passord, e-postadresser eller andre personopplysninger samles inn.

Nettleserens *same-origin policy* gjør at andre nettsider ikke kan lese denne lagringen.

### Tiltak i koden

| Trussel | Tiltak |
|---|---|
| **XSS** – noen skriver `<script>` eller HTML i et navn eller en begrunnelse | All tekst blir escapet med `esc()` før den settes inn i siden |
| **Manipulert importfil** – en JSON-fil med skadelig innhold | `sanitize()` sjekker alle felt: bare kjente felt med riktig type og lengde blir med, ID-er må matche `^[a-z0-9]{1,20}$`, beløp må være heltall, og filer over 2 MB avvises |
| **Tredjepartskode og sporing** | Ingen eksterne skript, fonter, analyseverktøy eller cookies. Appen laster bare sine egne filer |
| **Innsprøytet kode** | En *Content Security Policy* (`script-src 'self'`, `connect-src 'none'`) gjør at bare appens egne skript kan kjøre, og at appen ikke kan sende data noe sted |
| **Avlytting** | GitHub Pages leverer siden over HTTPS |

Jeg testet dette ved å importere en fil med XSS-angrep i navn og ID-er. Ingen kode ble kjørt, og den ugyldige dataen ble forkastet.

### Begrensninger

- Dataene er **ikke kryptert** i nettleseren. Alle med tilgang til enheten, eller utviklerverktøyene i nettleseren, kan lese og endre dem.
- Nettleserutvidelser med vide tillatelser kan i teorien lese siden.
- Hvis du tømmer nettleserdataene, forsvinner botkassa. Ta jevnlig sikkerhetskopi med **Eksporter**.
- Appen er laget for moro mellom venner og passer ikke til sensitive opplysninger.

### Hvis botkassa skulle deles på nett

En felles botkasse for hele gjengen ville krevd en server. Da måtte man i tillegg hatt:

- innlogging (autentisering) og tilgangsstyring på serveren, for eksempel at bare botsjefen kan markere bøter som betalt
- validering av all data på serveren, ikke bare i nettleseren
- kryptering av dataene i databasen, beskyttelse mot spam (rate limiting) og logging

### Python-versjonen

- Alle SQL-spørringer bruker **parametre** (`?`), så input aldri blir tolket som SQL. Det beskytter mot **SQL-injeksjon**.
- Databasen har `CHECK`-regler (beløp må være over 0) og fremmednøkler.
- `.gitignore` sørger for at databasefila (`*.db`) med ekte bøter aldri blir lastet opp til GitHub.


## Videre ideer

- [ ] Delt botkasse for hele gjengen, med en database i skyen
- [ ] Bildebevis på bøter
- [ ] Mulighet for den som får boten til å skrive forsvar
- [ ] «Månedens synder»-oppsummering
- [ ] Eksport til Excel/CSV

## Om prosjektet

Botkasse er et hobbyprosjekt jeg bruker for å lære webutvikling og sikkerhet ved siden av studiet i digital infrastruktur og cybersikkerhet ved NTNU. Første versjon er laget med hjelp av Claude (AI). Videre utvikling gjør jeg selv.

## Lisens

[MIT](LICENSE). Bruk, kopier og endre som du vil.

<div align="center"><sub>Laget av <a href="https://github.com/Lonesundem">Lone Sundem-Eriksen</a> 💙</sub></div>
