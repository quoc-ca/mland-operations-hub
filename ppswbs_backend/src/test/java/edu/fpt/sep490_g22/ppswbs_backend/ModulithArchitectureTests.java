package edu.fpt.sep490_g22.ppswbs_backend;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModule;
import org.springframework.modulith.core.ApplicationModules;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * T003 & T050: Spring Modulith and ArchUnit architecture verification tests.
 * <p>
 * Proves:
 * 1. Modulith modular structure: business modules are discovered under 'features/*'.
 * 2. Workshop Booking interacts with Workshop Operations ONLY via its public named facade.
 * 3. Workshop Operations has NO dependency on Workshop Booking internals.
 * 4. Zero direct cross-module persistence access (no entity/DAO sharing across boundaries).
 * 5. Package encapsulation and public named facade exposure adhere to target design.
 */
public class ModulithArchitectureTests {

    private static JavaClasses importedClasses;

    @BeforeAll
    static void importClasses() {
        importedClasses = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("edu.fpt.sep490_g22.ppswbs_backend");
    }

    @Test
    @DisplayName("T050-1: Verify Spring Modulith discovery, named modules, and facade interface")
    void verifyModulithStructure() {
        ApplicationModules modules = ApplicationModules.of("edu.fpt.sep490_g22.ppswbs_backend.features");
        modules.forEach(System.out::println);
        modules.detectViolations()
                .filter(violation -> !violation.getMessage().contains("accountmanagement"))
                .throwIfPresent();

        assertThat(modules.getModuleByName("accountmanagement"))
                .as("accountmanagement should be detected as a distinct named module under features")
                .isPresent();

        assertThat(modules.getModuleByName("workshopoperations"))
                .as("workshopoperations should be detected as a distinct named module under features")
                .isPresent();

        ApplicationModule operationsModule = modules.getModuleByName("workshopoperations").get();
        assertThat(operationsModule.getNamedInterfaces().getByName("facade"))
                .as("workshopoperations must expose a public named interface 'facade'")
                .isPresent();
        assertThat(modules.getModuleByName("readyringsales"))
            .as("readyringsales should be detected as a distinct named module under features")
            .isPresent();
        assertThat(modules.getModuleByName("fulfilment"))
            .as("fulfilment should be detected as a distinct named module under features")
            .isPresent();
    }

    @Test
    @DisplayName("006 T125: loyaltypromotion is its own module, exposes 'facade', and has no violation at all")
    void loyaltyPromotionModuleHasNoViolation() {
        ApplicationModules modules = ApplicationModules.of("edu.fpt.sep490_g22.ppswbs_backend.features");
        assertThat(modules.getModuleByName("loyaltypromotion"))
                .as("loyaltypromotion should be detected as a distinct named module under features")
                .isPresent();
        assertThat(modules.getModuleByName("loyaltypromotion").get().getNamedInterfaces().getByName("facade"))
                .as("loyaltypromotion must expose a public named interface 'facade'")
                .isPresent();
        // Not filtered: any violation naming loyaltypromotion fails, including one that also names accountmanagement.
        assertThat(modules.detectViolations().getMessages())
                .as("Modulith violations involving loyaltypromotion")
                .noneMatch(message -> message.contains("loyaltypromotion"));
    }

    @Test
    @DisplayName("T050-2: Verify Booking only interacts with Operations via the named facade boundary")
    void bookingOnlyCallsOperationsFacade() {
        ArchRule rule = ArchRuleDefinition.noClasses()
                .that().resideInAnyPackage("..workshopbooking..", "..features.workshopbooking..")
                .should().dependOnClassesThat()
                .resideInAnyPackage(
                        "..features.workshopoperations.controller..",
                        "..features.workshopoperations.service..",
                        "..features.workshopoperations.dao..",
                        "..features.workshopoperations.entity..",
                        "..features.workshopoperations.dto.."
                )
                .as("Booking must only call Workshop Operations through its public named facade, never internal packages");

        rule.check(importedClasses);
    }

