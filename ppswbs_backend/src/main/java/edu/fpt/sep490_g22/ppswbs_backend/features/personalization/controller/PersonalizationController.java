package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.CategoryInterestList;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.ReasonCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.Recommendation;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.RecommendationList;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.RecommendationReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.PersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.RecordProductViewRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.SettingState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto.PersonalizationDtos.UpdatePersonalizationSettingRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationActorResolver;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.ProductViewService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.RecommendationService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.OptionalLong;

/**
 * Personalization routes of the current Member (015 contracts/personalization-api.openapi.yaml). The Member always
 * comes from the verified token through {@link PersonalizationActorResolver}; no route accepts a member ID (FR-022).
 * Responses carry personal data and are never cached.
 *
 * <p>T013: settings GET/PUT and history DELETE. T015: view recording. T021: recommendations.
 */
@RestController
@RequestMapping("/api/v1/members/me")
public class PersonalizationController {

    private final PersonalizationActorResolver actors;
    private final PersonalizationSettingService settings;
    private final ProductViewService views;
    private final RecommendationService recommendations;

    public PersonalizationController(PersonalizationActorResolver actors, PersonalizationSettingService settings,
                                     ProductViewService views, RecommendationService recommendations) {
        this.actors = actors;
        this.settings = settings;
        this.views = views;
        this.recommendations = recommendations;
    }

    /**
     * WF-05. Up to 8 products with one reason each; {@code personalized} is true when a slot comes from the Member's
     * own purchases, cart or views. Empty items mean the client hides the strip.
     */
    @GetMapping("/product-recommendations")
    public ResponseEntity<RecommendationList> listRecommendations() {
        long member = actors.requireActiveMember();
        InterestScorer.Selection selection = recommendations.recommend(member);
        return ok(new RecommendationList(selection.personalized(), selection.picks().stream()
                .map(PersonalizationController::toResponse)
                .toList()));
    }

    /**
     * The Member's categories by interest, highest first (thinh 2026-12-01): the client passes them to the public
     * product list so those categories come first. Empty when personalization is not ON.
     */
    @GetMapping("/category-interests")
    public ResponseEntity<CategoryInterestList> listCategoryInterests() {
        long member = actors.requireActiveMember();
        RecommendationService.Interests interests = recommendations.interests(member);
        return ok(new CategoryInterestList(
                interests.categoryIds().stream().map(String::valueOf).toList(),
                interests.bestSellerProductIds().stream().map(String::valueOf).toList()));
    }

    /** WF-01. */
    @GetMapping("/personalization-settings")
    public ResponseEntity<PersonalizationSetting> getSetting() {
        long member = actors.requireActiveMember();
        return ok(toResponse(settings.read(member)));
    }

    /** WF-02. Repeating the current state returns it unchanged and is not audited. */
    @PutMapping("/personalization-settings")
    public ResponseEntity<PersonalizationSetting> updateSetting(
            @Valid @RequestBody UpdatePersonalizationSettingRequest request) {
        long member = actors.requireActiveMember();
        PersonalizationState requested = PersonalizationState.valueOf(request.state().name());
        return ok(toResponse(settings.update(member, requested)));
    }

    /**
     * WF-03. Always 204 for an eligible Member, whether the view was stored or ignored; the response does not tell
     * which (contract). A well-formed ID above the largest possible product ID is an unknown product, not a 400.
     */
    @PostMapping("/product-views")
    public ResponseEntity<Void> recordView(@Valid @RequestBody RecordProductViewRequest request) {
        long member = actors.requireActiveMember();
        productId(request.productId()).ifPresent(product -> views.record(member, product));
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    /** WF-04. Always 204, also when there was nothing to delete. */
    @DeleteMapping("/product-views")
    public ResponseEntity<Void> deleteViews() {
        long member = actors.requireActiveMember();
        views.deleteAll(member);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    /** The ID already matches the contract pattern; only its range can still be outside {@code long}. */
    private static OptionalLong productId(String publicId) {
        try {
            return OptionalLong.of(Long.parseLong(publicId));
        } catch (NumberFormatException aboveLongRange) {
            return OptionalLong.empty();
        }
    }

    private static Recommendation toResponse(InterestScorer.Pick pick) {
        Long source = pick.sourceProductId();
        return new Recommendation(pick.product().card(), new RecommendationReason(
                ReasonCode.valueOf(pick.reason().name()),
                source == null ? null : Long.toString(source),
                pick.sourceProductName()));
    }

    private static PersonalizationSetting toResponse(PersonalizationSettingService.Setting setting) {
        return new PersonalizationSetting(SettingState.valueOf(setting.state().name()), setting.changedAt());
    }

    private static <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
