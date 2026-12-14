CREATE TABLE IF NOT EXISTS commercial_profiles (
 user_id CHAR(36) CHARACTER SET ascii PRIMARY KEY,
 profile ENUM('buyer','seller') NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;

INSERT INTO commercial_profiles(user_id,profile)
SELECT id, IF(sells,'seller','buyer')
FROM (
 SELECT u.id,
   (EXISTS(SELECT 1 FROM properties p WHERE p.owner_id=u.id)
    OR EXISTS(SELECT 1 FROM listings l WHERE l.seller_id=u.id)) sells,
   EXISTS(SELECT 1 FROM purchase_requests r WHERE r.buyer_id=u.id) buys
 FROM users u WHERE u.role='user'
) history
WHERE sells <> buys AND NOT EXISTS(SELECT 1 FROM commercial_profiles c WHERE c.user_id=history.id);