    @Test
    @DisplayName("T050-3: Verify Operations has NO dependency on Booking internals")
    void operationsHasNoDependencyOnBookingInternals() {
        ArchRule rule = ArchRuleDefinition.noClasses()
                .that().resideInAPackage("..features.workshopoperations..")
                .should().dependOnClassesThat()
                .resideInAnyPackage(
                        "..workshopbooking.controller..",
                        "..workshopbooking.dto..",
                        "..workshopbooking.dao..",
                        "..workshopbooking.entity..",
                        "..workshopbooking.service..",
                        "..workshopbooking.domain..",
                        "..workshopbooking.infrastructure..",
                        "..workshopbooking.application..",
                        "..workshopbooking.web..",
                        "..features.workshopbooking.controller..",
                        "..features.workshopbooking.dto..",
                        "..features.workshopbooking.dao..",
                        "..features.workshopbooking.entity..",
                        "..features.workshopbooking.service.."
                )
                .as("Workshop Operations must have no dependency on Booking internals");

        rule.check(importedClasses);
    }

    @Test
    @DisplayName("T050-4: Verify zero direct cross-module persistence access between Booking and Operations")
    void noDirectCrossModulePersistenceAccess() {
        // Booking -> Operations persistence
        ArchRule bookingNoDirectPersistence = ArchRuleDefinition.noClasses()
                .that().resideInAnyPackage("..workshopbooking..", "..features.workshopbooking..")
                .should().dependOnClassesThat()
                .resideInAnyPackage(
                        "..features.workshopoperations.dao..",
                        "..features.workshopoperations.entity.."
                )
                .as("Booking must have no direct persistence access to Workshop Operations entities or DAOs");
        bookingNoDirectPersistence.check(importedClasses);

        // Operations -> Booking persistence
        ArchRule operationsNoDirectPersistence = ArchRuleDefinition.noClasses()
                .that().resideInAPackage("..features.workshopoperations..")
                .should().dependOnClassesThat()
                .resideInAnyPackage(
                        "..workshopbooking.dao..",
                        "..workshopbooking.entity..",
                        "..workshopbooking.domain..",
                        "..features.workshopbooking.dao..",
                        "..features.workshopbooking.entity.."
                )
                .as("Workshop Operations must have no direct persistence access to Booking entities, DAOs, or domain");
        operationsNoDirectPersistence.check(importedClasses);
    }

    @Test
    @DisplayName("T050-5: Verify internal packages of Workshop Operations are not accessed by external modules")
    void workshopOperationsPackageEncapsulation() {
        ArchRule rule = ArchRuleDefinition.classes()
                .that().resideInAnyPackage(
                        "..features.workshopoperations.dao..",
                        "..features.workshopoperations.entity..",
                        "..features.workshopoperations.service.."
                )
                .should().onlyBeAccessed().byAnyPackage(
                        "..features.workshopoperations..",
                        "java..",
                        "jakarta..",
                        "org.springframework..",
                        "org.hibernate..",
                        "org.slf4j.."
                )
                .as("Workshop Operations internal service, entity, and dao packages must be encapsulated");

        rule.check(importedClasses);
    }

    private static final String OPERATIONS = "..features.workshopoperations..";

    /** Fails when a class outside {@code permitted} (and outside Operations itself) calls the facade method. */
    private static void assertOnlyCalledBy(String method, String... permitted) {
        java.util.List<String> allowed = new java.util.ArrayList<>(java.util.List.of(permitted));
        allowed.add(OPERATIONS);
        ArchRuleDefinition.noClasses()
                .that().resideOutsideOfPackages(allowed.toArray(String[]::new))
                .should().callMethodWhere(new com.tngtech.archunit.base.DescribedPredicate<
                        com.tngtech.archunit.core.domain.JavaCall<?>>("WorkshopOperationsFacade." + method) {
                    @Override
                    public boolean test(com.tngtech.archunit.core.domain.JavaCall<?> call) {
                        return call.getTargetOwner().isEquivalentTo(
                                edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade.class)
                                && call.getTarget().getName().equals(method);
                    }
                })
                .as("WorkshopOperationsFacade." + method + " may be called only by " + java.util.List.of(permitted))
                .check(importedClasses);
    }

