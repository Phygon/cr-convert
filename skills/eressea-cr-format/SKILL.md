---
name: eressea-cr-format
description: "Understand raw Eressea computer report (.cr) text: block grammar, subblock ownership, tags, list entries, decimal ids vs base36 short codes, encodings, and the block map. Load when reading .cr files directly, writing or debugging a CR parser, or when a converter output needs explaining. This skill is format-only; for running a converter load cr-convert, for game rules load eressea-e2."
---

# Eressea CR-Format

Ein CR ist eine flache Textdatei aus Blöcken. Erste Zeile ist immer
`VERSION`. Encoding: UTF-8 (BOM oder `"UTF-8";charset` im VERSION-Block)
oder ISO-8859-15. Zeilenenden CRLF und LF kommen beide vor.
Referenz: Wiki „CR Format“ (wiki.eressea.de).

## Blöcke und Subblöcke

- Blockkopf: `NAME` gefolgt von IDs, z. B. `REGION 5 7`,
  `EINHEIT 1679581`, `KAMPFZAUBER 0`. IDs sind vorzeichenbehaftete
  32-Bit-Integer.
- **Blöcke ohne ID sind Subblöcke des letzten vorangegangenen Blocks
  mit ID.** `TALENTE`, `SPRUECHE`, `COMMANDS`, `GEGENSTAENDE`,
  `EFFECTS` gehören zur `EINHEIT` davor; `GRENZE`, `RESOURCE`,
  `PREISE`, `DURCHREISE`, `DURCHSCHIFFUNG`, `SCHEMEN` zur `REGION`
  davor — auch wenn `MESSAGE`-Blöcke dazwischen stehen.
  `KAMPFZAUBER` hat eine ID (den Slot) und gehört trotzdem zur
  `EINHEIT` davor.
- Attribute: `"Wert";Schlüssel` oder `123;Schlüssel`. Listen-Einträge
  (z. B. in `COMMANDS`, `SPRUECHE`) sind nackte `"Wert"`-Zeilen ohne
  Semikolon. `;` am Zeilenanfang ist ein Kommentar.
- Integer-Attribute können mehrere Zahlen tragen (z. B.
  `450 5;Magie` = Punkte und Stufe). Die Anzahl ist nicht
  garantiert konstant.

## IDs: Dezimal im CR, Base36 in Kurzcodes

Header-IDs im CR sind **Dezimal** (`EINHEIT 1679581`), auch wenn der
VERSION-Block `36;Basis` trägt. Base36 erscheint nur in den
Kurzschreibweisen des menschenlesbaren Reports (NR) und in
Befehlstexten: `(zzz1)` ist ID 1679581, also `parseInt('zzz1', 36)`.
Umgekehrt: `1679581.toString(36)` ergibt `zzz1`. IDs als Strings
behalten, damit nichts verloren geht.

**Das `L` ist groß:** Der Server schreibt Kurzcodes klein, nur den
Buchstaben l als `L`, damit er nicht wie eine 1 aussieht. ID 57 steht
im Report also als `(1L)`, `57.toString(36)` ergibt aber `1l`. Vor
der Suche im Text l durch `L` ersetzen. Zurück ist es egal:
`parseInt` versteht beides. `code` in der `cr-convert`-Ausgabe ist
durchgehend klein.

## Block-Landkarte

| Block | Bedeutung | Kinder |
|---|---|---|
| `VERSION` | Spiel, Runde, Basis, charset, `Zeitalter`, `Build`, `max_units`, `locale`, `date`, `noskillpoints`, `mailto`/`mailcmd` | – |
| `PARTEI` | Partei (Rasse, Magiegebiet, Helden) | `GEGENSTAENDE` |
| `REGION x y [plane]` | Hex-Feld, Terrain, Zahlen (Bauern, Silber, …) | `GRENZE`, `RESOURCE`, `PREISE`, `EFFECTS`, `DURCHREISE`, `DURCHSCHIFFUNG`, `SCHEMEN` |
| `BURG` | Gebäude | `EFFECTS` |
| `SCHIFF` | Schiff / Konvoi | `EFFECTS` |
| `EINHEIT` | Einheit | `COMMANDS`, `TALENTE`, `SPRUECHE`, `KAMPFZAUBER`, `GEGENSTAENDE`, `EFFECTS` |
| `MESSAGE` | Meldung (Text in `rendered`; `unit`, `region`/`regions` als Koordinaten-Tripel, `command`; `type` ist ein Hash des Meldungstyps, kein Enum — `section` + `rendered` sind die Unterscheidungsmerkmale; Kampf-Meldungen tragen strukturierte Tags wie `dead`/`fled`/`survived`) | – |

