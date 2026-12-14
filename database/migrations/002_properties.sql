CREATE TABLE IF NOT EXISTS properties (
 id CHAR(36) CHARACTER SET ascii PRIMARY KEY, owner_id CHAR(36) CHARACTER SET ascii NOT NULL,
 property_key BINARY(32) NOT NULL UNIQUE, current_version INT UNSIGNED NOT NULL DEFAULT 1,
 FOREIGN KEY(owner_id) REFERENCES users(id), INDEX(owner_id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS property_identifiers (
 lookup_hmac BINARY(32) PRIMARY KEY, property_id CHAR(36) CHARACTER SET ascii NOT NULL,
 kind ENUM('registry','cadastre') NOT NULL, authority VARCHAR(40) NOT NULL, jurisdiction VARCHAR(40) NOT NULL,
 private_code VARCHAR(128) NOT NULL, FOREIGN KEY(property_id) REFERENCES properties(id),
 UNIQUE(property_id,kind)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS property_versions (
 property_id CHAR(36) CHARACTER SET ascii NOT NULL, version INT UNSIGNED NOT NULL, version_ref BINARY(32) UNIQUE NOT NULL,
 title VARCHAR(120) NOT NULL, summary VARCHAR(1000) NOT NULL, area DECIMAL(12,2) NOT NULL, zone VARCHAR(80) NOT NULL,
 state ENUM('draft','review','observed','rejected','approved') NOT NULL DEFAULT 'draft',
 validator_id CHAR(36) CHARACTER SET ascii, recipient CHAR(42) CHARACTER SET ascii,
 possible_alias BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(property_id,version), FOREIGN KEY(property_id) REFERENCES properties(id),
 FOREIGN KEY(validator_id) REFERENCES users(id), INDEX(validator_id,state)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS property_documents (
 id CHAR(36) CHARACTER SET ascii PRIMARY KEY, property_id CHAR(36) CHARACTER SET ascii NOT NULL,
 version INT UNSIGNED NOT NULL, storage_key CHAR(36) CHARACTER SET ascii NOT NULL UNIQUE, bytes INT UNSIGNED NOT NULL,
 FOREIGN KEY(property_id,version) REFERENCES property_versions(property_id,version)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS reviews (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, property_id CHAR(36) CHARACTER SET ascii NOT NULL,
 version INT UNSIGNED NOT NULL, actor CHAR(36) CHARACTER SET ascii NOT NULL,
 decision VARCHAR(24) NOT NULL, reason VARCHAR(1000) NOT NULL, created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6),
 FOREIGN KEY(property_id,version) REFERENCES property_versions(property_id,version),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB;
