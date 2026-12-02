package es.urjc.code.yosoytupadel.backend.config;

import es.urjc.code.yosoytupadel.backend.entities.*;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.CourtRepository;
import es.urjc.code.yosoytupadel.backend.repository.RacketRepository;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import javax.sql.rowset.serial.SerialBlob;
import java.io.IOException;
import java.io.InputStream;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Service
@ConditionalOnProperty(name = "app.load-sample-data", havingValue = "true")
public class DataBaseInitializer implements CommandLineRunner {

    private final RacketRepository racketRepository;
    private final CourtRepository courtRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataBaseInitializer(
            RacketRepository racketRepository,
            CourtRepository courtRepository,
            BookingRepository bookingRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.racketRepository = racketRepository;
        this.courtRepository = courtRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws IOException, SQLException {
        if (userRepository.count() > 0) {
            return; //sentinel pattern
        }
        try {
            seedUsers();
            seedRackets();
            seedCourts();
            seedBookings();
        } catch (Exception e) {
            throw new RuntimeException("Error initializing test data", e);
        }
    }

    private void seedUsers() throws IOException, SQLException {
        List<User> newUsers = new ArrayList<>();

        //admin
        User admin = new User(
                "Administrador",
                null,
                "admin@yosoytupadel.com",
                passwordEncoder.encode("admin"),
                UserRole.ADMIN
        );
        admin.setProfilePicture(imageBlob("static/images/adminProfilePicture.png"));
        newUsers.add(admin);

        // principal student
        User student = new User(
                "Victor",
                "victorcc02",
                "victor@alumno.com",
                passwordEncoder.encode("pass"),
                UserRole.USER
        );
        student.setProfilePicture(imageBlob("static/images/profile-picture-default.jpg"));
        student.setBaseLevel(1.5);
        student.setSkillLevel(1.5);
        newUsers.add(student);

        // more students
        List<StudentSample> students = List.of(
                new StudentSample("Laura", "laura_p", "laura.perez@alumno.com", 1.5),
                new StudentSample("Alejandro", "alex_g", "alejandro.garcia@alumno.com", 2.0),
                new StudentSample("Carmen", "carmen_r", "carmen.rodriguez@alumno.com", 1.0),
                new StudentSample("David", "david_m", "david.martin@alumno.com", 2.5),
                new StudentSample("Sara", "sara_f", "sara.fernandez@alumno.com", 1.5),
                new StudentSample(" Rubén", "ruben_l", "ruben.lopez@alumno.com", 2.0),
                new StudentSample("Irene", "irene_s", "irene.sanchez@alumno.com", 1.0),
                new StudentSample("Daniel", "dani_h", "daniel.hernandez@alumno.com", 2.5),
                new StudentSample(" Alba", "alba_d", "alba.diaz@alumno.com", 1.5)
        );
        for (StudentSample sample : students) {
            User extraUser = new User(
                    sample.name().trim(),
                    sample.nickname().trim(),
                    sample.email(),
                    passwordEncoder.encode("pass"),
                    UserRole.USER
            );
            extraUser.setProfilePicture(imageBlob("static/images/profile-picture-default.jpg"));
            extraUser.setBaseLevel(sample.level());
            extraUser.setSkillLevel(sample.level());
            newUsers.add(extraUser);
        }

        //coaches
        List<CoachSample> coaches = List.of(
                new CoachSample("Juan Perez", "coach@yosoytupadel.com", 1, 35.0, "entrenador1.jpg"),
                new CoachSample("Lucía Martín", "lucia.coach@yosoytupadel.com", 2, 38.0, "entrenador2.jpg"),
                new CoachSample("Carlos Ruiz", "carlos.coach@yosoytupadel.com", 3, 40.0, "entrenador3.jpg"),
                new CoachSample("Marta Sánchez", "marta.coach@yosoytupadel.com", 1, 36.0, "entrenador4.jpg"),
                new CoachSample("Diego López", "diego.coach@yosoytupadel.com", 2, 42.0, "entrenador5.jpg"),
                new CoachSample("Paula Gómez", "paula.coach@yosoytupadel.com", 3, 37.0, "entrenador6.jpg"),
                new CoachSample("Álvaro Pérez", "alvaro.coach@yosoytupadel.com", 1, 39.0, "entrenador7.jpg"),
                new CoachSample("Elena Torres", "elena.coach@yosoytupadel.com", 2, 41.0, "entrenador8.jpg"),
                new CoachSample("Sergio Ramos", "sergio.coach@yosoytupadel.com", 3, 44.0, "entrenador9.jpg")
        );
        for (CoachSample sample : coaches) {
            User coach = new User(
                    sample.email(),
                    passwordEncoder.encode("coach"),
                    UserRole.COACH,
                    sample.name()
            );
            coach.setSkillLevel((double) sample.skillLevel());
            coach.setSessionPrice(sample.sessionPrice());
            coach.setProfilePicture(imageBlob("static/images/" + sample.imageName()));
            newUsers.add(coach);
        }

        userRepository.saveAll(newUsers);
    }

    private void seedRackets() throws IOException, SQLException {
        List<RacketSample> samples = List.of(
                new RacketSample("Nox", "ML10 Pro Cup", "Pala redonda de control y amplio punto dulce, asociada a Miguel Lamperti.", 5.0, 5, "NoxML10.png"),
                new RacketSample("Nox", "AT10 Genius 18K Alum", "Pala polivalente de la gama AT10 con carbono 18K y tacto equilibrado.", 8.0, 1, "Nox-Genius-18k.jpg"),
                new RacketSample("Nox", "AT10 Genius Attack 18K", "Formato diamante para jugadores avanzados que buscan potencia.", 8.5, 3, "Nox-Genius-Attack-18K.jpg"),
                new RacketSample("Nox", "AT10 Luxury Genius 12K", "Pala polivalente con carbono 12K y balance medio.", 7.5, 3, "Nox-Luxury-Genius-12K.jpg"),
                new RacketSample("Nox", "ML10 Luxury Bahia 12K", "Pala de control y salida de bola con formato redondo.", 7.0, 2, "Nox-Luxury-Bahia-12K.jpg"),
                new RacketSample("Bullpadel", "Vertex 04", "Pala de potencia con forma de diamante y balance alto.", 7.5, 5, "BullVertex04.jpg"),
                new RacketSample("Bullpadel", "Hack 04", "Pala de potencia con formato diamante, diseñada para juego ofensivo.", 8.0, 3, "BullHack04.jpg"),
                new RacketSample("Bullpadel", "Neuron 02", "Pala polivalente de tacto firme y formato híbrido.", 7.5, 2, "BullNeuron02.jpg"),
                new RacketSample("Bullpadel", "Ionic Power", "Pala de potencia para jugadores de nivel intermedio y avanzado.", 6.0, 4, "BullIonicPower.jpg"),
                new RacketSample("Bullpadel", "Flow", "Pala ligera y manejable de formato diamante.", 5.5, 3, "BullFlow.jpg"),
                new RacketSample("Adidas", "Metalbone HRD", "Pala de potencia con estructura rígida y sistema de pesos ajustables.", 8.0, 4, "AdidasMetalbone.jpg"),
                new RacketSample("Adidas", "Metalbone Carbon", "Pala polivalente con carbono y balance orientado al ataque.", 7.0, 3, "AdidasMetalboneCarbon.jpg"),
                new RacketSample("Adidas", "Metalbone Team", "Pala de forma diamante para jugadores que buscan potencia accesible.", 5.5, 4, "AdidasMetalboneTeam.jpg"),
                new RacketSample("Adidas", "Adipower Multiweight CTRL", "Pala de control con pesos personalizables.", 8.0, 2, "AdidasAdipowerMultiweightCTRL.jpg"),
                new RacketSample("Head", "Extreme Pro", "Pala de potencia en forma de diamante para jugadores avanzados.", 6.0, 3, "HeadExtreme.png"),
                new RacketSample("Head", "Speed Pro X", "Pala polivalente con equilibrio entre velocidad, control y potencia.", 7.5, 3, "HeadSpeedProX.jpg"),
                new RacketSample("Head", "Radical Motion", "Pala ligera de control para jugadores que priorizan maniobrabilidad.", 6.5, 2, "HeadRadicalMotion.jpg"),
                new RacketSample("Head", "Evo Speed", "Pala cómoda y manejable para iniciación y nivel intermedio.", 3.5, 5, "HeadEvoSpeed.jpg"),
                new RacketSample("Babolat", "Technical Viper", "Pala de potencia con forma de diamante para juego técnico ofensivo.", 8.0, 3, "BabolatTechnicalViper.jpg"),
                new RacketSample("Babolat", "Air Viper", "Pala ligera y rápida para jugadores dinámicos.", 7.5, 2, "BabolatAirViper.jpg"),
                new RacketSample("Babolat", "Counter Viper", "Pala de control y precisión con amplio punto dulce.", 7.5, 3, "BabolatCounterViper.jpg"),
                new RacketSample("Babolat", "Technical Veron", "Pala de potencia con tacto más elástico y manejable.", 6.5, 3, "BabolatTechnicalVeron.jpg"),
                new RacketSample("Wilson", "Bela Pro V2.5", "Pala de potencia y precisión desarrollada para juego avanzado.", 8.5, 2, "WilsonBelaProV2-5.jpg"),
                new RacketSample("Wilson", "Blade Pro V3", "Pala polivalente de tacto firme con buena precisión.", 7.5, 3, "WilsonBladeProV3.jpg"),
                new RacketSample("Siux", "Electra ST3", "Pala polivalente con balance medio y respuesta ofensiva.", 8.0, 2, "SiuxElectraST3.jpg"),
                new RacketSample("Siux", "Diablo Revolution Pro 3", "Pala híbrida para jugadores que combinan control y potencia.", 8.0, 2, "SiuxDiabloRevolutionPro3.jpg"),
                new RacketSample("Babolat", "Air Veron", "Pala ligera y manejable para un juego rápido y ofensivo.", 6.5, 3, "BabolatAirVeron.jpg"),
                new RacketSample("Head", "Speed Motion", "Pala polivalente ligera con buen equilibrio entre control y potencia.", 7.0, 2, "HeadSpeedMotion.jpg"),
                new RacketSample("StarVie", "Triton Pro", "Pala de potencia con forma de lágrima y balance alto.", 8.0, 2, "Triton-Pro.jpg"),
                new RacketSample("Bullpadel", "Hack 03", "Pala de potencia de formato diamante para jugadores ofensivos.", 7.5, 3, "Bull-Hack-03.jpg")
        );

        List<Racket> newRackets = new ArrayList<>();
        for (RacketSample sample : samples) {
            Racket racket = new Racket(sample.brand(), sample.name(), sample.description(), sample.pricePerDay());
            racket.setStock(sample.stock());
            racket.setImage(imageBlob("static/images/" + sample.imageName()));
            newRackets.add(racket);
        }

        racketRepository.saveAll(newRackets);
    }

    private void seedCourts() {
        List<Court> newCourts = List.of(
                new Court("Chamberí", 9.0, CourtType.INDOOR, SurfaceType.GLASS, 40.443494901608354, -3.706805964375021),
                new Court("Retiro", 8.0, CourtType.OUTDOOR, SurfaceType.GLASS, 40.41260421247807, -3.6861022277485462),
                new Court("Chamartín", 10.0, CourtType.INDOOR, SurfaceType.GLASS, 40.46364552414092, -3.667400708385035),
                new Court("Arganzuela", 7.0, CourtType.OUTDOOR, SurfaceType.WALL, 40.39794624153827, -3.6946583629527683),
                new Court("Salamanca", 11.0, CourtType.INDOOR, SurfaceType.GLASS, 40.429895586282605, -3.668150982265448),
                new Court("Tetuán", 8.0, CourtType.INDOOR, SurfaceType.WALL, 40.46599673026202, -3.693027394990555),
                new Court("Moncloa-Aravaca", 7.0, CourtType.OUTDOOR, SurfaceType.GLASS, 40.44635996782728, -3.7431779655921518),
                new Court("Fuencarral-El Pardo", 8.0, CourtType.INDOOR, SurfaceType.GLASS, 40.49277533346595, -3.7563375600657776),
                new Court("Latina", 6.0, CourtType.OUTDOOR, SurfaceType.WALL, 40.38674026150156, -3.7702116769738505),
                new Court("Carabanchel", 7.0, CourtType.INDOOR, SurfaceType.GLASS, 40.39369350166775, -3.7187832377299164),
                new Court("Usera", 6.0, CourtType.OUTDOOR, SurfaceType.WALL, 40.36746583830209, -3.689794772549691),
                new Court("Puente de Vallecas", 6.0, CourtType.INDOOR, SurfaceType.GLASS, 40.3843373948564, -3.6574457120507278),
                new Court("Moratalaz", 7.0, CourtType.OUTDOOR, SurfaceType.GLASS, 40.40109386185984, -3.6163757362306246),
                new Court("Ciudad Lineal", 8.0, CourtType.INDOOR, SurfaceType.WALL, 40.4356476154174, -3.629936664586638),
                new Court("Hortaleza", 9.0, CourtType.INDOOR, SurfaceType.GLASS, 40.45937007835342, -3.6209106249524843),
                new Court("Villaverde", 6.0, CourtType.OUTDOOR, SurfaceType.WALL, 40.33962897693069, -3.696998294054047),
                new Court("Alameda de Osuna", 9.0, CourtType.INDOOR, SurfaceType.GLASS, 40.45498882266159, -3.5972294468134045),
                new Court("Barajas", 8.0, CourtType.OUTDOOR, SurfaceType.GLASS, 40.462956605663905, -3.587446569857184),
                new Court("San Blas-Canillejas", 7.0, CourtType.INDOOR, SurfaceType.WALL, 40.42978108396497, -3.614957679380132),
                new Court("Vicálvaro", 6.0, CourtType.OUTDOOR, SurfaceType.GLASS, 40.3968248672552, -3.5909221000497857)
        );

        courtRepository.saveAll(newCourts);
    }

    private void seedBookings() {
        if (bookingRepository.count() > 0) {
            return;
        }

        User student = userRepository.findByEmail("victor@alumno.com").orElse(null);
        List<User> coaches = userRepository.findAllByRole(UserRole.COACH, Pageable.unpaged()).getContent();
        List<Court> courts = courtRepository.findAll();
        List<User> allStudents = userRepository.findAllByRole(UserRole.USER, Pageable.unpaged()).getContent();
        if (student == null || coaches.size() < 3 || courts.size() < 4) {
            return;
        }

        LocalDate today = LocalDate.now();
        List<Booking> bookings = new ArrayList<>();

        // Pending bookings (future dates, PENDING status by default)
        bookings.add(new Booking(today.plusDays(1), LocalTime.of(10, 0), LocalTime.of(11, 0),
                courts.get(0).getCourtPrice(), student, courts.get(0)));
        bookings.add(new Booking(today.plusDays(2), LocalTime.of(18, 0), LocalTime.of(19, 0),
                courts.get(1).getCourtPrice(), student, courts.get(1)));
        bookings.add(new Booking(today.plusDays(4), LocalTime.of(16, 30), LocalTime.of(17, 30),
                courts.get(2).getCourtPrice(), student, courts.get(2)));
        bookings.add(new Booking(today.plusDays(6), LocalTime.of(19, 0), LocalTime.of(20, 0),
                courts.get(3).getCourtPrice(), student, courts.get(3)));
        bookings.add(new Booking(today.plusDays(3), LocalTime.of(9, 0), LocalTime.of(10, 0),
                coaches.get(0).getSessionPrice(), student, coaches.get(0)));
        bookings.add(new Booking(today.plusDays(5), LocalTime.of(17, 0), LocalTime.of(18, 0),
                coaches.get(2).getSessionPrice(), student, coaches.get(2)));

        // Completed unrated bookings (past dates, COMPLETED status and null score)
        bookings.add(completedMatch(today.minusDays(2), LocalTime.of(17, 0), student, courts.get(0)));
        bookings.add(completedMatch(today.minusDays(5), LocalTime.of(19, 30), student, courts.get(1)));
        bookings.add(completedMatch(today.minusWeeks(1), LocalTime.of(11, 0), student, courts.get(2)));
        bookings.add(completedMatch(today.minusDays(11), LocalTime.of(20, 0), student, courts.get(3)));
        bookings.add(completedTraining(today.minusDays(3), LocalTime.of(10, 0), student, coaches.get(0), null));
        bookings.add(completedTraining(today.minusDays(6), LocalTime.of(18, 0), student, coaches.get(1), null));
        bookings.add(completedTraining(today.minusDays(9), LocalTime.of(12, 0), student, coaches.get(2), null));

        // Completed and rated bookings (past training sessions with integer score 0-10)
        bookings.add(completedTraining(today.minusDays(8), LocalTime.of(11, 0), student, coaches.get(1), "8"));
        bookings.add(completedTraining(today.minusWeeks(2), LocalTime.of(16, 0), student, coaches.get(0), "9"));
        bookings.add(completedTraining(today.minusWeeks(3), LocalTime.of(18, 30), student, coaches.get(2), "7"));

        // Additional bookings to populate coach and admin dashboards
        for (int i = 0; i < allStudents.size(); i++) {
            User peer = allStudents.get(i);
            if (peer.getId() != null && peer.getId().equals(student.getId())) {
                continue;
            }
            Court court = courts.get(i % courts.size());
            User coach = coaches.get(i % coaches.size());
            long offset = (i % 7L) + 1L;

            // Future pending bookings
            bookings.add(new Booking(today.plusDays(offset), LocalTime.of(11, 0), LocalTime.of(12, 0),
                    court.getCourtPrice(), peer, court));
            bookings.add(new Booking(today.plusDays(offset + 1L), LocalTime.of(17, 0), LocalTime.of(18, 0),
                    coach.getSessionPrice(), peer, coach));

            // Past completed bookings (matches are always unrated; trainings alternate)
            String trainingScore = (i % 2 == 0) ? null : String.valueOf(6 + (i % 5));
            bookings.add(completedTraining(today.minusDays(offset + 1L), LocalTime.of(18, 0), peer, coach, trainingScore));
            bookings.add(completedMatch(today.minusDays(offset + 2L), LocalTime.of(19, 0), peer, court));
        }

        bookingRepository.saveAll(bookings);
    }

    private Booking completedMatch(LocalDate date, LocalTime startTime, User user, Court court) {
        Booking booking = new Booking(date, startTime, startTime.plusHours(1), court.getCourtPrice(), user, court);
        booking.setStatus(BookingStatus.COMPLETED);
        return booking;
    }

    private Booking completedTraining(LocalDate date, LocalTime startTime, User user, User coach, String score) {
        Booking booking = new Booking(date, startTime, startTime.plusHours(1), coach.getSessionPrice(), user, coach);
        booking.setStatus(BookingStatus.COMPLETED);
        booking.setScore(score);
        return booking;
    }

    private java.sql.Blob imageBlob(String classpath) throws IOException, SQLException {
        ClassPathResource image = new ClassPathResource(classpath);
        try (InputStream inputStream = image.getInputStream()) {
            return new SerialBlob(inputStream.readAllBytes());
        }
    }

    private record CoachSample(
            String name,
            String email,
            int skillLevel,
            double sessionPrice,
            String imageName
    ) {}

    private record RacketSample(
            String brand,
            String name,
            String description,
            double pricePerDay,
            int stock,
            String imageName
    ) {}

    private record StudentSample(
            String name,
            String nickname,
            String email,
            double level
    ) {}
}
