CREATE TABLE IF NOT EXISTS integrity_manifest (
 property_id CHAR(36) CHARACTER SET ascii NOT NULL, version INT UNSIGNED NOT NULL,
 canonical_json LONGTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
 created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6),
 PRIMARY KEY(property_id,version), CHECK(JSON_VALID(canonical_json)),
 FOREIGN KEY(property_id,version) REFERENCES property_versions(property_id,version)
) ENGINE=InnoDB;