    @Test
    @DisplayName("T123: each facade operation with a listed caller is called only by its feature (workshop-interfeature-facades.md, Permitted callers)")
    void facadeOperationsAreCalledOnlyByTheirPermittedFeature() {
        // 003.3 only: per-ticket cancellation, session replacement and the cancellation completion report.
        assertOnlyCalledBy("cancelTicket", "..features.workshopsettlement..");
        assertOnlyCalledBy("replaceTicketSessions", "..features.workshopsettlement..");
        assertOnlyCalledBy("completeCancellationHandoff", "..features.workshopsettlement..");
        // 003.1 only: QR reissue for a recipient change.
        assertOnlyCalledBy("reissueTicketQr", "..features.workshopbooking..");
    }

    @Test
    @DisplayName("015 T023: personalization is its own module with no violation and reads other modules only via facades")
    void personalizationUsesOnlyFacadesAndHasNoInboundDependency() {
        ApplicationModules modules = ApplicationModules.of("edu.fpt.sep490_g22.ppswbs_backend.features");
        assertThat(modules.getModuleByName("personalization"))
                .as("personalization should be detected as a distinct named module under features")
                .isPresent();
        assertThat(modules.detectViolations().getMessages())
                .as("Modulith violations involving personalization")
                .noneMatch(message -> message.contains("personalization"));

        ArchRuleDefinition.noClasses()
                .that().resideInAPackage("..features.personalization..")
                .should().dependOnClassesThat().resideInAnyPackage(
                        "..features.accountmanagement.controller..", "..features.accountmanagement.dao..",
                        "..features.accountmanagement.entity..", "..features.accountmanagement.dto..",
                        "..features.accountmanagement.service..",
                        "..features.productmanagement.controller..", "..features.productmanagement.dao..",
                        "..features.productmanagement.entity..", "..features.productmanagement.service..",
                        "..features.productmanagement.dto..",
                        "..features.readyringsales.controller..", "..features.readyringsales.dao..",
                        "..features.readyringsales.entity..", "..features.readyringsales.service..",
                        "..features.readyringsales.dto..")
                .as("personalization reads FE-01, FE-02 and FE-08 only through their named facades")
                .check(importedClasses);

        ArchRuleDefinition.noClasses()
                .that().resideOutsideOfPackage("..features.personalization..")
                .should().dependOnClassesThat().resideInAPackage("..features.personalization..")
                .as("no module depends on personalization (015 plan: leaf module)")
                .check(importedClasses);
    }

    @Test
    @DisplayName("010 T016/T047: reporting reads source facts only through its read-only source queries, never other modules' code")
    void reportingDependsOnlyOnTheAccountFacade() {
        ApplicationModules modules = ApplicationModules.of("edu.fpt.sep490_g22.ppswbs_backend.features");
        assertThat(modules.getModuleByName("reporting")).isPresent();
        assertThat(modules.detectViolations().getMessages())
                .as("Modulith violations involving reporting")
                .noneMatch(message -> message.contains("reporting"));

        ArchRuleDefinition.noClasses()
                .that().resideInAPackage("..features.reporting..")
                .should().dependOnClassesThat().resideInAnyPackage(
                        "..features.readyringsales..", "..features.workshopbooking..", "..features.workshopsettlement..",
                        "..features.workshopoperations..", "..features.fulfilment..", "..features.custommanufacturing..",
                        "..features.productmanagement..", "..features.loyaltypromotion..",
                        "..features.paymentintegration..", "..features.accountmanagement.controller..",
                        "..features.accountmanagement.dao..", "..features.accountmanagement.entity..",
                        "..features.accountmanagement.service..", "..features.accountmanagement.dto..")
                .as("reporting reaches FE-08 and FE-03 data only through reporting.source SQL and FE-01 only through its facade")
                .check(importedClasses);

        ArchRuleDefinition.noClasses()
                .that().resideOutsideOfPackage("..features.reporting..")
                .should().dependOnClassesThat().resideInAPackage("..features.reporting..")
                .as("no module depends on reporting (leaf module)")
                .check(importedClasses);
    }
}