`ALLIANZ` (id, `Parteiname`, `Status`) sind verbündete Parteien,
`ALLIANCE` (id, `name`, `leader`) ist die eigene Allianz —
`PARTEI.alliance` zeigt auf `ALLIANCE`, nicht auf `ALLIANZ`.
`GRUPPE` (id, `name`, `typprefix`) ist das Ziel von
`EINHEIT.gruppe`. `ZAUBER` (Zauber mit `KOMPONENTEN`) und `TRANK`
(Tränke mit `ZUTATEN`) kommen für angezeigte Zauber/Item-Typen vor;
`OPTIONEN` ist ein Subblock der `PARTEI`; `BATTLE x y [plane]`
trägt die Koordinaten der folgenden Kampf-Meldungen. `TRANSLATION`
ist ein Übersetzungs-Lookup, kein Spieldaten-Block.
`RESOURCE` (`type`, `number`, `skill`) wiederholt Mengen der
`REGION`, nennt aber als einziger die nötige Talentstufe.
In quotierten Werten sind `\"`, `\\` und `\n` maskiert. `ALTEINHEIT` ist eine
`EINHEIT` mit altem Format; `SPEZIALREGION` eine besondere Region.
`RULES`-Blöcke (`RACE`, `SHIPTYPE`, `SKILL`, …) stehen nur in
Regel-Dateien, nicht in normalen Reports — Regel-Daten sind also
nicht aus dem CR ableitbar.

**`Zeitalter` im VERSION-Block:** 2 = E2, 3 = E3. `Build` ist die
Server-Version, `max_units` das Einheitenlimit pro Partei.

**Ort von Einheiten, Burgen und Schiffen:** Diese Blöcke haben keine
Koordinaten. Ihr Ort ist die `REGION`, die ihnen im File unmittelbar
vorausgeht. Das ist die einzige Ortsinformation, die ein CR für sie
trägt; ein Parser muss sie selbst mitschleppen.

## Sichtbarkeit (Server-Detail, `creport.c`)

Quelle: Server-Code `creport.c` (Eressea-Server) und Wiki „CR Format“.

Was eine `REGION` hergibt, hängt vom Sicht-Level ab. Der steht im
`visibility`-Tag: `neighbour`, `lighthouse`, `travel`, `far`,
`spell`, `battle`. **Fehlt der Tag, sieht eine eigene Einheit die
Region** (volle Sicht). `Bauern` gibt es ab `lighthouse`,
`Pferde`/`Silber`/`Unterh`/`Rekruten`/`Lohn` ab `travel`,
`PREISE` erst bei voller Sicht oder höher; Burgen, Schiffe und
Einheiten ab `lighthouse`. Fehlende Tags bedeuten „nicht gesehen“,
kein Wert 0. Bei Ebenenrändern schreibt der Server dieselbe Region
mehrfach mit `"wrap";visibility`.

Bei `EINHEIT` gilt Ähnliches: `COMMANDS`, `TALENTE`, `Kampfstatus`,
`weight`, `hp`, `hunger`, `Aura`/`Auramax`, `wahrerTyp`, `hero`
und `EFFECTS` stehen bei **eigenen** Einheiten (bzw. omniscienten
Parteien). `bewacht`, `Beschr` und `typprefix` gibt es auch bei
fremden; deren `GEGENSTAENDE` nur das Sichtbare und nur bei voller
Sicht. Weitere Tags: `temp`/`alias` (temporäre Einheiten),
`Anderepartei`/`Verraeter`/`Parteitarnung` (Tarnung), `unaided`,
`Tarnung`, `privat`.

Gewichte (`weight`, `capacity`, `cargo`) sind Hundertstel GE:
`300000;capacity` sind 3000 GE.

## Fallstricke

- `EFFECTS` gehören zum Besitzer davor (Einheit, Region, Burg oder
  Schiff) — nicht automatisch zur Einheit.
- `EINHEIT`-Tags sind nicht alle Zahlen: `hp` ist ein Status-String
  (`"erschöpft"`, `"verwundet"`, `"schwer verwundet"`, `"stark"`,
  `"sehr stark"`),
  `hunger` ein Zahlen-Flag (0/1). `folgt` (ID der gefolgten Einheit)
  schreibt der aktuelle Server nicht. `gruppe` = Gruppen-ID, `wahrerTyp` = wahre Rasse bei Verkleidung.
  Silber steht in `GEGENSTAENDE` (der Server schreibt ihn dort,
  nicht als `Silber`-Tag auf der `EINHEIT`). Der Converter liest
  `units[].silver` zusätzlich aus einem direkten `Silber`-Tag, falls
  einer vorliegt; in echten Reports bleibt `silver` sonst leer.
- `MESSAGE` mit mehreren `rendered`-Zeilen: das letzte gewinnt.
- `COMMANDS` sind die Erteilten Befehle der Vorrunde, keine
  Ergebnisse. Ergebnisse stehen in `MESSAGE`.
- Ein CR enthält Daten anderer Parteien. Reale `.cr`-Dateien nicht
  committen oder weitergeben.

## Weiter

- Konvertieren statt von Hand parsen: Skill `cr-convert`.
- Was die Felder bedeuten: Skill `eressea-e2`.
