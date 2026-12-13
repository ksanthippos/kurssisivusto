# Antigravity Workspace Guidelines

Tämä ohjeistus koskee tekoälyavustajaa (Antigravity) tässä työtilassa (`kurssisivusto`, `latex` ja muut työtilan projektit).

## Automaattinen Git Commit ja Push (Tekoälyn tekemät muutokset)

Aina kun tekoäly (Antigravity) tekee tai muokkaa tiedostoja käyttäjän pyynnöstä ja tehtävä on suoritettu ja validoitu:
1. **Tarkistus ja siisteys:**
   - Varmista, että muutokset toimivat ja kääntyvät virheettömästi (esim. LaTeX-tiedostot kääntyvät PDF:ksi ilman virheitä tai ylilyöntejä, JSON-tiedostot ovat syntaksiltaan oikein).
   - Älä lisää gitin seurantaan tarpeettomia väliaikaistiedostoja.
2. **Automaattinen commit:**
   - Lisää kyseisen tehtävän muuttuneet tiedostot: `git add <tiedostot>`
   - Tee commit kuvaavalla, selkeällä suomenkielisellä viestillä: `git commit -m "..."`
3. **Automaattinen push:**
   - Pushaa muutokset heti GitHubiin: `git push origin main` (tai aktiiviseen haaraan).
   - Kerro vastauksessasi käyttäjälle lyhyesti, että muutokset on commitoitu ja pushattu GitHubiin.

## Käyttäjän omat muokkaukset
- Jos käyttäjä muokkaa tiedostoja itse, tekoäly ei koske niihin eikä tee niille automaattisia committeja tai pusheja. Käyttäjä hoitaa omat muokkauksensa manuaalisesti.

## Turvallisuus ja koetiedostot
- Koetiedostoja (`*_koe_*`, `*/koe/*`) ei koskaan synkronoida tai kopioida julkiselle kurssisivustolle.

## Jakson aikataulut (`src/data/schedules.json`) – ohjemuistio

### Tiedoston arkistointi jakson vaihtuessa
- Sivusto lukee ajantasaiset ryhmäaikataulut ainoastaan polusta `src/data/schedules.json` (vastaavasti lukujärjestys polusta `src/data/lukujarjestys.json` ja rästikoe-/tukiopetustilaisuudet polusta `src/data/extra_sessions.json`).
- Edellisen jakson aikataulun voi arkistoida turvallisesti nimeämällä sen uudelleen (esim. `src/data/schedules_jakso2.json` tai kansioon `src/data/arkisto/`) ja tuomalla uuden jakson tiedoston nimellä `src/data/schedules.json`.
- **Huomio:** `scripts/check_json.py` tarkistaa Git-commiteissa kaikkien repossa olevien `.json`-tiedostojen syntaksin, joten myös arkistoitujen `.json`-tiedostojen tulee olla syntaksiltaan ehjiä.

### Rakenne ja vaaditut parametrit
1. **Kurssitaso:** Juuriobjektin avaimet ovat kurssikoodeja (`"FY_71"`, `"FY_91"`, `"MA_72"`, `"MA_81"`, `"MA_92"`, `"VMA_01"` jne.). Kurssit, joilla ei ole ryhmiä käynnissä olevassa jaksossa, merkitään `{ "groups": {} }`.
2. **Ryhmätaso (`groups`):** Kunkin opetusryhmän avain on muodossa `"<KURSSI>.<RYHMÄ>"` (esim. `"FY_91.3"`, `"MA_72.1"`). Kurssikoodi parsitaan pisteen avulla, joten pääteosia saa olla vain yksi. Jokaiselle ryhmälle määritellään:
   - `"startDate"`: `"YYYY-MM-DD"` – jakson alkupäivä.
   - `"endDate"`: `"YYYY-MM-DD"` – jakson loppupäivä.
   - `"weekdays"`: kokonaislukutaulukko JavaScriptin `getDay()`-numeroinnilla (**`1` = ma, `2` = ti, `3` = ke, `4` = to, `5` = pe**). Esim. `[1, 3]` = ma ja ke.
   - `"exceptions"`: poikkeuspäivien taulukko (ei kasvata oppituntien juoksevaa numeroa).
   - `"continuations"` *(tai `"jatkotunnit"`)*: jatkotuntien taulukko (jatkaa edellistä oppituntia kasvattamatta tuntinumeroa).
   - `"removals"` *(valinnainen)*: väliin jätettävien oppituntien taulukko.

### Poikkeustuntityypit ja objektien kentät
- **`exceptions`** – kentät: `"date"` (`"YYYY-MM-DD"`), `"type"`, `"description"`:
  - **Kokeet:** jos `"type"` tai `"description"` sisältää sanan `koe` (kirjainkoosta riippumatta), ilmoitus ohjautuu kotinäkymässä automaattisesti **Kokeet tällä viikolla** -laatikkoon (oranssi korostus) ja näkyy tarvittaessa `"Seuraava tiedossa oleva koe"` -nostona. Suositeltu nimi: `"*** KOE ***"`.
  - **Muu poikkeusohjelma:** kaikki muut `"type"`-arvot ohjautuvat kotinäkymässä **Muu poikkeusohjelma** -laatikkoon ja ryhmäaikatauluun `"Poikkeusohjelmaa"`-korttina. Vakiotyyppejä ovat mm. `"KURSSIN ALOITUS"`, `"KERTAUS"`, `"ARVIOINTIKESKUSTELUT"` (tai `osa 1` / `osa 2`), `"TET-HARJOITTELU"`, `"KIRJAMESSUT"`, `"ITSENÄISYYSJUHLA"`, `"JOULUJUHLA"` ja `"Kurssin lopetus"`.
  - *(Jos `"date"` osuu ryhmän normaalin `weekdays`-listan ulkopuolelle, se näytetään silti ryhmän aikataulussa.)*
- **`continuations`** – pakollinen: `"date"` (`"YYYY-MM-DD"`). Valinnaiset: `"title"` (muuten `<edellinen aihe> – jatkotunti`), `"description"`, `"tasks"` (merkkijono tai merkkijonotaulukko). Näkyy kotinäkymässä **Muu poikkeusohjelma** -laatikossa tunnisteella `🔁 JATKOTUNTI`.
- **`removals`** – pakollinen: `"lesson"` (ohitettavan oppitunnin numero kurssin JSON:ssa, esim. `10`). Valinnaiset: `"title"`, `"description"`. Hyppää tuntinumeron yli suoraan seuraavaan tuntiin.
- **Rästikokeet ja tukiopetus (`extra_sessions.json`):** pidetään erillään ryhmäaikatauluista tiedostossa `src/data/extra_sessions.json` (`"sessions"`-taulukko: `"date"`, `"type"`: `"rästikoe"` | `"tukiopetus"`, `"time"`, `"room"`, `"description"`).
