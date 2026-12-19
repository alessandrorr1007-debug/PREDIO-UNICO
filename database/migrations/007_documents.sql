ALTER TABLE property_documents ADD COLUMN sha256 BINARY(32) NULL,
 ADD COLUMN kind ENUM('titulo','plano','memoria','identidad','colindancias') NULL,
 ADD UNIQUE KEY document_kind(property_id,version,kind);
ALTER TABLE property_documents MODIFY sha256 BINARY(32) NOT NULL;
CREATE TABLE IF NOT EXISTS document_reviews (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, document_id CHAR(36) CHARACTER SET ascii NOT NULL,
 actor CHAR(36) CHARACTER SET ascii NOT NULL, decision ENUM('observado','subsanado','aceptado') NOT NULL,
 reason VARCHAR(1000) NOT NULL, created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6),
 FOREIGN KEY(document_id) REFERENCES property_documents(id), FOREIGN KEY(actor) REFERENCES users(id),
 INDEX(document_id,id)
) ENGINE=InnoDB;
