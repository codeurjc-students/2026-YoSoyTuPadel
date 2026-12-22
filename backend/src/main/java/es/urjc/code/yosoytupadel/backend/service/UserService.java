package es.urjc.code.yosoytupadel.backend.service;

import es.urjc.code.yosoytupadel.backend.dto.CoachDTO;
import es.urjc.code.yosoytupadel.backend.dto.CoachCreateDTO;
import es.urjc.code.yosoytupadel.backend.dto.UserDTO;
import es.urjc.code.yosoytupadel.backend.dto.UserMapper;
import es.urjc.code.yosoytupadel.backend.dto.UserUpdateDTO;
import es.urjc.code.yosoytupadel.backend.entities.Racket;
import es.urjc.code.yosoytupadel.backend.entities.UserRole;
import es.urjc.code.yosoytupadel.backend.repository.BookingRepository;
import es.urjc.code.yosoytupadel.backend.repository.RacketRepository;
import org.hibernate.Hibernate;
import org.hibernate.engine.jdbc.proxy.BlobProxy;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import es.urjc.code.yosoytupadel.backend.entities.User;
import es.urjc.code.yosoytupadel.backend.repository.UserRepository;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

import javax.sql.rowset.serial.SerialBlob;
import jakarta.validation.Valid;
import java.io.IOException;
import java.io.InputStream;
import java.sql.Blob;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

@Service
public class UserService {

    private static final String DEFAULT_PROFILE_IMAGE_PATH = "static/images/emptyImage.png";
    private static final int LEVELING_QUESTIONS_COUNT = 5;
    private static final int MIN_ANSWER_SCORE = 0;
    private static final int MAX_ANSWER_SCORE = 4;


    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RacketRepository racketRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private UserMapper userMapper;
    @Autowired
    private BookingRepository bookingRepository;

    public User getUserEntityById(long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }


    @Transactional(readOnly = true)
    public Page<UserDTO> getAllUsers(UserRole role, Pageable pageable) {
        if (role != null) {
            return userRepository.findAllByRole(role, pageable).map(userMapper::toDTO);
        }
        return userRepository.findAll(pageable).map(userMapper::toDTO);
    }

    @Transactional(readOnly = true)
    public Optional<UserDTO> getUserById(long id) {
        Optional<User> user = userRepository.findById(id);
        if (user.isEmpty()) {
            return Optional.empty();
        }

        Hibernate.initialize(user.get().getRacketHistory());
        return Optional.of(userMapper.toDTO(user.get()));
    }

    @Transactional
    public UserDTO createUser(UserDTO userDTO) {
        validateRegistrationAvailability(userDTO.email(), userDTO.nickname());

        User user = userMapper.toDomain(userDTO);
        if (user.getEmail() != null) {
            user.setEmail(user.getEmail().trim());
        }
        if (user.getNickname() != null) {
            user.setNickname(user.getNickname().trim());
        }

        user.setEncodedPassword(passwordEncoder.encode(userDTO.password()));
        user.setRole(UserRole.USER);
        user.setRacket(null);

        double initialLevel = resolveInitialSkillLevel(userDTO);
        user.setSkillLevel(initialLevel);
        user.setBaseLevel(initialLevel);


        try {
            ClassPathResource imgFileDefault = new ClassPathResource(DEFAULT_PROFILE_IMAGE_PATH);
            try (InputStream inputStream = imgFileDefault.getInputStream()) {
                byte[] imageBytes = inputStream.readAllBytes();
                Blob imageBlob = new SerialBlob(imageBytes);
                user.setProfilePicture(imageBlob);
            }
        } catch (IOException | SQLException e) {
            throw new RuntimeException("Error setting default image", e);
        }

        User savedUser = userRepository.save(user);
        return userMapper.toDTO(savedUser);
    }

    public void validateRegistrationAvailability(String email, String nickname) {
        String normalizedEmail = email == null ? "" : email.trim();
        String normalizedNickname = nickname == null ? "" : nickname.trim();

        if (existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already in use");
        }
        if (!normalizedNickname.isEmpty() && userRepository.existsByNickname(normalizedNickname)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Nickname is already in use");
        }
    }

    private double resolveInitialSkillLevel(UserDTO userDTO) {
        if (userDTO.firstTimePlayer() != null) {
            if (userDTO.firstTimePlayer()) {
                return 0.0;
            }
            return calculateLevelFromAnswers(userDTO.levelingAnswers());
        }
        if (userDTO.skillLevel() != null && userDTO.skillLevel() > 0.0) {
            return Math.clamp(userDTO.skillLevel(), 0.0, 5.0);
        }
        return 1.0;
    }

