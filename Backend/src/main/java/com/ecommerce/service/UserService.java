package com.ecommerce.service;

import com.ecommerce.dto.request.CreateUserRequest;
import com.ecommerce.dto.request.UpdateProfileRequest;
import com.ecommerce.dto.request.UpdateUserRequest;
import com.ecommerce.dto.response.DashboardStatsResponse;
import com.ecommerce.dto.response.UserResponse;
import com.ecommerce.entity.Role;
import com.ecommerce.entity.Segment;
import com.ecommerce.entity.User;
import com.ecommerce.enums.AccountStatus;
import com.ecommerce.repository.CouponUsageRepository;
import com.ecommerce.repository.RefreshTokenRepository;
import com.ecommerce.repository.RoleRepository;
import com.ecommerce.repository.SegmentRepository;
import com.ecommerce.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final SegmentRepository segmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final CouponUsageRepository couponUsageRepository;

    // ── Admin: Create user ────────────────────────────────────────────────────
    @Transactional
    public UserResponse createUser(CreateUserRequest request, com.ecommerce.security.UserPrincipal actor) {
        if (userRepository.existsByEmailIgnoreCase(request.getEmail())) {
            throw new IllegalArgumentException("Cet email est déjà utilisé");
        }

        Role role = roleRepository.findByName(request.getRole().toUpperCase().trim())
                .orElseThrow(() -> new RuntimeException("Rôle non trouvé: " + request.getRole()));
        assertCanGrant(actor, role);

        Segment segment = null;
        if (request.getSegment() != null && !request.getSegment().isBlank()) {
            segment = segmentRepository.findByName(request.getSegment().toUpperCase().trim())
                    .orElseThrow(() -> new RuntimeException("Segment non trouvé: " + request.getSegment()));
        } else {
            segment = segmentRepository.findByName("NOUVEAU")
                    .orElseThrow(() -> new RuntimeException("Segment par défaut NOUVEAU introuvable"));
        }

        String encodedPassword;
        if (request.isSendInvite() || request.getPassword() == null || request.getPassword().isBlank()) {
            // Mot de passe temporaire imprévisible (l'invité le réinitialise)
            byte[] random = new byte[24];
            new java.security.SecureRandom().nextBytes(random);
            encodedPassword = passwordEncoder.encode(java.util.Base64.getUrlEncoder().encodeToString(random));
        } else {
            encodedPassword = passwordEncoder.encode(request.getPassword());
        }

        User user = User.builder()
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .email(request.getEmail().toLowerCase().trim())
                .password(encodedPassword)
                .phone(request.getPhone())
                .dateOfBirth(request.getDateOfBirth())
                .gender(request.getGender())
                .address(request.getAddress())
                .city(request.getCity())
                .postalCode(request.getPostalCode())
                .country(request.getCountry())
                .role(role)
                .segment(segment)
                .note(request.getNote())
                .status(AccountStatus.ACTIVE)
                .build();

        user = userRepository.save(user);
        return authService.mapToUserResponse(user);
    }

    // ── Admin: Update user ────────────────────────────────────────────────────
    @Transactional
    public UserResponse updateUser(Long id, UpdateUserRequest request, com.ecommerce.security.UserPrincipal actor) {
        User user = findUserOrThrow(id);
        assertCanManage(actor, user);
        boolean self = actor != null && actor.getId().equals(user.getId());
        if (self && request.getStatus() != null && request.getStatus() != user.getStatus()) {
            throw new IllegalArgumentException("Vous ne pouvez pas modifier le statut de votre propre compte.");
        }
        if (self && request.getRole() != null
                && !request.getRole().trim().equalsIgnoreCase(user.getRole().getName())) {
            throw new IllegalArgumentException("Vous ne pouvez pas modifier votre propre rôle.");
        }

        if (request.getFirstName() != null)
            user.setFirstName(request.getFirstName());
        if (request.getLastName() != null)
            user.setLastName(request.getLastName());
        if (request.getEmail() != null && !request.getEmail().equals(user.getEmail())) {
            if (userRepository.existsByEmailIgnoreCase(request.getEmail())) {
                throw new IllegalArgumentException("Cet email est déjà utilisé");
            }
            user.setEmail(request.getEmail().toLowerCase().trim());
        }
        if (request.getPhone() != null)
            user.setPhone(request.getPhone());
        if (request.getDateOfBirth() != null)
            user.setDateOfBirth(request.getDateOfBirth());
        if (request.getGender() != null)
            user.setGender(request.getGender());
        if (request.getAddress() != null)
            user.setAddress(request.getAddress());
        if (request.getCity() != null)
            user.setCity(request.getCity());
        if (request.getPostalCode() != null)
            user.setPostalCode(request.getPostalCode());
        if (request.getCountry() != null)
            user.setCountry(request.getCountry());
        if (request.getStatus() != null)
            user.setStatus(request.getStatus());
        if (request.getSegment() != null) {
            Segment segment = segmentRepository.findByName(request.getSegment().toUpperCase().trim())
                    .orElseThrow(() -> new RuntimeException("Segment non trouvé: " + request.getSegment()));
            user.setSegment(segment);
        }
        if (request.getRole() != null) {
            Role newRole = roleRepository.findByName(request.getRole().toUpperCase().trim())
                    .orElseThrow(() -> new RuntimeException("Rôle non trouvé: " + request.getRole()));
            assertCanGrant(actor, newRole);
            user.setRole(newRole);
        }
        if (request.getNote() != null)
            user.setNote(request.getNote());

        user = userRepository.save(user);
        return authService.mapToUserResponse(user);
    }

    // ── Admin: Delete user ────────────────────────────────────────────────────
    @Transactional
    public void deleteUser(Long id, com.ecommerce.security.UserPrincipal actor) {
        User user = findUserOrThrow(id);
        assertCanManage(actor, user);
        if (actor != null && actor.getId().equals(user.getId())) {
            throw new IllegalArgumentException("Vous ne pouvez pas supprimer votre propre compte.");
        }
        refreshTokenRepository.deleteByUserId(id);
        couponUsageRepository.deleteByUserId(id);
        userRepository.delete(user);
    }

    // ── Contrôle des privilèges : seul un SUPER_ADMIN gère les SUPER_ADMIN ──
    private static boolean isSuperAdmin(com.ecommerce.security.UserPrincipal actor) {
        return actor != null && actor.getAuthorities().stream()
                .anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()));
    }

    private static void assertCanGrant(com.ecommerce.security.UserPrincipal actor, Role role) {
        if ("SUPER_ADMIN".equalsIgnoreCase(role.getName()) && !isSuperAdmin(actor)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Seul un super administrateur peut attribuer ce rôle.");
        }
    }

    private static void assertCanManage(com.ecommerce.security.UserPrincipal actor, User target) {
        if (target.getRole() != null && "SUPER_ADMIN".equalsIgnoreCase(target.getRole().getName())
                && !isSuperAdmin(actor)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Seul un super administrateur peut modifier ce compte.");
        }
    }

    // ── Admin: Get user by ID ─────────────────────────────────────────────────
    @Transactional(readOnly = true)
    public UserResponse getUserById(Long id) {
        User user = findUserOrThrow(id);
        return authService.mapToUserResponse(user);
    }

    // ── Admin: List all users with pagination ─────────────────────────────────
    @Transactional(readOnly = true)
    public Page<UserResponse> getAllUsers(Pageable pageable) {
        return userRepository.findAll(pageable).map(authService::mapToUserResponse);
    }

    // ── Admin: Search users ───────────────────────────────────────────────────
    @Transactional(readOnly = true)
    public Page<UserResponse> searchUsers(String query, Pageable pageable) {
        return userRepository.search(query, pageable).map(authService::mapToUserResponse);
    }

    // ── Admin: Filter by role ─────────────────────────────────────────────────
    @Transactional(readOnly = true)
    public Page<UserResponse> getUsersByRole(String roleName, Pageable pageable) {
        return userRepository.findByRoleName(roleName, pageable).map(authService::mapToUserResponse);
    }

    // ── Admin: Filter by status ───────────────────────────────────────────────
    @Transactional(readOnly = true)
    public Page<UserResponse> getUsersByStatus(AccountStatus status, Pageable pageable) {
        return userRepository.findByStatus(status, pageable).map(authService::mapToUserResponse);
    }

    // ── Admin: Filter by segment ─────────────────────────────────────────────
    @Transactional(readOnly = true)
    public Page<UserResponse> getUsersBySegment(String segmentName, Pageable pageable) {
        return userRepository.findBySegmentName(segmentName, pageable).map(authService::mapToUserResponse);
    }

    // ── Admin: Dashboard stats ────────────────────────────────────────────────
    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats() {
        long totalClients = userRepository.countByRoleName("CLIENT");
        long activeClients = userRepository.countByStatus(AccountStatus.ACTIVE);
        long totalAdmins = userRepository.countByRoleName("ADMIN")
                + userRepository.countByRoleName("SUPER_ADMIN");
        long rolesCount = roleRepository.count();

        LocalDateTime thirtyDaysAgo = LocalDateTime.now().minusDays(30);
        long newClientsLast30Days = userRepository.countNewClientsSince(thirtyDaysAgo);
        long fideleClients = userRepository.countBySegmentName("FIDELE");

        return DashboardStatsResponse.builder()
                .totalClients(totalClients)
                .activeClients(activeClients)
                .newClientsLast30Days(newClientsLast30Days)
                .fideleClients(fideleClients)
                .totalAdmins(totalAdmins)
                .rolesCount(rolesCount)
                .build();
    }

    // ── Client: Update own profile ────────────────────────────────────────────
    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = findUserOrThrow(userId);

        if (request.getFirstName() != null)
            user.setFirstName(request.getFirstName());
        if (request.getLastName() != null)
            user.setLastName(request.getLastName());
        if (request.getPhone() != null)
            user.setPhone(request.getPhone());
        if (request.getDateOfBirth() != null)
            user.setDateOfBirth(request.getDateOfBirth());
        if (request.getGender() != null)
            user.setGender(request.getGender());
        if (request.getAddress() != null)
            user.setAddress(request.getAddress());
        if (request.getCity() != null)
            user.setCity(request.getCity());
        if (request.getPostalCode() != null)
            user.setPostalCode(request.getPostalCode());
        if (request.getGouvernorat() != null)
            user.setGouvernorat(request.getGouvernorat());
        if (request.getCountry() != null)
            user.setCountry(request.getCountry());

        user = userRepository.save(user);
        return authService.mapToUserResponse(user);
    }

    // ── Client: Get own profile ───────────────────────────────────────────────
    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        User user = findUserOrThrow(userId);
        return authService.mapToUserResponse(user);
    }

    private User findUserOrThrow(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Utilisateur non trouvé avec l'id: " + id));
    }
}
