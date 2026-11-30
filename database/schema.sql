-- MacDonald Drywall — estimate request storage
-- Import this file once in phpMyAdmin: select your database → Import → choose this file → Go.
-- Requires MySQL 5.7+ or MariaDB 10.3+.

CREATE TABLE IF NOT EXISTS `estimate_requests` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `created_at`   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `name`         VARCHAR(100) NOT NULL,
  `phone`        VARCHAR(20)  NOT NULL,
  `email`        VARCHAR(190) NOT NULL,
  `location`     VARCHAR(120) NOT NULL,
  `project_type` VARCHAR(120) NOT NULL,
  `message`      TEXT         NOT NULL,
  -- Track each lead from phpMyAdmin by editing this column
  `status`       ENUM('new','contacted','quoted','won','lost','spam') NOT NULL DEFAULT 'new',
  `notes`        TEXT         NULL,
  -- SHA-256 of IP + secret salt (used only for rate limiting; the raw IP is never stored)
  `ip_hash`      CHAR(64)     NOT NULL,
  `user_agent`   VARCHAR(255) NULL,
  `notified`     TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_created` (`created_at`),
  KEY `idx_status` (`status`),
  KEY `idx_ip_recent` (`ip_hash`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
