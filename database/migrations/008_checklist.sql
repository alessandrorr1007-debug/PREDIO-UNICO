CREATE TABLE IF NOT EXISTS review_checklist (
 property_id CHAR(36) CHARACTER SET ascii NOT NULL, version INT UNSIGNED NOT NULL,
 item ENUM('documental','geografica','identidad','colindancias') NOT NULL,
 checked BOOLEAN NOT NULL, note VARCHAR(500) NOT NULL, actor CHAR(36) CHARACTER SET ascii NOT NULL,
 updated_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 PRIMARY KEY(property_id,version,item), FOREIGN KEY(property_id,version) REFERENCES property_versions(property_id,version),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB;
