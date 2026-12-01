package es.urjc.code.yosoytupadel.backend.integration.service;

import es.urjc.code.yosoytupadel.backend.BaseIntegrationTest;
import es.urjc.code.yosoytupadel.backend.dto.CourtDTO;
import es.urjc.code.yosoytupadel.backend.dto.PreCourtDTO;
import es.urjc.code.yosoytupadel.backend.entities.Court;
import es.urjc.code.yosoytupadel.backend.entities.CourtType;
import es.urjc.code.yosoytupadel.backend.entities.SurfaceType;
import es.urjc.code.yosoytupadel.backend.repository.CourtRepository;
import es.urjc.code.yosoytupadel.backend.service.CourtService;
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
class CourtServiceIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private CourtService courtService;

    @Autowired
    private CourtRepository courtRepository;

    @BeforeEach
    void setUp() {
        courtRepository.deleteAll();

        Court court1 = new Court( "Alameda de Osuna", 8.0, CourtType.INDOOR, SurfaceType.GLASS, null, null);
        Court court2 = new Court( "Coslada", 7.0, CourtType.INDOOR, SurfaceType.WALL, null, null);

        courtRepository.saveAll(List.of(court1, court2));
    }

    @Test
    void getAllCourts_ShouldReturnAllCourtsFromDatabase() {

        var result = courtService.getCourts(PageRequest.of(0, 10));

        assertThat(result.getContent()).hasSize(2);
        assertThat(result.getContent()).extracting(PreCourtDTO::name)
                .containsExactlyInAnyOrder("Alameda de Osuna", "Coslada");
        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.isLast()).isTrue();
    }

    @Test
    void getCourtById_ShouldReturnCorrectCourt() {

        Court saved = courtRepository.findAll().get(0);
        Long id = saved.getId();

        Optional<CourtDTO> result = courtService.getCourtById(id);

        assertThat(result).isPresent();
        assertThat(result.get().name()).isEqualTo(saved.getName());
    }
}
