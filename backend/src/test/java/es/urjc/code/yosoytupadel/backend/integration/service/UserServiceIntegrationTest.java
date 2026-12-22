package es.urjc.code.yosoytupadel.backend.integration.service;

import es.urjc.code.yosoytupadel.backend.BaseIntegrationTest;
import es.urjc.code.yosoytupadel.backend.dto.UserDTO;
import es.urjc.code.yosoytupadel.backend.entities.Racket;
import es.urjc.code.yosoytupadel.backend.entities.User;
import es.urjc.code.yosoytupadel.backend.entities.UserRole;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.RacketRepository;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import es.urjc.code.yosoytupadel.backend.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers
class UserServiceIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private UserService userService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private RacketRepository racketRepository;

    @Autowired
    private BookingRepository bookingRepository;

    private User savedStudent;
    private Racket savedRacket;

    @BeforeEach
    void setUp() {
        bookingRepository.deleteAll();
        userRepository.deleteAll();
        userRepository.flush();
        racketRepository.deleteAll();

        User coach = new User();
        coach.setName("Coach Carlos");
        coach.setEmail("carlos@coach.com");
        coach.setEncodedPassword("pass");
        coach.setRole(UserRole.COACH);
        coach.setSessionPrice(30.0);
        userRepository.save(coach);

        User student = new User();
        student.setName("Estudiante Ana");
        student.setEmail("ana@test.com");
        student.setEncodedPassword("pass");
        student.setRole(UserRole.USER);
        savedStudent = userRepository.save(student);

        Racket racket = new Racket("Bullpadel", "Vertex", "Potencia", 20.0);
        racket.setStock(3);
        savedRacket = racketRepository.save(racket);
    }

    @Test
    void getAllCoachs_ShouldReturnOnlyCoaches() {
        var coaches = userService.getCoachs(PageRequest.of(0, 10));

        assertThat(coaches.getContent()).hasSize(1);
        assertThat(coaches.getContent().get(0).name()).isEqualTo("Coach Carlos");
        assertThat(coaches.getTotalElements()).isEqualTo(1);
        assertThat(coaches.isLast()).isTrue();
    }

    @Test
    void rentRacket_ShouldUpdateDatabaseEntities() {

        userService.rentRacket(savedStudent.getId(), savedRacket.getId());

        //We check directly in the database
        User updatedStudent = userRepository.findById(savedStudent.getId()).orElseThrow();
        Racket updatedRacket = racketRepository.findById(savedRacket.getId()).orElseThrow();

        assertThat(updatedStudent.getRacket().getId()).isEqualTo(savedRacket.getId());
        assertThat(updatedRacket.getStock()).isEqualTo(2);
    }

    @Test
    @Transactional
    void returnRacket_ShouldPersistRacketRentalHistory() {
        userService.rentRacket(savedStudent.getId(), savedRacket.getId());

        userService.returnRacket(savedStudent.getId());
        userService.rentRacket(savedStudent.getId(), savedRacket.getId());
        userService.returnRacket(savedStudent.getId());

        User updatedStudent = userRepository.findById(savedStudent.getId()).orElseThrow();
        assertThat(updatedStudent.getRacket()).isNull();
        assertThat(updatedStudent.getRacketHistory())
                .extracting(Racket::getId)
                .containsExactly(savedRacket.getId(), savedRacket.getId());
    }

    @Test
    void createUser_ShouldAssignZeroForFirstTimePlayerAndCalculateLevelForExperiencedPlayer() {
        UserDTO beginnerRequest = new UserDTO(
                null, "Debutante", "debutante01", "debutante@test.com", "Password123",
                null, null, null, 0, List.of(), null, true, null
        );
        UserDTO createdBeginner = userService.createUser(beginnerRequest);
        assertThat(createdBeginner.skillLevel()).isEqualTo(0.0);

        UserDTO experiencedRequest = new UserDTO(
                null, "Jugador Medio", "medio01", "medio@test.com", "Password123",
                null, null, null, 0, List.of(), null, false, List.of(2, 3, 2, 1, 2)
        );
        UserDTO createdExperienced = userService.createUser(experiencedRequest);
        assertThat(createdExperienced.skillLevel()).isEqualTo(2.25);
    }

    @Test
    void validateRegistrationAvailability_ShouldThrowConflictWhenEmailOrNicknameAlreadyExists() {
        savedStudent.setNickname("ana_padel");
        userRepository.save(savedStudent);

        assertThatThrownBy(() -> userService.validateRegistrationAvailability("ana@test.com", "otro_nick"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        assertThatThrownBy(() -> userService.validateRegistrationAvailability("nuevo@test.com", "ana_padel"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void rentRacket_WhenStockIsOneAndMultipleUsersCompete_OnlyOneSucceeds() throws Exception {
        int threads = 10;
        Racket lastRacket = new Racket("Bullpadel", "Hack", "Last unit", 22.0);
        lastRacket.setStock(1);
        lastRacket = racketRepository.save(lastRacket);

        List<User> users = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            User user = new User("racket-race-" + i + "@test.com", "pass", UserRole.USER);
            users.add(userRepository.save(user));
        }

        Long racketId = lastRacket.getId();
        List<Callable<UserDTO>> tasks = users.stream()
                .<Callable<UserDTO>>map(u -> () -> userService.rentRacket(u.getId(), racketId))
                .toList();

        ConcurrencyResult result = runConcurrently(tasks);

        assertThat(result.successCount()).isEqualTo(1);
        assertThat(result.failures()).hasSize(threads - 1);
        assertThat(result.failures()).allSatisfy(ex -> {
            assertThat(ex).isInstanceOf(ResponseStatusException.class);
            assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        });
        assertThat(racketRepository.findById(racketId).orElseThrow().getStock()).isZero();
        assertThat(userRepository.findByRacketOrRacketHistoryContaining(lastRacket, lastRacket)).hasSize(1);
    }

    @Test
    void rentRacket_WhenSameUserSendsConcurrentRequests_StockDecrementsOnlyOnce() throws Exception {
        Long studentId = savedStudent.getId();
        Long racketId = savedRacket.getId(); // initial stock = 3

        ConcurrencyResult result = runConcurrently(List.of(
                () -> userService.rentRacket(studentId, racketId),
                () -> userService.rentRacket(studentId, racketId)
        ));

        assertThat(result.successCount()).isEqualTo(1);
        assertThat(result.failures()).hasSize(1);
        assertThat(result.failures().get(0)).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) result.failures().get(0)).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(racketRepository.findById(racketId).orElseThrow().getStock()).isEqualTo(2);
    }

    @Test
    void returnRacket_WhenCalledConcurrentlyTwice_StockIncrementsOnlyOnce() throws Exception {
        Long studentId = savedStudent.getId();
        Long racketId = savedRacket.getId(); // initial stock = 3
        userService.rentRacket(studentId, racketId); // stock = 2

        ConcurrencyResult result = runConcurrently(List.of(
                () -> userService.returnRacket(studentId),
                () -> userService.returnRacket(studentId)
        ));

        assertThat(result.successCount()).isEqualTo(2);
        assertThat(result.failures()).isEmpty();
        assertThat(racketRepository.findById(racketId).orElseThrow().getStock()).isEqualTo(3);
        assertThat(userRepository.findById(studentId).orElseThrow().getRacket()).isNull();
        assertThat(userService.getUserById(studentId).orElseThrow().racketHistory()).hasSize(1);
    }

    private ConcurrencyResult runConcurrently(List<Callable<UserDTO>> tasks) throws InterruptedException {
        ExecutorService executor = Executors.newFixedThreadPool(tasks.size());
        CountDownLatch readyLatch = new CountDownLatch(tasks.size());
        CountDownLatch startLatch = new CountDownLatch(1);
        List<Future<UserDTO>> futures = new ArrayList<>();

        try {
            for (Callable<UserDTO> task : tasks) {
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
            for (Future<UserDTO> future : futures) {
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