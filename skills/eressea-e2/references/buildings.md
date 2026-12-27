# Burgen und Gebäude

Quelle: Server-Source (`creport.c`, `kernel/building.c`,
`lighthouse.c`); Hafen-Schwelle
aus dem Eressea-Wiki. Stand: Server-Build
31.3.1.

`BURG` = ein Gebäude, verknüpft über die vorausgehende `REGION`
(`building.region` im JSON). Felder:

- `Typ` — der **scheinbare** Typ. `wahrerTyp` — der wahre Typ,
  nur wenn das sichtbare Gebäude vom wahren abweicht
  (Illusionszauber); `creport.c` gibt ihn nur dann aus.
- `Groesse` — die Größe. Burgen wachsen mit `MACHE BURG` aus
  Steinen (Wiki).
- `Name`, `Beschr` — Name und Beschreibungstext.
- `Besitzer` — ID der besitzenden Einheit, `Partei` — Partei-ID.
  Beide nur, wenn der Besitzer sichtbar ist.

Die Typen sind **kein festes Enum**: Der Server legt Typen
namensbasiert an (`bt_get_or_create`), Stufen-Schwellen kommen
aus Spieldaten, nicht aus dem Code. Die Typenliste ist also
offen — u. a. `Zitadelle`, `Burg`,
`Festung`, `Befestigung`, `Turm`, `Akademie`, `Magierturm`,
`Bergwerk`, `Steinbruch`, `Sägewerk`, `Hafen`, `Leuchtturm`,
`Handelsposten`, `Karawanserei`, `Schmiede`, `Damm`,
`Grundmauern`, `Tunnel`, `Monument`, `Steinkreis`,
`Gesegneter Steinkreis`, `Pferdezucht`, `Taverne`, `Portal`,
`Pavillon`.

Wichtige Typen: `Hafen` — ab Größe 25 voll funktionsfähig,
einzigartig pro Region (Wiki); `Leuchtturm` — ab Größe 10
wirksam (`lighthouse.c`: `b->size >= 10`), gegen Treiben und
für Sichtungen.
