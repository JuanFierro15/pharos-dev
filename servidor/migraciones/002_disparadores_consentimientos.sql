-- Los consentimientos son solo de inserción: no se pueden editar ni borrar.
-- Cada disparador es una sola sentencia para no necesitar DELIMITER.

CREATE TRIGGER consentimientos_antes_update BEFORE UPDATE ON consentimientos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'consentimientos es solo de insercion';

CREATE TRIGGER consentimientos_antes_delete BEFORE DELETE ON consentimientos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'consentimientos es solo de insercion';
