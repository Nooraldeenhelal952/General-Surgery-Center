package com.general.surgerycenter.config;

import com.general.surgerycenter.patients.entity.Gender;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffType;
import com.general.surgerycenter.staff.repository.StaffRepository;
import com.general.surgerycenter.user.entity.UserAccount;
import com.general.surgerycenter.user.entity.UserRole;
import com.general.surgerycenter.user.repository.UserAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;

@Slf4j
@Configuration
@RequiredArgsConstructor
public class RootUserInitializer {

    private final StaffRepository staffRepository;
    private final UserAccountRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    // NOTE: "Nour Aldin" contains a space — most login/user validation rules
    // disallow spaces in usernames. Using "NourAldin" here.
    // If you really want a space, change the value below and make sure the
    // username validator / DB column allows it.
    private static final String ROOT_USERNAME    = "NourAldin";
    private static final String ROOT_PHONE       = "01111111111";      // ⚠️ must be unique
    private static final String ROOT_NATIONAL_ID = "30000000000001";   // ⚠️ must be unique

    // Temporary default; override with the ROOT_ADMIN_PASSWORD env variable.
    @Value("${ROOT_ADMIN_PASSWORD:Admin@123}")
    private String rootPassword;

    @Bean
    public CommandLineRunner initRootUser() {
        return args -> {

            // ═══════════════════════════════════════════════════
            // 1) Is there at least one ADMIN in the system?
            // ═══════════════════════════════════════════════════
            long adminCount = userRepository.findByRole(UserRole.ADMIN).size();

            if (adminCount > 0) {
                log.info("✅ {} ADMIN user(s) already exist in the system — skipping root creation.", adminCount);
                return;
            }

            log.info("⏳ No ADMIN user found. Creating root user...");

            try {

                // ═══════════════════════════════════════════════════
                // 2) Create or fetch the Root Staff record
                // ═══════════════════════════════════════════════════
                Staff rootStaff;

                var existingStaff = staffRepository.findByStaffNationalID(ROOT_NATIONAL_ID);

                if (existingStaff.isPresent()) {
                    rootStaff = existingStaff.get();
                    log.info("✅ Root staff already exists with ID: {}", rootStaff.getStaffId());
                } else {
                    rootStaff = Staff.builder()
                            .staffFullName("Nour Aldin")
                            .staffPhone(ROOT_PHONE)
                            .staffNationalID(ROOT_NATIONAL_ID)
                            .staffAddress("Internal System Account")
                            .staffDateOfBirth(LocalDate.of(2000, 1, 1))
                            .staffGender(Gender.Male)
                            .staffType(StaffType.ADMIN)
                            .hireDate(LocalDate.now())
                            .isActive(true)
                            .build();

                    rootStaff = staffRepository.save(rootStaff);
                    log.info("✅ Root staff created with ID: {}", rootStaff.getStaffId());
                }

                // ═══════════════════════════════════════════════════
                // 3) Create the UserAccount
                // ═══════════════════════════════════════════════════
                UserAccount rootUser = UserAccount.builder()
                        .username(ROOT_USERNAME)
                        .password(passwordEncoder.encode(rootPassword))
                        .role(UserRole.ADMIN)
                        .isActive(true)
                        .staff(rootStaff)
                        .build();

                userRepository.save(rootUser);

                log.info("════════════════════════════════════════════════");
                log.info("🔥 ROOT USER CREATED SUCCESSFULLY (first ADMIN in system)!");
                log.info("   Username : {}", ROOT_USERNAME);
                log.info("   Staff ID : {}", rootStaff.getStaffId());
                log.info("════════════════════════════════════════════════");
                log.info("⚠️  Change the password immediately after the first login!");

            } catch (Exception e) {
                log.error("❌ Failed to create root user: {}", e.getMessage(), e);
            }
        };
    }
}