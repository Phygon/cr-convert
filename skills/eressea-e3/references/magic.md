# Magie in E3

Quelle: Magellan (gamebinding `e3a`: E3ASpecificStuff, E3AConstants).
Stand: E3-Regeln eingefroren (Spielende 11.08.2019).

## Schulen

Nur **vier** Magiegebiete — Tybied ist gestrichen:

| Schule | Charakter |
|---|---|
| `illaun` | Träume, andere Dimensionen, Vergangenheit/Zukunft |
| `gwyrrd` | Feuer, Natur, Tanz und Ritual |
| `cerddor` | Gesang, Stimme, Lieder |
| `draig` | Macht an den Grenzen der Ordnung, Drachen |

`Magiegebiet` steht im `PARTEI`-Block. Die Spruchlisten sind
neu und stehen im Wiki („Zauberliste E3“) — nicht aus dem CR
ableitbar.

## Wer Magie lernen kann

Nur die **Sekundärrassen** (Dämon, Zwerg, Elf, Troll), alle
mit `Magie` 0. Primärrassen können keine Magie lernen.
**Maximal 3 Magier pro Partei** — auch Elfen (in E2 hatten
Elfen mehr). Kein Astralraum, (noch) keine Wurmlöcher.
Regenerationsbonus/-malus von Dämonen, Elfen und Zwergen
stark abgeschwächt gegenüber E2.

## Gestrichen / ersetzt

- **Alchemie und Kräuterkunde gestrichen.** Wichtige Tränke
  kommen über magische Artefakte oder Zauber.
- **Wasser des Lebens extrem abgeschwächt.**
- Kräuter und Luxusgüter werden als **Zauberzutaten**
  (auch für Tränke) benötigt — Beschaffung über den
  Marktplatz (siehe `regions-buildings.md`).
- Vertraute sind überarbeitet (Details im Wiki, „Magie“).

## Im CR erkennen

`skills` mit `Magie` gibt das Talent, `Aura`/`Auramax` die
magische Energie, `SPRUECHE` die Spruchkenntnis,
`KAMPFZAUBER` die ausgewählten Kampfzauber mit Slot/Stufe.
Eine Einheit mit `familiarmage` ist Vertrauter des Magiers
mit dieser ID.
