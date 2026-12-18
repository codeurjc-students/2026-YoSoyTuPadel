package es.urjc.code.yosoytupadel.backend.repository;

import es.urjc.code.yosoytupadel.backend.entities.Booking;
import es.urjc.code.yosoytupadel.backend.entities.BookingType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;


import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Query("SELECT b FROM Booking b " +
            "WHERE b.user.id = :userId " +
            "AND b.status = es.urjc.code.yosoytupadel.backend.entities.BookingStatus.COMPLETED " +
            "AND b.type = es.urjc.code.yosoytupadel.backend.entities.BookingType.TRAINING " +
            "AND b.score IS NOT NULL " +
            "ORDER BY b.bookingDate ASC")
    List<Booking> findCompletedTrainingBookingsWithScore(@Param("userId") Long userId);

    @Query("SELECT b FROM Booking b WHERE b.court.id = :courtId " +
            "AND b.bookingDate = :date " +
            "AND b.status <> es.urjc.code.yosoytupadel.backend.entities.BookingStatus.CANCELLED")
    List<Booking> findActiveCourtBookings(
            @Param("courtId") Long courtId,
            @Param("date") LocalDate date
    );

    @Query("SELECT b FROM Booking b WHERE b.coach.id = :coachId " +
            "AND b.bookingDate = :date " +
            "AND b.status <> es.urjc.code.yosoytupadel.backend.entities.BookingStatus.CANCELLED")
    List<Booking> findActiveCoachBookings(
            @Param("coachId") Long coachId,
            @Param("date") LocalDate date
    );

    // Checks for timetable overlaps
    @Query("SELECT COUNT(b) > 0 FROM Booking b WHERE b.court.id = :courtId " +
            "AND b.bookingDate = :date " +
            "AND b.status <> es.urjc.code.yosoytupadel.backend.entities.BookingStatus.CANCELLED " +
            "AND b.startTime < :end AND b.endTime > :start")
    boolean existsOverlappingBooking(
            @Param("courtId") Long courtId,
            @Param("date") LocalDate date,
            @Param("start") LocalTime start,
            @Param("end") LocalTime end
    );

    @Query("SELECT COUNT(b) > 0 FROM Booking b WHERE b.coach.id = :coachId " +
            "AND b.bookingDate = :date " +
            "AND b.status <> es.urjc.code.yosoytupadel.backend.entities.BookingStatus.CANCELLED " +
            "AND b.startTime < :endTime AND b.endTime > :startTime")
    boolean existsOverlappingCoachBooking(
            @Param("coachId") Long coachId,
            @Param("date") LocalDate date,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime
    );

    @Query("SELECT b FROM Booking b WHERE b.status = es.urjc.code.yosoytupadel.backend.entities.BookingStatus.PENDING " +
            "AND (b.bookingDate < :currentDate OR (b.bookingDate = :currentDate AND b.endTime <= :currentTime))")
    List<Booking> findFinishedPendingBookings(
            @Param("currentDate") java.time.LocalDate currentDate,
            @Param("currentTime") java.time.LocalTime currentTime
    );

    Page<Booking> findByUserId(Long userId, Pageable pageable);

    Page<Booking> findByCoachId(Long coachId, Pageable pageable);

    Page<Booking> findByUserIdAndType(Long userId, BookingType type, Pageable pageable);

    @Query("SELECT b FROM Booking b " +
            "WHERE b.coach.id = :coachId " +
            "AND b.bookingDate >= :today " +
            "AND b.status = es.urjc.code.yosoytupadel.backend.entities.BookingStatus.PENDING " +
            "ORDER BY b.bookingDate ASC, b.startTime ASC")
    Page<Booking> findPendingCoachBookings(
            @Param("coachId") Long coachId,
            @Param("today") LocalDate today,
            Pageable pageable
    );

    @Query("SELECT b FROM Booking b " +
            "WHERE b.coach.id = :coachId " +
            "AND NOT (b.bookingDate >= :today AND b.status = es.urjc.code.yosoytupadel.backend.entities.BookingStatus.PENDING) " +
            "ORDER BY CASE WHEN b.status = es.urjc.code.yosoytupadel.backend.entities.BookingStatus.COMPLETED " +
            "AND (b.score IS NULL OR TRIM(b.score) = '') THEN 0 ELSE 1 END ASC, " +
            "b.bookingDate DESC, b.startTime DESC")
    Page<Booking> findCompletedCoachBookings(
            @Param("coachId") Long coachId,
            @Param("today") LocalDate today,
            Pageable pageable
    );
}
