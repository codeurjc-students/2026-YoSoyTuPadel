CREATE INDEX idx_bookings_court_date_status_time
    ON bookings (court_id, booking_date, status, start_time, end_time);

CREATE INDEX idx_bookings_coach_date_status_time
    ON bookings (coach_id, booking_date, status, start_time, end_time);