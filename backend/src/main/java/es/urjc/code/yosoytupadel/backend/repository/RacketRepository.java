package es.urjc.code.yosoytupadel.backend.repository;

import es.urjc.code.yosoytupadel.backend.entities.Racket;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RacketRepository extends JpaRepository<Racket, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Racket r WHERE r.id = :id")
    Optional<Racket> findByIdWithLock(@Param("id") Long id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Racket r SET r.stock = r.stock - 1 WHERE r.id = :racketId AND r.stock > 0")
    int decrementStock(@Param("racketId") Long racketId);

    @Modifying(flushAutomatically = true)
    @Query("UPDATE Racket r SET r.stock = r.stock + 1 WHERE r.id = :racketId")
    int incrementStock(@Param("racketId") Long racketId);
}