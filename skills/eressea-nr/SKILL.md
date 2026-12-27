---
name: eressea-nr
description: "Eressea NR (menschenlesbarer Report) structure for interpreting human-readable Eressea reports: base36 IDs, header, region-by-region layout, potions and messages. Load when an .nr file has to be read or explained, not just parsed. For machine analysis use the CR instead — convert with cr-convert, interpret with eressea-e2 (E2) or eressea-e3 (E3)."
---

# NR — menschenlesbarer Report

Quelle: Server-Source (`report.c` `report_plaintext`,
`reports.c`, `util/base36.h`). Stand: Server-Build 31.3.1.

Der NR ist die **menschenlesbare** Ausgabe desselben
Rundenzustands wie der CR — vom Server pro Runde erzeugt
(`<runde>-<partei>.nr`). Er ist für Menschen gedacht, nicht
maschinenlesbar: Für Auswertung den CR nehmen
(`cr-convert` → JSON/SQLite) und mit `eressea-e2` /
`eressea-e3` interpretieren.

## IDs: Base 36

Alle IDs im NR sind **Base 36** (`itoa36`), nicht Dezimal:
Partei, Einheiten und Schiffe stehen als `Name (id)`. Koordinaten
bleiben Dezimal. Zurückrechnen: `atoi36` — oder im CR
nachschlagen (dort Dezimal). Der Buchstabe l erscheint als `L`
(`1L`), siehe Skill `eressea-cr-format`.

## Aufbau

- **Kopf**: Datum, Saison, `Partei (id), Rasse/Magiegebiet
  (E-Mail)`, Allianzname falls vorhanden.
- **Regionen**: je sichtbare Region ein Abschnitt, Kopf
  `<Name> (x,y)` (auf benannten Ebenen `(x,y,Ebene)`), bei
  eingeschränkter Sicht mit Hinweis, dann das Terrain. Darunter
  Einheiten, Schiffe und Gebäude. Die Sichtbarkeit folgt
  denselben Regeln wie beim CR.
- **Tränke**: Sektion mit neuem Trank, Stufe und
  benötigten Kräutern.
- **Meldungen**: Nachrichten an die Partei.

## Zugvorlage (nicht der NR)

Die Befehlsvorlage (`.txt`) ist eine eigene Datei. Nur dort stehen
`PARTEI <id> "<passwort>"` und `REGION x,y ; <Name>`. Sie enthält
das Passwort: nicht weitergeben.

## Fallstricke

- NR-IDs (Base 36) und CR-IDs (Dezimal) sind **nicht**
  direkt vergleichbar — erst umrechnen.
- Der NR zeigt nur Sichtbares; ein fehlender Eintrag heißt
  nicht, dass es nichts gibt.
- Die genaue Reihenfolge und Wortlaut der Sektionen hängt
  von der Server-Version ab — bei Zweifeln gilt die
  Source-Funktion `report_plaintext` als Referenz.
