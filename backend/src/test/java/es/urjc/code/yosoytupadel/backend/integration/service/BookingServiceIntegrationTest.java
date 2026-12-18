package es.urjc.code.yosoytupadel.backend.integration.service;

import es.urjc.code.yosoytupadel.backend.BaseIntegrationTest;
import es.urjc.code.yosoytupadel.backend.dto.BookingDTO;
import es.urjc.code.yosoytupadel.backend.dto.CoachBookingDTO;
import es.urjc.code.yosoytupadel.backend.entities.*;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.CourtRepository;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import es.urjc.code.yosoytupadel.backend.service.BookingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers
class BookingServiceIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private BookingService bookingService;
    @Autowired
    private BookingRepository bookingRepository;
    @Autowired
    private CourtRepository courtRepository;
    @Autowired
    private UserRepository userRepository;

    private Booking savedBooking;

    @BeforeEach
    void setUp() {
        bookingRepository.deleteAll();
        courtRepository.deleteAll();
        userRepository.deleteAll();

        Court court = new Court("Pista Central", 8.0, CourtType.INDOOR, SurfaceType.GLASS, null, null);
        court.setIsAvailable(true);
        court = courtRepository.save(court);

        User user = new User();
        user.setName("Test Student");
        user.setEmail("student@test.com");
        user.setEncodedPassword("pass");
        user.setRole(UserRole.USER);
        user = userRepository.save(user);

        Booking booking = new Booking();
        booking.setCourt(court);
        booking.setUser(user);
        booking.setBookingDate(LocalDate.now().plusDays(2));
        booking.setStartTime(LocalTime.of(18, 0));
        booking.setEndTime(LocalTime.of(19, 30));
        booking.setStatus(BookingStatus.PENDING);
        booking.setType(BookingType.MATCH);
        booking.setBookingPrice(8.0);

        savedBooking = bookingRepository.save(booking);
    }

    @Test
    void getAllBookings_ShouldReturnPageFromDatabase() {
        var result = bookingService.getAllBookings(PageRequest.of(0, 10));
        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.isLast()).isTrue();
    }

    @Test
    void cancelBooking_ShouldUpdateDatabaseStatusToCancelled() {
        // We carry out the cancellation through the service.
        bookingService.cancelBooking(savedBooking.getId());

        //We check directly in the database.
        Booking cancelledBooking = bookingRepository.findById(savedBooking.getId()).orElseThrow();

        assertThat(cancelledBooking.getStatus()).isEqualTo(BookingStatus.CANCELLED);
    }


    @Test
    void evaluateTraining_ShouldPersistScoreUpdateStudentLevelAndPreventReevaluation() {
        User student = new User();
        student.setName("Progression Student");
        student.setEmail("prog@test.com");
        student.setEncodedPassword("pass");
        student.setRole(UserRole.USER);
        student.setBaseLevel(1.0);
        student.setSkillLevel(1.0);
        student = userRepository.save(student);

        User coach = new User();
        coach.setName("Coach Test");
        coach.setEmail("coach@test.com");
        coach.setEncodedPassword("pass");
        coach.setRole(UserRole.COACH);
        coach.setSkillLevel(4.0);
        coach = userRepository.save(coach);

        Booking training = new Booking(
                LocalDate.now().minusDays(1),
                LocalTime.of(10, 0),
                LocalTime.of(12, 0),
                35.0,
                student,
                coach
        );
        training.setStatus(BookingStatus.COMPLETED);
        training = bookingRepository.save(training);

        // When: Coach evaluates student with score 10 (1.0 + 0.40 = 1.40)
        CoachBookingDTO result = bookingService.evaluateTraining(training.getId(), 10);

        // Then: DTO and persisted entities reflect the new score and skill level
        assertThat(result.booking().score()).isEqualTo("10");
        assertThat(result.client().skillLevel()).isEqualTo(1.40);

        Booking persistedBooking = bookingRepository.findById(training.getId()).orElseThrow();
        User persistedStudent = userRepository.findById(student.getId()).orElseThrow();
        assertThat(persistedBooking.getScore()).isEqualTo("10");
        assertThat(persistedStudent.getSkillLevel()).isEqualTo(1.40);

        // Progression curve includes the evaluated session
        var progression = bookingService.getUserProgression(student.getId());
        assertThat(progression.get(progression.size() - 1).currentLevel()).isEqualTo(1.40);

        // Re-evaluating the same booking throws 409 Conflict
        long trainingId = training.getId();
        assertThatThrownBy(() -> bookingService.evaluateTraining(trainingId, 7))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("already been evaluated");
    }

    @Test
    void createBooking_HighConcurrencyMatch_OnlyOneSucceeds() throws Exception {
        int threads = 10;
        Court testCourt = courtRepository.save(
                new Court("Pista Alta Concurrencia", 10.0, CourtType.INDOOR, SurfaceType.GLASS, null, null)
        );
        List<User> users = createUsers(threads, "match-concurrent");

        LocalDate bookingDate = LocalDate.now().plusDays(5);
        LocalTime startTime = LocalTime.of(10, 0);
        LocalTime endTime = LocalTime.of(11, 0);

        List<Callable<BookingDTO>> tasks = users.stream()
                .<Callable<BookingDTO>>map(u -> () -> bookingService.createBooking(new BookingDTO(
                        null, bookingDate, startTime, endTime, null,
                        BookingType.MATCH, BookingStatus.PENDING, null, u.getId(), testCourt.getId(), null
                )))
                .toList();

        ConcurrencyResult result = runConcurrently(tasks);

        assertThat(result.successCount()).isEqualTo(1);
        assertThat(result.failures()).hasSize(threads - 1);
        assertThat(result.failures()).allSatisfy(ex -> {
            assertThat(ex).isInstanceOf(ResponseStatusException.class);
            assertThat(((ResponseStatusException) ex).getStatusCode())
                    .isEqualTo(org.springframework.http.HttpStatus.CONFLICT);
        });
        assertThat(bookingRepository.findActiveCourtBookings(testCourt.getId(), bookingDate)).hasSize(1);
    }

    @Test
    void createBooking_ConcurrentPartialOverlapMatch_OnlyOneSucceeds() throws Exception {
        Court testCourt = courtRepository.save(
                new Court("Pista Solapamiento", 10.0, CourtType.INDOOR, SurfaceType.GLASS, null, null)
        );
        List<User> users = createUsers(2, "match-overlap");
        LocalDate bookingDate = LocalDate.now().plusDays(6);

        BookingDTO dto1 = new BookingDTO(
                null, bookingDate, LocalTime.of(10, 0), LocalTime.of(11, 30), null,
                BookingType.MATCH, BookingStatus.PENDING, null, users.get(0).getId(), testCourt.getId(), null
        );
        BookingDTO dto2 = new BookingDTO(
                null, bookingDate, LocalTime.of(11, 0), LocalTime.of(12, 0), null,
                BookingType.MATCH, BookingStatus.PENDING, null, users.get(1).getId(), testCourt.getId(), null
        );

        ConcurrencyResult result = runConcurrently(List.of(
                () -> bookingService.createBooking(dto1),
                () -> bookingService.createBooking(dto2)
        ));

        assertThat(result.successCount()).isEqualTo(1);
        assertThat(result.failures()).hasSize(1);
        assertThat(((ResponseStatusException) result.failures().get(0)).getStatusCode())
                .isEqualTo(org.springframework.http.HttpStatus.CONFLICT);
        assertThat(bookingRepository.findActiveCourtBookings(testCourt.getId(), bookingDate)).hasSize(1);
    }

    @Test
    void createBooking_HighConcurrencyTraining_OnlyOneSucceeds() throws Exception {
        int threads = 10;
        User coach = new User();
        coach.setName("Coach Concurrencia");
        coach.setEmail("coach-concurrent@test.com");
        coach.setEncodedPassword("pass");
        coach.setRole(UserRole.COACH);
        coach.setSessionPrice(30.0);
        coach = userRepository.save(coach);

        List<User> students = createUsers(threads, "training-concurrent");
        LocalDate bookingDate = LocalDate.now().plusDays(7);
        LocalTime startTime = LocalTime.of(11, 0);
        LocalTime endTime = LocalTime.of(13, 0);
        Long coachId = coach.getId();

        List<Callable<BookingDTO>> tasks = students.stream()
                .<Callable<BookingDTO>>map(u -> () -> bookingService.createBooking(new BookingDTO(
                        null, bookingDate, startTime, endTime, null,
                        BookingType.TRAINING, BookingStatus.PENDING, null, u.getId(), null, coachId
                )))
                .toList();

        ConcurrencyResult result = runConcurrently(tasks);

        assertThat(result.successCount()).isEqualTo(1);
        assertThat(result.failures()).hasSize(threads - 1);
        assertThat(result.failures()).allSatisfy(ex -> {
            assertThat(ex).isInstanceOf(ResponseStatusException.class);
            assertThat(((ResponseStatusException) ex).getStatusCode())
                    .isEqualTo(org.springframework.http.HttpStatus.CONFLICT);
        });
        assertThat(bookingRepository.findActiveCoachBookings(coachId, bookingDate)).hasSize(1);
    }

    private List<User> createUsers(int count, String prefix) {
        List<User> users = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            User user = new User();
            user.setName("User " + prefix + " " + i);
            user.setEmail(prefix + "-" + i + "@test.com");
            user.setEncodedPassword("pass");
            user.setRole(UserRole.USER);
            users.add(userRepository.save(user));
        }
        return users;
    }

    private ConcurrencyResult runConcurrently(List<Callable<BookingDTO>> tasks) throws InterruptedException {
        ExecutorService executor = Executors.newFixedThreadPool(tasks.size());
        CountDownLatch readyLatch = new CountDownLatch(tasks.size());
        CountDownLatch startLatch = new CountDownLatch(1);
        List<Future<BookingDTO>> futures = new ArrayList<>();

        try {
            for (Callable<BookingDTO> task : tasks) {
                futures.add(executor.submit(() -> {
                    readyLatch.countDown();
                    startLatch.await();
                    return task.call();
                }));
            }

            assertThat(readyLatch.await(5, TimeUnit.SECONDS)).isTrue();
            startLatch.countDown();

            int successCount = 0;
            List<Throwable> failures = new ArrayList<>();

            for (Future<BookingDTO> future : futures) {
                try {
                    future.get(15, TimeUnit.SECONDS);
                    successCount++;
                } catch (ExecutionException e) {
                    failures.add(e.getCause());
                } catch (TimeoutException e) {
                    failures.add(e);
                }
            }
            return new ConcurrencyResult(successCount, failures);
        } finally {
            executor.shutdownNow();
        }
    }

    private record ConcurrencyResult(int successCount, List<Throwable> failures) {}
}