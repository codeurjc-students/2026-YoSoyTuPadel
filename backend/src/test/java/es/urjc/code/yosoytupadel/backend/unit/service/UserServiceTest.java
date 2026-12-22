package es.urjc.code.yosoytupadel.backend.unit.service;

import es.urjc.code.yosoytupadel.backend.dto.*;
import es.urjc.code.yosoytupadel.backend.entities.Racket;
import es.urjc.code.yosoytupadel.backend.entities.User;
import es.urjc.code.yosoytupadel.backend.entities.UserRole;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.RacketRepository;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import es.urjc.code.yosoytupadel.backend.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RacketRepository racketRepository;

    @Mock
    private UserMapper userMapper;

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    private User coach;
    private User student;
    private Racket racket;
    private CoachDTO coachDTO;
    private UserDTO studentDTO;

    @BeforeEach
    void setUp() {
        coach = new User();
        coach.setId(1L);
        coach.setName("Entrenador Pepe");
        coach.setRole(UserRole.COACH);
        coach.setSkillLevel(3.0);

        student = new User();
        student.setId(2L);
        student.setName("Alumno Juan");
        student.setRole(UserRole.USER);

        racket = new Racket("Head", "Alpha", "Control", 12.0);
        racket.setId(1L);
        racket.setStock(5);

        coachDTO = new CoachDTO(1L, "Entrenador Pepe", 3, 35.0);
        studentDTO = mock(UserDTO.class);
    }

    @Test
    void getAllUsers_ShouldReturnFilteredPage() {
        var pageable = PageRequest.of(0, 10);
        List<User> users = List.of(student);
        when(userRepository.findAllByRole(UserRole.USER, pageable))
                .thenReturn(new PageImpl<>(users, pageable, users.size()));
        when(userMapper.toDTO(student)).thenReturn(studentDTO);

        Page<UserDTO> result = userService.getAllUsers(UserRole.USER, pageable);

        assertThat(result.getContent()).containsExactly(studentDTO);
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.isLast()).isTrue();
        verify(userRepository).findAllByRole(UserRole.USER, pageable);
    }

    @Test
    void getAllUsers_WhenRoleIsNull_ShouldReturnUnfilteredPage() {
        var pageable = PageRequest.of(0, 10);
        List<User> users = List.of(student, coach);
        UserDTO coachUserDTO = mock(UserDTO.class);
        when(userRepository.findAll(pageable))
                .thenReturn(new PageImpl<>(users, pageable, users.size()));
        when(userMapper.toDTO(student)).thenReturn(studentDTO);
        when(userMapper.toDTO(coach)).thenReturn(coachUserDTO);

        var result = userService.getAllUsers(null, pageable);

        assertThat(result.getContent()).containsExactly(studentDTO, coachUserDTO);
        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.isLast()).isTrue();
        verify(userRepository).findAll(pageable);
        verify(userRepository, never()).findAllByRole(any(), any(Pageable.class));
    }

    @Test
    void getCoachs_ShouldReturnPagedCoachDtos() {
        var pageable = PageRequest.of(0, 9);
        List<User> coaches = List.of(coach);
        when(userRepository.findAllByRole(UserRole.COACH, pageable))
                .thenReturn(new PageImpl<>(coaches, pageable, coaches.size()));
        when(userMapper.toCoachDTO(coach)).thenReturn(coachDTO);

        var result = userService.getCoachs(pageable);

        assertThat(result.getContent()).containsExactly(coachDTO);
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.isLast()).isTrue();
        verify(userRepository).findAllByRole(UserRole.COACH, pageable);
    }

    @Test
    void createCoach_ShouldCreateCoachWithDefaultImage() {
        CoachCreateDTO createDTO = new CoachCreateDTO(
                "Coach Name", "coach@example.com", "password", 35.0, 2.0
        );
        when(userRepository.existsByEmail("coach@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password")).thenReturn("encoded-password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userMapper.toDTO(any(User.class))).thenReturn(studentDTO);

        UserDTO result = userService.createCoach(createDTO, null);

        assertThat(result).isEqualTo(studentDTO);
        verify(userRepository).save(argThat(saved -> saved.getRole() == UserRole.COACH
                && saved.getSkillLevel().equals(2.0)
                && saved.getSessionPrice().equals(35.0)
                && saved.getProfilePicture() != null
                && saved.getEncodedPassword().equals("encoded-password")));
    }

    @Test
    void createCoach_WhenEmailExists_ShouldThrowConflict() {
        CoachCreateDTO createDTO = new CoachCreateDTO(
                "Coach Name", "coach@example.com", "password", 35.0, 2.0
        );
        when(userRepository.existsByEmail("coach@example.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.createCoach(createDTO, null))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Email is already in use");

        verify(userRepository, never()).save(any(User.class));
        verify(passwordEncoder, never()).encode(anyString());
    }

    @Test
    void rentRacket_WhenValid_ShouldAssignRacketAndDecrementStock() {
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));
        when(racketRepository.decrementStock(1L)).thenReturn(1);
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));
        when(racketRepository.findById(1L)).thenReturn(Optional.of(racket));
        when(userRepository.save(student)).thenReturn(student);
        when(userMapper.toDTO(student)).thenReturn(studentDTO);

        UserDTO result = userService.rentRacket(2L, 1L);

        assertThat(student.getRacket()).isEqualTo(racket);
        assertThat(student.getRacketUsages()).isZero();
        assertThat(result).isEqualTo(studentDTO);
        verify(racketRepository).decrementStock(1L);
        verify(racketRepository, never()).save(any());
    }

    @Test
    void rentRacket_WhenOutOfStock_ShouldThrowConflict() {
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));
        when(racketRepository.decrementStock(1L)).thenReturn(0);
        when(racketRepository.existsById(1L)).thenReturn(true);

        assertThatThrownBy(() -> userService.rentRacket(2L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Out of stock");

        verify(racketRepository, never()).save(any());
        verify(userRepository, never()).save(student);
    }

    @Test
    void returnRacket_ShouldPersistReturnedRacketInHistory() {
        student.setRacket(racket);
        student.setRacketUsages(2);
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));
        when(userRepository.save(student)).thenReturn(student);
        when(userMapper.toDTO(student)).thenReturn(studentDTO);

        UserDTO result = userService.returnRacket(2L);

        assertThat(result).isEqualTo(studentDTO);
        assertThat(student.getRacketHistory()).containsExactly(racket);
        assertThat(student.getRacket()).isNull();
        assertThat(student.getRacketUsages()).isZero();
        verify(racketRepository).incrementStock(1L);
        verify(racketRepository, never()).save(any());
        verify(userRepository).save(student);
    }

    @Test
    void processThirdRacketUsage_ShouldAddReturnedRacketToHistory() {
        student.setRacket(racket);
        student.setRacketUsages(2);
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));
        when(userRepository.save(student)).thenReturn(student);

        userService.processRacketUsageForUser(2L);

        assertThat(student.getRacketHistory()).containsExactly(racket);
        assertThat(student.getRacket()).isNull();
        assertThat(student.getRacketUsages()).isZero();
        verify(racketRepository).incrementStock(1L);
        verify(racketRepository, never()).save(any());
    }

    @Test
    void getUserEntityById_WhenUserDoesNotExist_ShouldThrowNotFoundException() {
        // Given
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> userService.getUserEntityById(99L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("User not found");
    }

    @Test
    void getUserById_WhenUserDoesNotExist_ShouldReturnEmpty() {
        // Given
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        // When
        Optional<UserDTO> result = userService.getUserById(99L);

        // Then
        assertThat(result).isEmpty();
        verify(userMapper, never()).toDTO(any(User.class));
    }

    @Test
    void rentRacket_WhenUserAlreadyHasRacket_ShouldThrowBadRequest() {
        // Given
        student.setRacket(racket);
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));

        // When / Then
        assertThatThrownBy(() -> userService.rentRacket(2L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("already have");
        verify(racketRepository, never()).decrementStock(anyLong());
        verify(userRepository, never()).save(any());
    }

    @Test
    void rentRacket_WhenRacketDoesNotExist_ShouldThrowNotFound() {
        // Given
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));
        when(racketRepository.decrementStock(99L)).thenReturn(0);
        when(racketRepository.existsById(99L)).thenReturn(false);

        // When / Then
        assertThatThrownBy(() -> userService.rentRacket(2L, 99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(org.springframework.http.HttpStatus.NOT_FOUND))
                .hasMessageContaining("Racket not found");
        verify(racketRepository, never()).save(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void returnRacket_WhenUserHasNoRacket_ShouldOnlyReturnMappedUser() {
        // Given
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));
        when(userMapper.toDTO(student)).thenReturn(studentDTO);

        // When
        UserDTO result = userService.returnRacket(2L);

        // Then
        assertThat(result).isEqualTo(studentDTO);
        verify(racketRepository, never()).incrementStock(anyLong());
        verify(userRepository, never()).save(any());
    }

    @Test
    void processRacketUsage_WhenUsageDoesNotReachLimit_ShouldSaveUserOnly() {
        // Given
        student.setRacket(racket);
        student.setRacketUsages(0);
        when(userRepository.findByIdWithLock(2L)).thenReturn(Optional.of(student));

        // When
        userService.processRacketUsageForUser(2L);

        // Then
        assertThat(student.getRacketUsages()).isEqualTo(1);
        assertThat(student.getRacket()).isEqualTo(racket);
        verify(userRepository).save(student);
        verify(racketRepository, never()).incrementStock(anyLong());
    }

    @Test
    void updateSkillLevel_ShouldClampLevelToUpperAndLowerBoundsAndRound() {
        // Given
        student.setSkillLevel(1.20);
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));
        when(userRepository.save(student)).thenReturn(student);
        when(userMapper.toDTO(student)).thenReturn(studentDTO);

        // When & Then: Rounding avoids floating-point artifacts (1.20 + 0.19 = 1.39)
        userService.updateSkillLevel(2L, 0.19);
        assertThat(student.getSkillLevel()).isEqualTo(1.39);

        // Upper bound clamp
        userService.updateSkillLevel(2L, 10.0);
        assertThat(student.getSkillLevel()).isEqualTo(5.0);

        // Lower bound clamp (0.0)
        userService.updateSkillLevel(2L, -10.0);
        assertThat(student.getSkillLevel()).isEqualTo(0.0);

        verify(userRepository, times(3)).save(student);
    }

    @Test
    void updateSkillLevel_WhenTargetIsCoach_ShouldThrowForbidden() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(coach));

        assertThatThrownBy(() -> userService.updateSkillLevel(1L, 0.20))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Coach certification level");

        verify(userRepository, never()).save(any());
    }

    @Test
    void isCoach_WhenUserDoesNotExist_ShouldReturnFalse() {
        // Given
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        // When / Then
        assertThat(userService.isCoach(99L)).isFalse();
    }

    @Test
    void getAuthenticatedUserDto_WhenAuthenticationIsMissing_ShouldReturnEmpty() {
        // Given
        SecurityContextHolder.clearContext();

        // When
        Optional<UserDTO> result = userService.getAuthenticatedUserDto();

        // Then
        assertThat(result).isEmpty();
        verify(userRepository, never()).findWithRacketHistoryByEmail(anyString());
    }

    @Test
    void createUser_WhenEmailIsAlreadyUsed_ShouldThrowConflict() {
        // Given
        when(studentDTO.email()).thenReturn("used@example.com");
        when(userRepository.existsByEmail("used@example.com")).thenReturn(true);

        // When / Then
        assertThatThrownBy(() -> userService.createUser(studentDTO))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("already in use");
        verify(userMapper, never()).toDomain(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void createUser_WhenSkillLevelIsMissing_ShouldUseDefaultLevel() {
        // Given
        User newUser = new User();
        when(studentDTO.email()).thenReturn("new@example.com");
        when(studentDTO.password()).thenReturn("password");
        when(studentDTO.firstTimePlayer()).thenReturn(null);
        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(userMapper.toDomain(studentDTO)).thenReturn(newUser);
        when(passwordEncoder.encode("password")).thenReturn("encoded");
        when(userRepository.save(newUser)).thenReturn(newUser);
        when(userMapper.toDTO(newUser)).thenReturn(studentDTO);

        // When
        UserDTO result = userService.createUser(studentDTO);

        // Then
        assertThat(result).isEqualTo(studentDTO);
        assertThat(newUser.getSkillLevel()).isEqualTo(1.0);
        assertThat(newUser.getBaseLevel()).isEqualTo(1.0);
        assertThat(newUser.getRole()).isEqualTo(UserRole.USER);
        assertThat(newUser.getEncodedPassword()).isEqualTo("encoded");
        verify(userRepository).save(newUser);
    }

    @Test
    void updateUser_WhenEmailBelongsToAnotherUser_ShouldThrowConflict() {
        // Given
        User otherUser = new User();
        otherUser.setId(9L);
        UserUpdateDTO updateDTO = mock(UserUpdateDTO.class);
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));
        when(updateDTO.email()).thenReturn("other@example.com");
        when(userRepository.findByEmail("other@example.com")).thenReturn(Optional.of(otherUser));

        // When / Then
        assertThatThrownBy(() -> userService.updateUser(2L, updateDTO))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("already in use");
        verify(userMapper, never()).updateUserFromDTO(any(), any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateUser_WhenAdminUpdatesCoach_ShouldChangeSkillLevel() {
        coach.setEmail("coach@example.com");
        UserUpdateDTO updateDTO = new UserUpdateDTO(
                "Coach Name", "coachnick", "coach@example.com", 35.0, null, 2.0
        );
        when(userRepository.findById(1L)).thenReturn(Optional.of(coach));
        when(userRepository.save(coach)).thenReturn(coach);
        when(userMapper.toUserUpdateDTO(coach)).thenReturn(updateDTO);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "admin@example.com",
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                )
        );

        UserUpdateDTO result = userService.updateUser(1L, updateDTO);

        assertThat(result).isEqualTo(updateDTO);
        assertThat(coach.getSkillLevel()).isEqualTo(2.0);
    }

    @Test
    void updateUser_WhenNonAdminUpdatesCoach_ShouldIgnoreSkillLevel() {
        coach.setEmail("coach@example.com");
        coach.setSkillLevel(1.0);
        UserUpdateDTO updateDTO = new UserUpdateDTO(
                "Coach Name", "coachnick", "coach@example.com", 35.0, null, 3.0
        );
        when(userRepository.findById(1L)).thenReturn(Optional.of(coach));
        when(userRepository.save(coach)).thenReturn(coach);
        when(userMapper.toUserUpdateDTO(coach)).thenReturn(updateDTO);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "coach@example.com",
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_COACH"))
                )
        );

        userService.updateUser(1L, updateDTO);

        assertThat(coach.getSkillLevel()).isEqualTo(1.0);
    }

    @Test
    void getUserImage_WhenImageIsMissing_ShouldThrowNotFound() {
        // Given
        student.setProfilePicture(null);
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));

        // When / Then
        assertThatThrownBy(() -> userService.getUserImage(2L))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("User image not found");
    }

    @Test
    void isMe_WhenAuthenticatedUserHasDifferentId_ShouldReturnFalse() {
        // Given
        UserDetails details = mock(UserDetails.class);
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(details);
        when(details.getUsername()).thenReturn("student@example.com");

        when(userRepository.findByEmail("student@example.com"))
                .thenReturn(Optional.of(student));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        // When / Then
        assertThat(userService.isMe(1L)).isFalse();
    }

    @Test
    void isCoach_WhenUserHasCoachRole_ShouldReturnTrue() {
        // Given
        when(userRepository.findById(1L)).thenReturn(Optional.of(coach));

        // When / Then
        assertThat(userService.isCoach(1L)).isTrue();
    }

    @Test
    void isMe_WhenNoAuthentication_ShouldReturnFalse() {
        // Given
        SecurityContextHolder.getContext().setAuthentication(null);

        // When / Then
        assertThat(userService.isMe(1L)).isFalse();
    }

    @Test
    void isMine_WhenAuthenticatedUserOwnsBooking_ShouldReturnTrue() {
        // Given
        UserDetails details = mock(UserDetails.class);
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(details);
        when(details.getUsername()).thenReturn("student@example.com");

        when(userRepository.findByEmail("student@example.com"))
                .thenReturn(Optional.of(student)); // student tiene id 2L en los mocks globales

        es.urjc.code.yosoytupadel.backend.entities.Booking booking = new es.urjc.code.yosoytupadel.backend.entities.Booking();
        booking.setId(10L);
        booking.setUser(student);

        when(bookingRepository.findById(10L)).thenReturn(Optional.of(booking));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        // When / Then
        assertThat(userService.isMine(10L)).isTrue();
    }

    @Test
    void isMine_WhenNoAuthentication_ShouldReturnFalse() {
        // Given
        SecurityContextHolder.getContext().setAuthentication(null);

        // When / Then
        assertThat(userService.isMine(10L)).isFalse();
    }

    @Test
    void deleteUserImage_ShouldSetDefaultImageAndSave() {
        // Given
        // Configure the user to simulate missing or existing image
        student.setProfilePicture(null);
        when(userRepository.findById(2L)).thenReturn(Optional.of(student));

        // When
        userService.deleteUserImage(2L);

        // Then
        // Verify that the user is saved in the database
        verify(userRepository, times(1)).save(student);

        // Verify that a default image has been assigned
        assertThat(student.getProfilePicture()).isNotNull();
    }

    @Test
    void createUser_WhenFirstTimePlayer_ShouldSetSkillLevelToZero() {
        // Given
        UserDTO registerDTO = new UserDTO(
                null, "Nuevo Jugador", "nuevo", "debutante@example.com", "password",
                null, null, null, null, null, null, true, null
        );
        User newUser = new User();
        when(userRepository.existsByEmail("debutante@example.com")).thenReturn(false);
        when(userMapper.toDomain(registerDTO)).thenReturn(newUser);
        when(passwordEncoder.encode("password")).thenReturn("encoded");
        when(userRepository.save(newUser)).thenReturn(newUser);
        when(userMapper.toDTO(newUser)).thenReturn(studentDTO);

        // When
        UserDTO result = userService.createUser(registerDTO);

        // Then
        assertThat(result).isEqualTo(studentDTO);
        assertThat(newUser.getSkillLevel()).isZero();
        assertThat(newUser.getBaseLevel()).isZero();
        verify(userRepository).save(newUser);
    }

    @Test
    void createUser_WhenExperiencedPlayerWithAnswers_ShouldCalculateInitialSkillLevel() {
        // Given: suma = 2 + 3 + 2 + 1 + 2 = 10 -> 0.25 + (10 * 0.20) = 2.25
        UserDTO registerDTO = new UserDTO(
                null, "Jugador Medio", "medio", "medio@example.com", "password",
                null, null, null, null, null, null, false, List.of(2, 3, 2, 1, 2)
        );
        User newUser = new User();
        when(userRepository.existsByEmail("medio@example.com")).thenReturn(false);
        when(userMapper.toDomain(registerDTO)).thenReturn(newUser);
        when(passwordEncoder.encode("password")).thenReturn("encoded");
        when(userRepository.save(newUser)).thenReturn(newUser);
        when(userMapper.toDTO(newUser)).thenReturn(studentDTO);

        // When
        UserDTO result = userService.createUser(registerDTO);

        // Then
        assertThat(result).isEqualTo(studentDTO);
        assertThat(newUser.getSkillLevel()).isEqualTo(2.25);
        assertThat(newUser.getBaseLevel()).isEqualTo(2.25);
        verify(userRepository).save(newUser);
    }

    @Test
    void createUser_WhenAnswersCountIsInvalid_ShouldThrowBadRequest() {
        // Given
        UserDTO invalidDTO = new UserDTO(
                null, "Jugador", "jug", "invalid@example.com", "password",
                null, null, null, null, null, null, false, List.of(1, 2, 3)
        );
        when(userRepository.existsByEmail("invalid@example.com")).thenReturn(false);
        when(userMapper.toDomain(invalidDTO)).thenReturn(new User());
        when(passwordEncoder.encode("password")).thenReturn("encoded");

        // When / Then
        assertThatThrownBy(() -> userService.createUser(invalidDTO))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("exactly 5 answers");
        verify(userRepository, never()).save(any());
    }

    @Test
    void createUser_WhenAnswerScoreOutOfRange_ShouldThrowBadRequest() {
        // Given
        UserDTO invalidScoreDTO = new UserDTO(
                null, "Jugador", "jug", "outofrange@example.com", "password",
                null, null, null, null, null, null, false, List.of(1, 2, 5, 2, 1)
        );
        when(userRepository.existsByEmail("outofrange@example.com")).thenReturn(false);
        when(userMapper.toDomain(invalidScoreDTO)).thenReturn(new User());
        when(passwordEncoder.encode("password")).thenReturn("encoded");

        // When / Then
        assertThatThrownBy(() -> userService.createUser(invalidScoreDTO))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("between 0 and 4");
        verify(userRepository, never()).save(any());
    }
}