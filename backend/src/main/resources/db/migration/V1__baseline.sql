CREATE TABLE courts (
                        id BIGINT NOT NULL AUTO_INCREMENT,
                        name VARCHAR(255) NOT NULL,
                        court_price DOUBLE NOT NULL,
                        type ENUM('INDOOR', 'OUTDOOR') NOT NULL,
                        surface ENUM('GLASS', 'WALL') NOT NULL,
                        is_available BIT(1),
                        latitude DOUBLE,
                        longitude DOUBLE,
                        PRIMARY KEY (id),
                        CONSTRAINT uk_courts_name UNIQUE (name),
                        CONSTRAINT uk_courts_latitude UNIQUE (latitude),
                        CONSTRAINT uk_courts_longitude UNIQUE (longitude)
);

CREATE TABLE rackets (
                         id BIGINT NOT NULL AUTO_INCREMENT,
                         brand VARCHAR(100) NOT NULL,
                         name VARCHAR(100) NOT NULL,
                         description VARCHAR(500),
                         price_per_day DOUBLE NOT NULL,
                         image LONGBLOB,
                         racket_image_path VARCHAR(255),
                         stock INT NOT NULL,
                         PRIMARY KEY (id)
);

CREATE TABLE users (
                       id BIGINT NOT NULL AUTO_INCREMENT,
                       name VARCHAR(255),
                       nickname VARCHAR(255),
                       email VARCHAR(255) NOT NULL,
                       encoded_password VARCHAR(255),
                       role ENUM('USER', 'COACH', 'ADMIN') NOT NULL,
                       skill_level DOUBLE NOT NULL,
                       base_level DOUBLE NOT NULL,
                       profile_picture LONGBLOB,
                       img_user_path VARCHAR(255),
                       racket_id BIGINT,
                       racket_usages INT NOT NULL,
                       session_price DOUBLE,
                       PRIMARY KEY (id),
                       CONSTRAINT uk_users_nickname UNIQUE (nickname),
                       CONSTRAINT uk_users_email UNIQUE (email),
                       CONSTRAINT fk_users_racket FOREIGN KEY (racket_id) REFERENCES rackets (id)
);

CREATE TABLE user_racket_history (
                                     user_id BIGINT NOT NULL,
                                     racket_id BIGINT NOT NULL,
                                     history_order INT NOT NULL,
                                     PRIMARY KEY (user_id, history_order),
                                     CONSTRAINT fk_user_racket_history_user FOREIGN KEY (user_id) REFERENCES users (id),
                                     CONSTRAINT fk_user_racket_history_racket FOREIGN KEY (racket_id) REFERENCES rackets (id)
);

CREATE TABLE bookings (
                          id BIGINT NOT NULL AUTO_INCREMENT,
                          booking_date DATE NOT NULL,
                          start_time TIME(6) NOT NULL,
                          end_time TIME(6) NOT NULL,
                          booking_price DOUBLE NOT NULL,
                          user_id BIGINT NOT NULL,
                          court_id BIGINT,
                          type ENUM('MATCH', 'TRAINING'),
                          status ENUM('PENDING', 'COMPLETED', 'CANCELLED'),
                          score VARCHAR(255),
                          coach_id BIGINT,
                          PRIMARY KEY (id),
                          CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users (id),
                          CONSTRAINT fk_bookings_court FOREIGN KEY (court_id) REFERENCES courts (id) ON DELETE CASCADE,
                          CONSTRAINT fk_bookings_coach FOREIGN KEY (coach_id) REFERENCES users (id) ON DELETE CASCADE
);