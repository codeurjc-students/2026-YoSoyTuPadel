package es.urjc.code.yosoytupadel.backend.integration.concurrency;

import es.urjc.code.yosoytupadel.backend.BaseIntegrationTest;
import es.urjc.code.yosoytupadel.backend.entities.*;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.CourtRepository;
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

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;

class BookingConcurrencyIntegrationTest extends BaseIntegrationTest {

    private static final int CONCURRENT_USERS = 50;
    private static final String TEST_PASSWORD = "pass";

    @LocalServerPort
    private int port;

    @Autowired
    private BookingRepository bookingRepository;
    @Autowired
    private CourtRepository courtRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        RestAssured.port = port;
        RestAssured.baseURI = "https://localhost";
        RestAssured.useRelaxedHTTPSValidation();

        bookingRepository.deleteAll();
        courtRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void createMatchBooking_With50ConcurrentUsers_OnlyOneCreatedAnd49Conflict() throws Exception {
        Court court = courtRepository.save(
                new Court("Pista 50 Usuarios", 12.0, CourtType.INDOOR, SurfaceType.GLASS, null, null)
        );
        List<String> authTokens = createUsersAndLogin(CONCURRENT_USERS, "match-50");

        LocalDate bookingDate = LocalDate.now().plusDays(5);
        Map<String, Object> payload = Map.of(
                "bookingDate", bookingDate.toString(),
                "startTime", "10:00:00",
                "endTime", "11:00:00",
                "courtId", court.getId()
        );

        HttpConcurrencyResult result = sendConcurrentBookingRequests(authTokens, payload);

        assertThat(result.other()).as("Unexpected responses: %s", result.unexpectedResponses()).isZero();
        assertThat(result.created()).isEqualTo(1);
        assertThat(result.conflict()).isEqualTo(CONCURRENT_USERS - 1);
        assertThat(bookingRepository.findActiveCourtBookings(court.getId(), bookingDate)).hasSize(1);
    }

    @Test
    void createTrainingBooking_With50ConcurrentUsers_OnlyOneCreatedAnd49Conflict() throws Exception {
        User coach = new User();
        coach.setName("Coach 50 Usuarios");
        coach.setEmail("coach-50@test.com");
        coach.setEncodedPassword(passwordEncoder.encode(TEST_PASSWORD));
        coach.setRole(UserRole.COACH);
        coach.setSessionPrice(30.0);
        coach = userRepository.save(coach);

        List<String> authTokens = createUsersAndLogin(CONCURRENT_USERS, "training-50");

        LocalDate bookingDate = LocalDate.now().plusDays(6);
        Map<String, Object> payload = Map.of(
                "bookingDate", bookingDate.toString(),
                "startTime", "11:00:00",
                "endTime", "13:00:00",
                "coachId", coach.getId()
        );

        HttpConcurrencyResult result = sendConcurrentBookingRequests(authTokens, payload);

        assertThat(result.other()).as("Unexpected responses: %s", result.unexpectedResponses()).isZero();
        assertThat(result.created()).isEqualTo(1);
        assertThat(result.conflict()).isEqualTo(CONCURRENT_USERS - 1);
        assertThat(bookingRepository.findActiveCoachBookings(coach.getId(), bookingDate)).hasSize(1);
    }

    private List<String> createUsersAndLogin(int count, String prefix) {
        String encodedPassword = passwordEncoder.encode(TEST_PASSWORD);
        List<User> users = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            users.add(new User(prefix + "-" + i + "@test.com", encodedPassword, UserRole.USER));
        }
        userRepository.saveAll(users);

        List<String> tokens = new ArrayList<>(count);
        for (User user : users) {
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
            tokens.add(token);
        }
        return tokens;
    }

    private HttpConcurrencyResult sendConcurrentBookingRequests(
            List<String> authTokens,
            Map<String, Object> payload
    ) throws InterruptedException {
        ExecutorService executor = Executors.newFixedThreadPool(authTokens.size());
        CountDownLatch readyLatch = new CountDownLatch(authTokens.size());
        CountDownLatch startLatch = new CountDownLatch(1);
        List<Future<?>> futures = new ArrayList<>(authTokens.size());

        AtomicInteger created = new AtomicInteger();
        AtomicInteger conflict = new AtomicInteger();
        AtomicInteger other = new AtomicInteger();
        Queue<String> unexpectedResponses = new ConcurrentLinkedQueue<>();

        try {
            for (String token : authTokens) {
                futures.add(executor.submit(() -> {
                    readyLatch.countDown();
                    startLatch.await();

                    Response response = given()
                            .contentType(ContentType.JSON)
                            .cookie("AuthToken", token)
                            .body(payload)
                            .when()
                            .post("/api/v1/bookings");

                    int status = response.getStatusCode();
                    if (status == HttpStatus.CREATED.value()) {
                        created.incrementAndGet();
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
            return new HttpConcurrencyResult(created.get(), conflict.get(), other.get(), List.copyOf(unexpectedResponses));
        } finally {
            executor.shutdownNow();
        }
    }

    private record HttpConcurrencyResult(int created, int conflict, int other, List<String> unexpectedResponses) {}
}