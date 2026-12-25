# Roadmap und bekannte Grenzen

## Bekannte Grenzen (Stand Prototyp)
- **Fachinhalt:** Rechenaufgaben mit Rechenweg gibt es nur für das Thema **Massstab**. Für alle anderen Themen erstellt die App Lückentexte aus vollständigen Sätzen der eigenen Seiten; sie prüfen Begriffe, nicht tieferes Verständnis. Die Regeln erkennen nicht, ob eine falsche Option ebenfalls passen würde. Offenere Fragen brauchen ein laufendes Modell.
- **Echtes Modell nicht verifiziert:** In der Entwicklungsumgebung gab es weder Ollama noch WebGPU. Der Modellpfad ist nur mit einem Testmodell und einem geschlossenen Port getestet.
- **PDF:** Gescannte PDFs werden nicht per Texterkennung (OCR) gelesen. Mehrspaltige Layouts lösen nur eine Warnung aus. Es gibt keinen direkten OneNote-Import, man exportiert als PDF.
- **Einzelnutzer:** Kein Konto, keine Synchronisation; Umzug auf ein anderes Gerät über eine unverschlüsselte Sicherungsdatei. Gedacht für ein Gerät pro Person.
- **Suche:** nur FTS5 (trigram) ohne Vektor-Embeddings. Synonyme deckt ein kleines Glossar ab.
- **Barrierefreiheit:** automatisiert geprüft sind Tastatur, Skip-Link, Layout bei 390 px und die axe-Regeln (WCAG A/AA) der Hauptansichten. Ein Test mit Screenreadern steht noch aus.
- **Sprachen:** Die Oberfläche ist vollständig in DE/EN/FR. Die Rechenvorlage erkennt Fragen in allen drei Sprachen, die Beispielaufgaben sind aber auf Deutsch formuliert.

## Nächste Schritte
1. Test mit `qwen3:4b` und einem grösseren Modell, Prompts mit realen Schülerfragen nachschärfen.
2. Weitere geprüfte Rechenvorlagen (Prozent, Einheiten, Proportionalität) nach dem Muster `domain/learning/scale.ts`.
3. OCR (z. B. Tesseract lokal) für gescannte Arbeitsblätter.
4. Optional Embeddings lokal (Ollama `nomic-embed-text`) als zweite Suchstufe hinter FTS5.
5. Zusammenführen zweier Sicherungen (heute ersetzt das Einspielen alle Daten).
6. Lehrpersonen-Ansicht nur mit ausdrücklicher Freigabe und ohne Rohdaten.
7. Studie: Ob gemessene Formatempfehlungen den Lernerfolg verbessern, muss erst überprüft werden. Die App liefert dafür saubere, gekennzeichnete Beobachtungen.
