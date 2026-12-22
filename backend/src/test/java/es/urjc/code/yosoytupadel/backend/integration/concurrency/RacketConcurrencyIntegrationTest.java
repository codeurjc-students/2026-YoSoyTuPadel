package es.urjc.code.yosoytupadel.backend.integration.concurrency;

import es.urjc.code.yosoytupadel.backend.BaseIntegrationTest;
import es.urjc.code.yosoytupadel.backend.entities.Racket;
import es.urjc.code.yosoytupadel.backend.entities.User;
import es.urjc.code.yosoytupadel.backend.entities.UserRole;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.RacketRepository;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;

class RacketConcurrencyIntegrationTest extends BaseIntegrationTest {

    private static final int CONCURRENT_USERS = 25;
    private static final int INITIAL_STOCK = 5;
    private static final String TEST_PASSWORD = "pass";

    @LocalServerPort
    private int port;

    @Autowired
    private BookingRepository bookingRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private RacketRepository racketRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        RestAssured.port = port;
        RestAssured.baseURI = "https://localhost";
        RestAssured.useRelaxedHTTPSValidation();

        bookingRepository.deleteAll();
        userRepository.deleteAll();
        userRepository.flush();
        racketRepository.deleteAll();
    }

    @Test
    void rentRacket_With25ConcurrentUsersAndStock5_Exactly5SucceedAnd20Conflict() throws Exception {
        Racket racket = new Racket("Bullpadel", "Vertex 04", "Concurrency test", 20.0);
        racket.setStock(INITIAL_STOCK);
        racket = racketRepository.save(racket);

        List<AuthenticatedUser> users = createUsersAndLogin(CONCURRENT_USERS, "racket-25");

        HttpConcurrencyResult result = sendConcurrentRentalRequests(users, racket.getId());

        assertThat(result.other()).as("Unexpected responses: %s", result.unexpectedResponses()).isZero();
        assertThat(result.ok()).isEqualTo(INITIAL_STOCK);
        assertThat(result.conflict()).isEqualTo(CONCURRENT_USERS - INITIAL_STOCK);
        assertThat(racketRepository.findById(racket.getId()).orElseThrow().getStock()).isZero();
        assertThat(userRepository.findByRacketOrRacketHistoryContaining(racket, racket))
                .hasSize(INITIAL_STOCK);
    }

    private List<AuthenticatedUser> createUsersAndLogin(int count, String prefix) {
        String encodedPassword = passwordEncoder.encode(TEST_PASSWORD);
        List<User> users = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            users.add(new User(prefix + "-" + i + "@test.com", encodedPassword, UserRole.USER));
        }
        List<User> savedUsers = userRepository.saveAll(users);

        List<AuthenticatedUser> authenticatedUsers = new ArrayList<>(count);
        for (User user : savedUsers) {
            String token = given()
                    .contentType(ContentType.JSON)
                    .body(Map.of("email", user.getEmail(), "password", TEST_PASSWORD))
                    .when()
                    .post("/api/v1/auth/login")
                    .then()
                    .statusCode(HttpStatus.OK.value())
                    .extract()
                    .cookie("AuthToken");

            assertThat(token).isNotBlank();
            authenticatedUsers.add(new AuthenticatedUser(user.getId(), token));
        }
        return authenticatedUsers;
    }

    private HttpConcurrencyResult sendConcurrentRentalRequests(
            List<AuthenticatedUser> users,
            Long racketId
    ) throws InterruptedException {
        ExecutorService executor = Executors.newFixedThreadPool(users.size());
        CountDownLatch readyLatch = new CountDownLatch(users.size());
        CountDownLatch startLatch = new CountDownLatch(1);
        List<Future<?>> futures = new ArrayList<>(users.size());

        AtomicInteger ok = new AtomicInteger();
        AtomicInteger conflict = new AtomicInteger();
        AtomicInteger other = new AtomicInteger();
        Queue<String> unexpectedResponses = new ConcurrentLinkedQueue<>();

        try {
            for (AuthenticatedUser user : users) {
                futures.add(executor.submit(() -> {
                    readyLatch.countDown();
                    startLatch.await();

                    Response response = given()
                            .cookie("AuthToken", user.token())
                            .when()
                            .patch("/api/v1/users/{id}/racket/{racketId}", user.id(), racketId);

                    int status = response.getStatusCode();
                    if (status == HttpStatus.OK.value()) {
                        ok.incrementAndGet();
                    } else if (status == HttpStatus.CONFLICT.value()) {
                        conflict.incrementAndGet();
                    } else {
                        other.incrementAndGet();
                        unexpectedResponses.add(status + ": " + response.asString());
                    }
                    return null;
                }));
            }

            assertThat(readyLatch.await(10, TimeUnit.SECONDS)).isTrue();
            startLatch.countDown();

            for (Future<?> future : futures) {
                try {
                    future.get(30, TimeUnit.SECONDS);
                } catch (ExecutionException | TimeoutException e) {
                    other.incrementAndGet();
                    unexpectedResponses.add("EXCEPTION: " + e.getMessage());
                }
            }
            return new HttpConcurrencyResult(ok.get(), conflict.get(), other.get(), List.copyOf(unexpectedResponses));
        } finally {
            executor.shutdownNow();
        }
    }

    private record AuthenticatedUser(Long id, String token) {}
    private record HttpConcurrencyResult(int ok, int conflict, int other, List<String> unexpectedResponses) {}
}