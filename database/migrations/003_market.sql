CREATE TABLE IF NOT EXISTS listings (
 id CHAR(36) CHARACTER SET ascii PRIMARY KEY, property_id CHAR(36) CHARACTER SET ascii NOT NULL,
 token_id BINARY(32) NOT NULL, seller_id CHAR(36) CHARACTER SET ascii NOT NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 1, price_wei BINARY(32) NOT NULL, closed BOOLEAN NOT NULL DEFAULT FALSE,
 anchor_height INT UNSIGNED NOT NULL, anchor_hash CHAR(66) CHARACTER SET ascii NOT NULL,
 INDEX(token_id,closed),
 FOREIGN KEY(property_id) REFERENCES properties(id), FOREIGN KEY(seller_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS purchase_requests (
 id CHAR(36) CHARACTER SET ascii PRIMARY KEY, request_ref BINARY(32) NOT NULL UNIQUE,
 listing_id CHAR(36) CHARACTER SET ascii NOT NULL, revision INT UNSIGNED NOT NULL,
 buyer_id CHAR(36) CHARACTER SET ascii NOT NULL, buyer_wallet CHAR(42) CHARACTER SET ascii NOT NULL,
 state ENUM('pending','withdrawn','rejected','superseded') NOT NULL DEFAULT 'pending',
 UNIQUE(listing_id,revision,buyer_id), FOREIGN KEY(listing_id) REFERENCES listings(id),
 FOREIGN KEY(buyer_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS acceptance_permits (
 nonce BINARY(32) PRIMARY KEY, listing_id CHAR(36) CHARACTER SET ascii NOT NULL,
 request_id CHAR(36) CHARACTER SET ascii NOT NULL, anchor_height INT UNSIGNED NOT NULL,
 anchor_hash CHAR(66) CHARACTER SET ascii NOT NULL, expires_epoch BIGINT UNSIGNED NOT NULL,
 terms JSON NOT NULL, signature VARCHAR(132) CHARACTER SET ascii NOT NULL, INDEX(listing_id,expires_epoch),
 FOREIGN KEY(listing_id) REFERENCES listings(id), FOREIGN KEY(request_id) REFERENCES purchase_requests(id)
) ENGINE=InnoDB;
