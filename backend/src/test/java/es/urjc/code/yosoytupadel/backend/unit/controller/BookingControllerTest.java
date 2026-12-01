package es.urjc.code.yosoytupadel.backend.unit.controller;

import es.urjc.code.yosoytupadel.backend.controller.BookingController;
import es.urjc.code.yosoytupadel.backend.dto.BookingDTO;
import es.urjc.code.yosoytupadel.backend.dto.CoachBookingDTO;
import es.urjc.code.yosoytupadel.backend.dto.UserDTO;
import es.urjc.code.yosoytupadel.backend.entities.BookingStatus;
import es.urjc.code.yosoytupadel.backend.entities.BookingType;
import es.urjc.code.yosoytupadel.backend.service.BookingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = BookingController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = { es.urjc.code.yosoytupadel.backend.security.WebSecurityConfig.class, es.urjc.code.yosoytupadel.backend.security.jwt.JwtRequestFilter.class }
        )
)
@AutoConfigureMockMvc(addFilters = false)
class BookingControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private BookingService bookingService;

    private BookingDTO dto1;
    private BookingDTO dto2;

    @BeforeEach
    void setUp() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));

        dto1 = mock(BookingDTO.class);
        dto2 = mock(BookingDTO.class);
    }

    @Test
    void getAllBookings_ShouldReturnList() throws Exception {
        when(bookingService.getAllBookings(any(Pageable.class)))
                .thenReturn(new PageImpl<>(Arrays.asList(dto1, dto2), PageRequest.of(0, 10), 2));

        mockMvc.perform(get("/api/v1/bookings")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.last").value(true))
                .andExpect(jsonPath("$.size").value(10));

        verify(bookingService).getAllBookings(argThat(pageable ->
                pageable.getPageNumber() == 0 && pageable.getPageSize() == 10));
    }

    @Test
    void getAllBookings_WhenEmpty_ShouldReturnEmptyList() throws Exception {
        when(bookingService.getAllBookings(any(Pageable.class)))
                .thenReturn(new PageImpl<>(Collections.emptyList(), PageRequest.of(0, 10), 0));

        mockMvc.perform(get("/api/v1/bookings")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.last").value(true))
                .andExpect(jsonPath("$.size").value(10));

        verify(bookingService).getAllBookings(argThat(pageable ->
                pageable.getPageNumber() == 0 && pageable.getPageSize() == 10));
    }

    @Test
    void getReservedCourtSlots_ShouldReturnReservedTimesForDate() throws Exception {
        LocalDate date = LocalDate.now().plusDays(1);
        when(bookingService.getReservedCourtSlots(1L, date)).thenReturn(List.of(LocalTime.of(10, 0)));

        mockMvc.perform(get("/api/v1/bookings/courts/1/availability")
                        .param("date", date.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0]").value("10:00"));

        verify(bookingService).getReservedCourtSlots(1L, date);
    }

    @Test
    void getReservedCoachSlots_ShouldReturnReservedTimesForDate() throws Exception {
        LocalDate date = LocalDate.now().plusDays(1);
        when(bookingService.getReservedCoachSlots(3L, date)).thenReturn(List.of(LocalTime.of(11, 0)));

        mockMvc.perform(get("/api/v1/bookings/coaches/3/availability")
                        .param("date", date.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0]").value("11:00"));

        verify(bookingService).getReservedCoachSlots(3L, date);
    }

    @Test
    void getBooking_ShouldReturnBooking() throws Exception {
        when(bookingService.getBookingById(1L)).thenReturn(Optional.of(dto1));

        mockMvc.perform(get("/api/v1/bookings/1")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk());

        verify(bookingService, times(1)).getBookingById(1L);
    }

    @Test
    void getBooking_WhenNotFound_ShouldReturn404() throws Exception {
        when(bookingService.getBookingById(99L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v1/bookings/99")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound());

        verify(bookingService, times(1)).getBookingById(99L);
    }

    @Test
    void cancelBooking_ShouldReturnOk() throws Exception {
        BookingDTO cancelledDTO = new BookingDTO(1L, LocalDate.now().plusDays(1), LocalTime.of(10, 0), LocalTime.of(11, 0),
                20.0, BookingType.MATCH, BookingStatus.CANCELLED, null, 2L, 1L, null);
        when(bookingService.cancelBooking(1L)).thenReturn(cancelledDTO);

        mockMvc.perform(patch("/api/v1/bookings/1")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        verify(bookingService, times(1)).cancelBooking(1L);
    }

    @Test
    void createBooking_ShouldReturnLocationHeader() throws Exception {
        BookingDTO newBooking = new BookingDTO(null, LocalDate.now().plusDays(1), LocalTime.of(10, 0),
                LocalTime.of(11, 0), 20.0, BookingType.MATCH, BookingStatus.PENDING, null, 2L, 1L, null);
        BookingDTO savedBooking = new BookingDTO(7L, newBooking.bookingDate(), newBooking.startTime(),
                newBooking.endTime(), newBooking.bookingPrice(), newBooking.type(), newBooking.status(),
                newBooking.score(), newBooking.userId(), newBooking.courtId(), newBooking.coachId());
        when(bookingService.createBooking(any(BookingDTO.class))).thenReturn(savedBooking);

        mockMvc.perform(post("/api/v1/bookings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "bookingDate": "%s",
                                  "startTime": "10:00:00",
                                  "endTime": "11:00:00",
                                  "bookingPrice": 20.0,
                                  "type": "MATCH",
                                  "status": "PENDING",
                                  "userId": 2,
                                  "courtId": 1
                                }
                                """.formatted(newBooking.bookingDate())))
                .andExpect(status().isCreated())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string(HttpHeaders.LOCATION, org.hamcrest.Matchers.endsWith("/api/v1/bookings/7")));
    }

    @Test
    void getCoachBookings_ShouldUseAuthenticatedCoachId() throws Exception {
        // Given
        when(bookingService.getAuthenticatedCoachId()).thenReturn(3L);
        when(bookingService.getBookingsForCoach(eq(3L), isNull(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(Collections.emptyList(), PageRequest.of(0, 10), 0));

        // When / Then
        mockMvc.perform(get("/api/v1/bookings/coach"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0))
                .andExpect(jsonPath("$.last").value(true))
                .andExpect(jsonPath("$.size").value(10));
        verify(bookingService).getAuthenticatedCoachId();
        verify(bookingService).getBookingsForCoach(eq(3L), isNull(), any(Pageable.class));
    }

    @Test
    void getCoachBookings_WithSectionAndPaginationParams_ShouldDelegateToService() throws Exception {
        CoachBookingDTO item = new CoachBookingDTO(
                new BookingDTO(1L, LocalDate.now().plusDays(1), LocalTime.of(10, 0), LocalTime.of(12, 0),
                        35.0, BookingType.TRAINING, BookingStatus.PENDING, null, 2L, null, 3L),
                mock(UserDTO.class)
        );
        when(bookingService.getAuthenticatedCoachId()).thenReturn(3L);
        when(bookingService.getBookingsForCoach(3L, "pending", PageRequest.of(1, 5)))
                .thenReturn(new PageImpl<>(List.of(item), PageRequest.of(1, 5), 6));

        mockMvc.perform(get("/api/v1/bookings/coach")
                        .param("section", "pending")
                        .param("page", "1")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.number").value(1))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.totalElements").value(6))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.last").value(true));

        verify(bookingService).getBookingsForCoach(3L, "pending", PageRequest.of(1, 5));
    }

    @Test
    void getCoachBookings_WithCompletedSection_ShouldDelegateToService() throws Exception {
        when(bookingService.getAuthenticatedCoachId()).thenReturn(3L);
        when(bookingService.getBookingsForCoach(3L, "completed", PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        mockMvc.perform(get("/api/v1/bookings/coach").param("section", "completed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.last").value(true));

        verify(bookingService).getBookingsForCoach(3L, "completed", PageRequest.of(0, 10));
    }

    @Test
    void cancelBooking_ShouldDelegateToService() throws Exception {
        // Given
        when(bookingService.cancelBooking(1L)).thenReturn(dto1);

        // When / Then
        mockMvc.perform(patch("/api/v1/bookings/1"))
                .andExpect(status().isOk());
        verify(bookingService).cancelBooking(1L);
    }

    @Test
    void deleteBooking_ShouldDelegateToService() throws Exception {
        // Given
        when(bookingService.deleteBooking(1L)).thenReturn(dto1);

        // When / Then
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/bookings/1"))
                .andExpect(status().isOk());
        verify(bookingService).deleteBooking(1L);
    }

    @Test
    void getReservedCourtSlots_WhenDateIsInvalid_ShouldReturn400() throws Exception {
        // Given / When / Then
        mockMvc.perform(get("/api/v1/bookings/courts/1/availability").param("date", "invalid"))
                .andExpect(status().isBadRequest());
        verify(bookingService, never()).getReservedCourtSlots(anyLong(), any());
    }

    @Test
    void evaluateBooking_WhenValidScore_ShouldReturnOkWithCoachBookingDTO() throws Exception {
        BookingDTO evaluatedBooking = new BookingDTO(
                1L, LocalDate.now().minusDays(1), LocalTime.of(10, 0), LocalTime.of(12, 0),
                35.0, BookingType.TRAINING, BookingStatus.COMPLETED, "8", 2L, null, 3L
        );
        CoachBookingDTO responseDTO = new CoachBookingDTO(evaluatedBooking, mock(UserDTO.class));
        when(bookingService.evaluateTraining(1L, 8)).thenReturn(responseDTO);

        mockMvc.perform(patch("/api/v1/bookings/1/evaluation")
                        .param("score", "8")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.booking.id").value(1))
                .andExpect(jsonPath("$.booking.score").value("8"));

        verify(bookingService).evaluateTraining(1L, 8);
    }

    @Test
    void evaluateBooking_WhenScoreParamMissing_ShouldReturn400() throws Exception {
        mockMvc.perform(patch("/api/v1/bookings/1/evaluation")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest());

        verify(bookingService, never()).evaluateTraining(anyLong(), anyInt());
    }

    @Test
    void evaluateBooking_WhenAlreadyEvaluated_ShouldReturn409() throws Exception {
        when(bookingService.evaluateTraining(1L, 7))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "This training session has already been evaluated."));

        mockMvc.perform(patch("/api/v1/bookings/1/evaluation")
                        .param("score", "7")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isConflict());
    }
}