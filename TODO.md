HETI 2. jakson loputtua: MA_72 lisää aiheeksi monikulmiot osa 2, puuttuu kokonaan!

1. OPSin mukaiset kriteerit sivustolle ja oppituntien linkitys
a) jokaiselle tunnille OPH:n mukaiset kriteerit (erityisesti arvosanan 5 ns. minimikriteerit selkeästi näkyviin)
b) sijainti oppitunnin lopussa


2. Latex-puolelle:
a) Yhteiset tyylipaketit ja pohjat (Pohjat/):
    Pohjakansiossa Pohjat/POHJA.tex on hyvä runko. Jos huomaat toistavasi samoja \usepackage-määrittelyjä ja geometrioita eri kokeissa, voisimme tehdä pienen oman tyylitiedoston (esim. rauh-koe.sty), jota kaikki kurssit voivat hyödyntää \usepackage{rauh-koe} -komennolla.


3. Tulostus ja oppilaan työkalut:
a) Tulostustyylit (@media print):
    - Erityisesti sijaisohjeille (/sijaiselle) ja oppitunneille siisti paperi- ja PDF-tulostus ilman navigaatiopalkkeja tai taustavärejä.
b) Tehtävien vinkit ja tarkistusvastaukset:
    - Haastavampiin syventäviin tehtäviin avattavat vinkit (<details>/<summary>) itsenäisen opiskelun tueksi.
c) Oppilaan edistymisen seuranta (paikallinen):
    - Mahdollisuus merkitä tunti tai tehtävät käydyksi ilman kirjautumista (tallentuu selaimen localStorageen).


4. Tekninen laatu ja ylläpidettävyys:
a) Täysi offline-tuki (Service Worker sw.js):
    - Asennettava PWA, joka toimii luotettavasti vaikka koulun Wi-Fi pätkisi.
