# Roadmap und bekannte Grenzen

## Bekannte Grenzen (Stand Prototyp)
- **Fachinhalt:** Geprüfte Aufgaben generiert die App nur für das Thema **Massstab** (Rechenvorlage). Andere Themen brauchen freigegebene KI-Aufgabenentwürfe, also ein laufendes Modell.
- **Echtes Modell nicht verifiziert:** In der Entwicklungsumgebung war kein Ollama installiert. Der Modellpfad ist nur mit einem Testmodell und einem geschlossenen Port getestet.
- **PDF:** Gescannte PDFs werden nicht per Texterkennung (OCR) gelesen. Mehrspaltige Layouts lösen nur eine Warnung aus. Es gibt keinen direkten OneNote-Import, man exportiert als PDF.
- **Einzelnutzer:** Kein Konto, keine Synchronisation. Gedacht für ein Gerät pro Person.
- **Suche:** nur FTS5 (trigram) ohne Vektor-Embeddings. Synonyme deckt ein kleines Glossar ab.
- **Barrierefreiheit:** automatisiert geprüft sind Tastatur, Skip-Link und Layout bei 390 px. Ein Test mit Screenreadern steht noch aus.
- **Sprachen:** Die Oberfläche ist vollständig in DE/EN/FR. Die Rechenvorlage erkennt Fragen in allen drei Sprachen, die Beispielaufgaben sind aber auf Deutsch formuliert.

## Nächste Schritte
1. Test mit `qwen3:4b` und einem grösseren Modell, Prompts mit realen Schülerfragen nachschärfen.
2. Weitere geprüfte Rechenvorlagen (Prozent, Einheiten, Proportionalität) nach dem Muster `domain/learning/scale.ts`.
3. OCR (z. B. Tesseract lokal) für gescannte Arbeitsblätter.
4. Optional Embeddings lokal (Ollama `nomic-embed-text`) als zweite Suchstufe hinter FTS5.
5. Export und Import der eigenen Daten (JSON + PDFs) für den Gerätewechsel.
6. Lehrpersonen-Ansicht nur mit ausdrücklicher Freigabe und ohne Rohdaten.
7. Studie: Ob gemessene Formatempfehlungen den Lernerfolg verbessern, muss erst überprüft werden. Die App liefert dafür saubere, gekennzeichnete Beobachtungen.
