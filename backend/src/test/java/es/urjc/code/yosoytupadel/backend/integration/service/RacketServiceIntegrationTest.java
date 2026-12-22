package es.urjc.code.yosoytupadel.backend.integration.service;

import es.urjc.code.yosoytupadel.backend.BaseIntegrationTest;
import es.urjc.code.yosoytupadel.backend.dto.PreRacketDTO;
import es.urjc.code.yosoytupadel.backend.dto.RacketDTO;
import es.urjc.code.yosoytupadel.backend.entities.Racket;
import es.urjc.code.yosoytupadel.backend.repository.RacketRepository;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import es.urjc.code.yosoytupadel.backend.service.RacketService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Testcontainers
class RacketServiceIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private RacketService racketService;
    @Autowired
    private RacketRepository racketRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private BookingRepository bookingRepository;

    @BeforeEach
    void setUp() {
        bookingRepository.deleteAll();
        userRepository.deleteAll();
        userRepository.flush();
        racketRepository.deleteAll();

        Racket racket1 = new Racket("Babolat", "Pure Aero", "Buen control", 10.5);
        Racket racket2 = new Racket("Wilson", "Blade", "Mucha fuerza de golpeo", 15.0);

        racketRepository.saveAll(List.of(racket1, racket2));
    }

    @Test
    void getAllRackets_ShouldReturnAllRacketsFromDatabase() {

        var result = racketService.getRackets(PageRequest.of(0, 10));

        assertThat(result.getContent()).hasSize(2);
        assertThat(result.getContent()).extracting(PreRacketDTO::brand)
                .containsExactlyInAnyOrder("Babolat", "Wilson");
        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.isLast()).isTrue();
    }

    @Test
    void getRacketById_ShouldReturnCorrectRacket() {

        Racket saved = racketRepository.findAll().get(0);
        Long id = saved.getId();

        Optional<RacketDTO> result = racketService.getRacketById(id);

        assertThat(result).isPresent();
        assertThat(result.get().brand()).isEqualTo(saved.getBrand());
        assertThat(result.get().name()).isEqualTo(saved.getName());
    }

    @Test
    void updateRacket_ShouldPreserveImagePathAndStockWhenNull() throws Exception {
        Racket racket = racketRepository.findAll().get(0);
        byte[] imageBytes = new byte[]{1, 2, 3, 4};
        racket.setImage(new javax.sql.rowset.serial.SerialBlob(imageBytes));
        racket.setRacketImagePath("/images/test-racket.png");
        racket.setStock(4);
        racket = racketRepository.save(racket);

        RacketDTO updateDTO = new RacketDTO(
                racket.getId(), racket.getBrand(), "Pure Aero Updated", "Nuevo control", 14.0, null
        );

        RacketDTO updated = racketService.updateRacket(racket.getId(), updateDTO);

        assertThat(updated.name()).isEqualTo("Pure Aero Updated");
        assertThat(updated.description()).isEqualTo("Nuevo control");
        assertThat(updated.pricePerDay()).isEqualTo(14.0);
        assertThat(updated.stock()).isEqualTo(4);

        Racket persisted = racketRepository.findById(racket.getId()).orElseThrow();
        assertThat(persisted.getStock()).isEqualTo(4);
        assertThat(persisted.getRacketImagePath()).isEqualTo("/images/test-racket.png");
        assertThat(persisted.getImage().getBinaryStream().readAllBytes()).isEqualTo(imageBytes);
    }
}