    private double calculateLevelFromAnswers(List<Integer> answers) {
        if (answers == null || answers.size() != LEVELING_QUESTIONS_COUNT) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Initial leveling questionnaire requires exactly 5 answers"
            );
        }

        int totalScore = 0;
        for (Integer answer : answers) {
            if (answer == null || answer < MIN_ANSWER_SCORE || answer > MAX_ANSWER_SCORE) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Each leveling answer must be between 0 and 4"
                );
            }
            totalScore += answer;
        }

        double rawLevel = Math.round((0.25 + totalScore * 0.20) * 100.0) / 100.0;
        return Math.clamp(rawLevel, 0.0, 5.0);
    }

    @Transactional
    public UserDTO createCoach(@Valid CoachCreateDTO dto, MultipartFile image) {
        String email = dto.email().trim();
        if (existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already in use");
        }

        User coach = new User();
        coach.setName(dto.name().trim());
        coach.setNickname(null);
        coach.setEmail(email);
        coach.setEncodedPassword(passwordEncoder.encode(dto.password()));
        coach.setRole(UserRole.COACH);
        coach.setSkillLevel(dto.skillLevel());
        coach.setSessionPrice(dto.sessionPrice());
        coach.setRacket(null);

        try {
            if (image != null && !image.isEmpty()) {
                coach.setProfilePicture(BlobProxy.generateProxy(image.getInputStream(), image.getSize()));
            } else {
                ClassPathResource defaultImage = new ClassPathResource(DEFAULT_PROFILE_IMAGE_PATH);
                try (InputStream inputStream = defaultImage.getInputStream()) {
                    coach.setProfilePicture(new SerialBlob(inputStream.readAllBytes()));
                }
            }
        } catch (IOException | SQLException exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not store coach profile image",
                    exception
            );
        }

        return userMapper.toDTO(userRepository.save(coach));
    }


    @Transactional
    public UserUpdateDTO updateUser(Long id, UserUpdateDTO updateDTO) {
        User existingUser = getUserEntityById(id);

        if (updateDTO.email() != null && !updateDTO.email().isBlank()) {
            Optional<User> existingUserByEmail = userRepository.findByEmail(updateDTO.email().trim());
            if (existingUserByEmail.isPresent() && !existingUserByEmail.get().getId().equals(existingUser.getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already in use");
            }
        }

        if (updateDTO.nickname() != null && !updateDTO.nickname().isBlank()) {
            Optional<User> existingUserByNickname = userRepository.findByNickname(updateDTO.nickname().trim());
            if (existingUserByNickname.isPresent() && !existingUserByNickname.get().getId().equals(existingUser.getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Nickname is already in use");
            }
        }

        userMapper.updateUserFromDTO(updateDTO, existingUser);
        if (updateDTO.skillLevel() != null
                && existingUser.getRole() == UserRole.COACH
                && isAuthenticatedAdmin()) {
            existingUser.setSkillLevel(updateDTO.skillLevel());
        }
        if (updateDTO.password() != null && !updateDTO.password().trim().isBlank()) {
            existingUser.setEncodedPassword(passwordEncoder.encode(updateDTO.password().trim()));
        }
        User savedUser = userRepository.save(existingUser);

        return userMapper.toUserUpdateDTO(savedUser);
    }

    private boolean isAuthenticatedAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null
                && authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    @Transactional
    public UserDTO updateSkillLevel(long studentId, Double change) {
        User student = getUserEntityById(studentId);

        if (student.getRole() == UserRole.COACH) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Coach certification level can only be changed by an administrator."
            );
        }

        double rawNewLevel = Math.round((student.getSkillLevel() + change) * 100.0) / 100.0;
        double newLevel = Math.clamp(rawNewLevel, 0.0, 5.0);

        student.setSkillLevel(newLevel);
        return userMapper.toDTO(userRepository.save(student));
    }

    @Transactional
    public UserDTO deleteUser(long id) {
        UserDTO currentUser = getAuthenticatedUserDto()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario no autenticado"));

        boolean isCurrentUserAdmin = UserRole.ADMIN.equals(currentUser.role());


        if (isCurrentUserAdmin && currentUser.id() == id) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Un administrador no puede eliminar su propia cuenta.");
        }

        if (!isCurrentUserAdmin && currentUser.id() != id) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permisos para eliminar la cuenta de otro usuario.");
        }

        User user = getUserEntityById(id);
        userRepository.deleteById(id);
        return userMapper.toDTO(user);
    }

    @Transactional
    public UserDTO rentRacket(long userId, long racketId) {
        User user = userRepository.findByIdWithLock(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (user.getRacket() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You already have a rented racket.");
        }

        int updatedRows = racketRepository.decrementStock(racketId);
        if (updatedRows == 0) {
            if (!racketRepository.existsById(racketId)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Racket not found.");
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Out of stock for this racket.");
        }

        // Reload after clearAutomatically = true so both entities reflect DB state
        User lockedUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        Racket racket = racketRepository.findById(racketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Racket not found."));

        lockedUser.setRacket(racket);
        lockedUser.setRacketUsages(0);
        return userMapper.toDTO(userRepository.save(lockedUser));
    }

    @Transactional
    public UserDTO returnRacket(long userId) {
        User user = userRepository.findByIdWithLock(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        Racket racket = user.getRacket();

        if (racket != null) {
            user.addRacketToHistory(racket);
            user.setRacket(null);
            user.setRacketUsages(0);
            userRepository.save(user);
            racketRepository.incrementStock(racket.getId());
        }

        return userMapper.toDTO(user);
    }

    @Transactional
    public void processRacketUsageForUser(long userId) {
        User user = userRepository.findByIdWithLock(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (user.getRacket() != null) {
            user.setRacketUsages(user.getRacketUsages() + 1);

            // Force a return after the third use
            if (user.getRacketUsages() >= 3) {
                Racket racket = user.getRacket();
                user.addRacketToHistory(racket);
                user.setRacket(null);
                user.setRacketUsages(0);
                userRepository.save(user);
                racketRepository.incrementStock(racket.getId());
                return;
            }
            userRepository.save(user);
        }
    }

    public InputStreamResource getUserImage(long id) throws SQLException {
        User user = getUserEntityById(id);
        if (user.getProfilePicture() != null) {
            return new InputStreamResource(user.getProfilePicture().getBinaryStream());
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User image not found");
    }

    public void replaceUserImage(long id, InputStream inputStream, long size) {
        User user = getUserEntityById(id);
        user.setProfilePicture(BlobProxy.generateProxy(inputStream, size));
        userRepository.save(user);
    }

    @Transactional
    public void deleteUserImage(long id) {
        try {
            User user = getUserEntityById(id);
            ClassPathResource defaultImage = new ClassPathResource(DEFAULT_PROFILE_IMAGE_PATH);
            try (InputStream inputStream = defaultImage.getInputStream()) {
                user.setProfilePicture(new SerialBlob(inputStream.readAllBytes()));
            }
            userRepository.save(user);
        } catch (IOException | SQLException e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Error deleting user image",
                    e
            );
        }
    }

    @Transactional(readOnly = true)
    public Optional<UserDTO> getAuthenticatedUserDto() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication != null && authentication.getPrincipal() instanceof UserDetails userDetails) {
            return userRepository.findWithRacketHistoryByEmail(userDetails.getUsername())
                    .map(userMapper::toDTO);
        }

        return Optional.empty();
    }

    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }





    public Page<CoachDTO> getCoachs(Pageable pageable) {
        return userRepository.findAllByRole(UserRole.COACH, pageable)
                .map(userMapper::toCoachDTO);
    }

    public Optional<CoachDTO> getCoachById(long id) {
        return userRepository.findByIdAndRole(id, UserRole.COACH)
                .map(userMapper::toCoachDTO);
    }

    public boolean isMe(long id) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UserDetails userDetails) {
            return userRepository.findByEmail(userDetails.getUsername())
                    .map(user -> user.getId().equals(id))
                    .orElse(false);
        }
        return false;
    }

    public boolean isMine(long id) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UserDetails userDetails) {
            return bookingRepository.findById(id)
                    .flatMap(booking -> userRepository.findByEmail(userDetails.getUsername())
                            .map(user -> user.getId().equals(booking.getUser().getId())))
                    .orElse(false);
        }
        return false;
    }

    public boolean isCoach(long id) {
        return userRepository.findById(id)
                .map(user -> user.getRole().equals(UserRole.COACH))
                .orElse(false);
    }
}