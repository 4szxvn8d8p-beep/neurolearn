-- Full-text index over chunks (external content). Trigram tokenizer so German
-- compounds ("Wanderkarte") match partial terms ("karte"). rowid = chunks.id.
CREATE VIRTUAL TABLE `chunks_fts` USING fts5(`body`, content='chunks', content_rowid='id', tokenize='trigram remove_diacritics 1');
--> statement-breakpoint
CREATE TRIGGER `chunks_ai` AFTER INSERT ON `chunks` BEGIN
  INSERT INTO `chunks_fts`(rowid, `body`) VALUES (new.id, new.body);
END;
--> statement-breakpoint
CREATE TRIGGER `chunks_ad` AFTER DELETE ON `chunks` BEGIN
  INSERT INTO `chunks_fts`(`chunks_fts`, rowid, `body`) VALUES ('delete', old.id, old.body);
END;
--> statement-breakpoint
CREATE TRIGGER `chunks_au` AFTER UPDATE ON `chunks` BEGIN
  INSERT INTO `chunks_fts`(`chunks_fts`, rowid, `body`) VALUES ('delete', old.id, old.body);
  INSERT INTO `chunks_fts`(rowid, `body`) VALUES (new.id, new.body);
END;
