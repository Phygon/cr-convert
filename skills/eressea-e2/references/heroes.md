# Helden

Quelle: Server-Source (`laws.c` `promotion_cmd`, `kernel/unit.c`
`max_heroes`, `battle.c`, `creport.c`) und E2-Config
`conf/e2/config.json` im öffentlichen Repo
`github.com/eressea/server`. Stand:
Server-Build 31.3.1.

Eine Einheit ist Held, wenn das CR ein `hero`-Tag trägt
(`1;hero`, `hero: true` im JSON). `PARTEI` trägt `heroes`
(aktuell) und `max_heroes` (Limit) — nur wenn der Wert > 0 ist.

**Beförderung** (`BEFÖRDERE`, `promotion_cmd`): nur aus
Personen der **eigenen Parteirasse** (`valid_race` — keine
Monster, keine Migranten). Kosten: Silberpool = Anzahl
Personen der Partei × Einheitenstärke. Wer schon Held ist,
wird abgewiesen; das Limit wird vorher geprüft. Die
Beförderung wirkt nach `REKRUTIERE`, also auf den
Personenzahlen der laufenden Runde (Wiki).

**Limit**: `log10((Personen − Offset) / 50) × 20`, abgerundet,
Minimum 0. Der Offset ist ein Server-Konfigurationswert
(`rules.heroes.offset`); die mitgelieferte E2-Config setzt
500. Beispiel: 10000 Personen ergeben damit `max_heroes` 45.

**Kampf**: Helden bekommen einen Geschwindigkeitsbonus
(`rules.heroes.combat_speed`); die mitgelieferte E2-Config
setzt 5 — 5 Angriffe pro Runde. Sie greifen nicht mit Magie,
Armbrüsten oder Katapulten an (Wiki). Helden können nicht
rekrutieren und nicht mit Nicht-Helden fusionieren (Wiki).

**Keine Demotion**: Es gibt keinen Befehl zum Degradieren. Das
Held-Flag fällt nur, wenn die Einheit auf Stärke 0 fällt oder
bei einer Übergabe das Helden-Limit der Zielfraktion
überschritten wird (`laws.c`, `kernel/unit.c`).
