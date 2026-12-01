package es.urjc.code.yosoytupadel.backend.unit.service;

import es.urjc.code.yosoytupadel.backend.dto.CourtDTO;
import es.urjc.code.yosoytupadel.backend.dto.CourtMapper;
import es.urjc.code.yosoytupadel.backend.dto.PreCourtDTO;
import es.urjc.code.yosoytupadel.backend.entities.Court;
import es.urjc.code.yosoytupadel.backend.entities.CourtType;
import es.urjc.code.yosoytupadel.backend.entities.SurfaceType;
import es.urjc.code.yosoytupadel.backend.repository.CourtRepository;
import es.urjc.code.yosoytupadel.backend.service.CourtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.AssertionsForClassTypes.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CourtServiceTest {

    @Mock
    private CourtRepository courtRepository;

    @Mock
    private CourtMapper mapper;

    @InjectMocks
    private CourtService courtService;

    private Court court1;
    private Court court2;
    private CourtDTO courtDTO1;

    private PreCourtDTO preCourtDTO1;
    private PreCourtDTO preCourtDTO2;

    @BeforeEach
    void setUp() {

        court1 = new Court( "Alameda de Osuna", 8.0, CourtType.INDOOR, SurfaceType.GLASS, null, null);
        court1.setId(1L);
        court2 = new Court( "Coslada", 7.0, CourtType.INDOOR, SurfaceType.WALL, null, null);
        court2.setId(2L);

        courtDTO1 = new CourtDTO( 1L,"Alameda de Osuna", 8.0, CourtType.INDOOR, SurfaceType.GLASS, true, null, null );

        preCourtDTO1 = new PreCourtDTO(1L, "Alameda de Osuna", true, null, null);
        preCourtDTO2 = new PreCourtDTO(2L, "Coslada", true, null, null);

    }

    @Test
    void getCourts_ShouldMapTheRequestedPage() {
        var pageable = PageRequest.of(0, 10);
        List<Court> courts = Arrays.asList(court1, court2);
        when(courtRepository.findAll(pageable))
                .thenReturn(new PageImpl<>(courts, pageable, courts.size()));
        when(mapper.toPreDTO(court1)).thenReturn(preCourtDTO1);
        when(mapper.toPreDTO(court2)).thenReturn(preCourtDTO2);

        var result = courtService.getCourts(pageable);

        assertThat(result.getContent()).containsExactly(preCourtDTO1, preCourtDTO2);
        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.getSize()).isEqualTo(10);
        assertThat(result.isLast()).isTrue();
        verify(courtRepository).findAll(pageable);
        verify(mapper).toPreDTO(court1);
        verify(mapper).toPreDTO(court2);
    }

    @Test
    void getCourtById() {
        when(courtRepository.findById(1L)).thenReturn(Optional.of(court1));
        when(mapper.toDTO(court1)).thenReturn(courtDTO1);

        Optional<CourtDTO> result = courtService.getCourtById(1L);

        assertThat(result).isPresent();
        assertThat(result).contains(courtDTO1);
        verify(courtRepository, times(1)).findById(1L);
    }

    @Test
    void getCourtById_WhenCourtDoesNotExist() {
        when(courtRepository.findById(99L)).thenReturn(Optional.empty());

        Optional<CourtDTO> result = courtService.getCourtById(99L);

        assertThat(result).isEmpty();
        verify(courtRepository, times(1)).findById(99L);
    }

    @Test
    void createCourt() {
        CourtDTO newCourtDTO = new CourtDTO(null, "Coslada", 8.0, CourtType.INDOOR, SurfaceType.GLASS, true, null, null);
        Court newCourt = new Court("Alameda de Osuna", 8.0, CourtType.INDOOR, SurfaceType.GLASS, null, null);

        Court savedCourt = new Court("Coslada", 8.0, CourtType.INDOOR, SurfaceType.GLASS, null, null);
        savedCourt.setId(3L);
        CourtDTO savedCourtDTO = new CourtDTO(3L, "Coslada", 8.0, CourtType.INDOOR, SurfaceType.GLASS,true, null, null);

        // Simulamos el flujo completo: DTO -> Entidad -> Repo -> Entidad guardada -> DTO guardado
        when(mapper.toDomain(newCourtDTO)).thenReturn(newCourt);
        when(courtRepository.save(newCourt)).thenReturn(savedCourt);
        when(mapper.toDTO(savedCourt)).thenReturn(savedCourtDTO);

        CourtDTO result = courtService.createCourt(newCourtDTO);

        assertThat(result.id()).isEqualTo(3L);
        assertThat(result.name()).isEqualTo("Coslada");
        verify(courtRepository, times(1)).save(newCourt);
    }

    @Test
    void deleteCourt_WhenCourtDoesNotExist_ShouldThrowNotFoundException() {
        when(courtRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> courtService.deleteCourt(99L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Court not found");
    }

    @Test
    void updatePrice_WhenCourtDoesNotExist_ShouldThrowNotFoundException() {
        // Given
        when(courtRepository.findById(99L)).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> courtService.updatePrice(99L, 10.0))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Court not found");
        verify(courtRepository, never()).save(any());
    }

    @Test
    void updateCourt_WhenCourtDoesNotExist_ShouldThrowNotFoundException() {
        // Given
        when(courtRepository.findById(99L)).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> courtService.updateCourt(99L, courtDTO1))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Court not found");
        verify(mapper, never()).toDomain(any());
        verify(courtRepository, never()).save(any());
    }

    @Test
    void deleteCourt_WhenCourtExists_ShouldDeleteAndReturnMappedCourt() {
        // Given
        when(courtRepository.findById(1L)).thenReturn(Optional.of(court1));
        when(mapper.toDTO(court1)).thenReturn(courtDTO1);

        // When
        CourtDTO result = courtService.deleteCourt(1L);

        // Then
        assertThat(result).isEqualTo(courtDTO1);
        verify(courtRepository).deleteById(1L);
    }
}
