# AGENTS.md

## Project
- Spring Boot 3.4 / Java 21 / Maven app at `demo/General_Surgery_Center/`.
- Main package: `com.general.surgerycenter`; domain modules live under it (`accountant`, `staff`, `item`, `surgery`, etc.).

## Commands (run from `demo/General_Surgery_Center/`)
- Build: `.\mvnw.cmd -DskipTests package`
- Test all: `.\mvnw.cmd test`
- Single test class: `.\mvnw.cmd -Dtest=DemoApplicationTests test`
- Single test method: `.\mvnw.cmd -Dtest=DemoApplicationTests#contextLoads test`
- Run app: `.\mvnw.cmd spring-boot:run`
- "Lint/typecheck": no dedicated lint plugin configured; use `.\mvnw.cmd -DskipTests compile` for compile checks.

## Code conventions
- Follow existing layered pattern per domain: `controller` -> `service` interface/`*ServiceImpl` -> `repository` -> `entity/dto/mapper/exception`.
- Use Lombok (`@RequiredArgsConstructor`, builders, etc.) and constructor injection as in existing code.
- Use Jakarta validation annotations on request DTOs; controllers commonly use `@Valid`.
- Secure endpoints with `@PreAuthorize` and keep `config/SecurityConfig.java` rules aligned.
- Mutating endpoints often use `@Auditable(action=..., entityType=..., ...)`.
- Return DTOs/`ResponseEntity`; centralize errors in `exceptions/GlobalExceptionHandler`.
- Keep user-facing strings consistent with existing Arabic/English message style when editing nearby code.
- Tests use JUnit 5 + `@SpringBootTest` with `@ActiveProfiles("test")` (H2 config in `src/test/resources/application-test.yaml`).

## Repo notes
- No root README/AGENTS rules existed before this file.
- `demo/General_Surgery_Center/.gitignore` ignores `target/`, `.idea/`, `logs/`, backups, Postman artifacts.
