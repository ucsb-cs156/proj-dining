package edu.ucsb.cs156.dining.controllers;

import com.fasterxml.jackson.core.JsonProcessingException;
import edu.ucsb.cs156.dining.entities.MenuItem;
import edu.ucsb.cs156.dining.entities.Review;
import edu.ucsb.cs156.dining.entities.User;
import edu.ucsb.cs156.dining.errors.EntityNotFoundException;
import edu.ucsb.cs156.dining.models.CurrentUser;
import edu.ucsb.cs156.dining.models.EditedReview;
import edu.ucsb.cs156.dining.repositories.MenuItemRepository;
import edu.ucsb.cs156.dining.repositories.ReviewRepository;
import edu.ucsb.cs156.dining.services.ModeratorNotificationService;
import edu.ucsb.cs156.dining.statuses.ModerationStatus;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.hierarchicalroles.RoleHierarchy;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** This is a REST controller for Reviews */
@Tag(name = "Review")
@RequestMapping("/api/reviews")
@RestController
@Slf4j
public class ReviewController extends ApiController {

  /**
   * The longest comment that fits in the REVIEWER_COMMENTS and MODERATOR_COMMENTS columns, which
   * are both VARCHAR(255).
   */
  static final int MAX_COMMENTS_LENGTH = 255;

  private boolean hasReviewerComments(String reviewerComments) {
    return reviewerComments != null && !reviewerComments.trim().isEmpty();
  }

  private void checkCommentsLength(String comments) {
    if (comments != null && comments.length() > MAX_COMMENTS_LENGTH) {
      throw new IllegalArgumentException(
          "Comments must be at most %d characters.".formatted(MAX_COMMENTS_LENGTH));
    }
  }

  @ExceptionHandler(IllegalArgumentException.class)
  public ResponseEntity<Map<String, String>> handleValidationExceptions(
      IllegalArgumentException ex) {
    Map<String, String> errors = new HashMap<>();
    errors.put("error", ex.getMessage());
    return ResponseEntity.badRequest().body(errors);
  }

  @Autowired ReviewRepository reviewRepository;

  @Autowired MenuItemRepository menuItemRepository;

  @Autowired ModeratorNotificationService moderatorNotificationService;

  @Autowired RoleHierarchy roleHierarchy;

  private boolean currentUserHasRole(String role) {
    return roleHierarchy.getReachableGrantedAuthorities(getCurrentUser().getRoles()).stream()
        .map(GrantedAuthority::getAuthority)
        .anyMatch(role::equals);
  }

  /**
   * This method returns a list of all Reviews.
   *
   * @return a list of all Reviews
   */
  @Operation(summary = "List all Reviews")
  @PreAuthorize("hasRole('ROLE_ADMIN')")
  @GetMapping("/all")
  public Iterable<Review> allReviews() {
    log.info("Attempting to log all reviews");
    Iterable<Review> reviews = reviewRepository.findAll();
    log.info("all reviews found, ", reviews);
    return reviews;
  }

  /**
   * This method returns a list of all Reviews.
   *
   * @return a list of all Reviews
   */
  @Operation(summary = "List all approved reviews for a specific item")
  @GetMapping("/approved/forItem/{itemId}")
  public Iterable<Review> allApprovedReviewsForItem(
      @Parameter(name = "itemId") @PathVariable("itemId") long itemId) {
    log.info("Attempting to log all approved reviews for item with id: {}", itemId);
    MenuItem item =
        menuItemRepository
            .findById(itemId)
            .orElseThrow(() -> new EntityNotFoundException(MenuItem.class, itemId));
    Iterable<Review> reviews =
        reviewRepository.findByItemAndStatus(item, ModerationStatus.APPROVED);
    log.info("all approved reviews for item found, ", reviews);
    return reviews;
  }

  /**
   * This method allows a user to submit a review
   *
   * @return message that says an review was added to the database
   * @param itemId id of the item
   * @param dateItemServed localDataTime All others params must not be parameters and instead
   *     derived from data sources that are dynamic (Date), or set to be null or some other
   *     signifier
   */
  @Operation(summary = "Create a new review")
  @PreAuthorize("hasRole('ROLE_USER')")
  @PostMapping("/post")
  public Review postReview(
      @Parameter(name = "itemId") @RequestParam long itemId,
      @Parameter(description = "Comments by the reviewer, can be blank")
          @RequestParam(required = false)
          String reviewerComments,
      @Parameter(name = "itemsStars") @RequestParam Long itemsStars,
      @Parameter(
              name = "dateItemServed",
              description =
                  "date (in iso format, e.g. YYYY-mm-ddTHH:MM:SS; see https://en.wikipedia.org/wiki/ISO_8601)")
          @RequestParam("dateItemServed")
          @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
          LocalDateTime dateItemServed) // For
      throws JsonProcessingException {
    LocalDateTime now = LocalDateTime.now();
    Review review = new Review();
    review.setDateItemServed(dateItemServed);

    if (hasReviewerComments(reviewerComments)) {
      checkCommentsLength(reviewerComments);
      review.setReviewerComments(reviewerComments);
    } else {
      review.setStatus(ModerationStatus.APPROVED);
    }

    // Ensure user inputs rating 1-5
    if (itemsStars < 1 || itemsStars > 5) {
      throw new IllegalArgumentException("Items stars must be between 1 and 5.");
    }

    review.setItemsStars(itemsStars);

    MenuItem reviewedItem =
        menuItemRepository
            .findById(itemId)
            .orElseThrow(() -> new EntityNotFoundException(MenuItem.class, itemId));

    review.setItem(reviewedItem);
    CurrentUser user = getCurrentUser();
    review.setReviewer(user.getUser());
    log.info("reviews={}", review);
    // Decide before saving: a review with comments starts out AWAITING_REVIEW.
    boolean needsModeration = review.getStatus() == ModerationStatus.AWAITING_REVIEW;
    review = reviewRepository.save(review);
    // Only after the review is saved, so email problems can never stop it from being saved.
    // notifyModerators never throws.
    if (needsModeration) {
      moderatorNotificationService.notifyModerators(review);
    }
    return review;
  }

  /**
   * This method allows a user to get a list of reviews that they have previously made. Only user
   * can only get a list of their own reviews, and you cant request another persons reviews
   *
   * @return a list of reviews sent by a given user
   */
  @Operation(summary = "Get all reviews a user has sent: only callable by the user")
  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/userReviews")
  public Iterable<Review> get_all_review_by_user_id() {
    CurrentUser user = getCurrentUser();
    Iterable<Review> reviews = reviewRepository.findByReviewer(user.getUser());
    return reviews;
  }

  @Operation(summary = "Edit a review")
  @PreAuthorize("hasRole('ROLE_USER')")
  @PutMapping("/reviewer")
  public Review editReview(@Parameter Long id, @RequestBody @Valid EditedReview incoming) {

    Review oldReview =
        reviewRepository
            .findById(id)
            .orElseThrow(() -> new EntityNotFoundException(Review.class, id));
    User current = getCurrentUser().getUser();
    if (current.getId() != oldReview.getReviewer().getId()) {
      throw new AccessDeniedException("No permission to edit review");
    }

    if (incoming.getItemStars() < 1 || incoming.getItemStars() > 5) {
      throw new IllegalArgumentException("Items stars must be between 1 and 5.");
    } else {
      oldReview.setItemsStars(incoming.getItemStars());
    }

    if (hasReviewerComments(incoming.getReviewerComments())) {
      checkCommentsLength(incoming.getReviewerComments());
      oldReview.setReviewerComments(incoming.getReviewerComments());
      oldReview.setStatus(ModerationStatus.AWAITING_REVIEW);
    } else {
      oldReview.setReviewerComments(null);
      oldReview.setStatus(ModerationStatus.APPROVED);
    }

    oldReview.setDateItemServed(incoming.getDateItemServed());

    oldReview.setModeratorComments(null);

    Review review = reviewRepository.save(oldReview);

    return review;
  }

  @Operation(summary = "Delete a review")
  @PreAuthorize("hasRole('ROLE_USER')")
  @DeleteMapping("/reviewer")
  public Object deleteReview(@Parameter Long id) {
    Review review =
        reviewRepository
            .findById(id)
            .orElseThrow(() -> new EntityNotFoundException(Review.class, id));

    User current = getCurrentUser().getUser();
    if (current.getId() != review.getReviewer().getId() && !currentUserHasRole("ROLE_ADMIN")) {
      throw new AccessDeniedException("No permission to delete review");
    }

    reviewRepository.delete(review);
    return genericMessage("Review with id %s deleted".formatted(id));
  }

  @Operation(summary = "Moderate a review")
  @PreAuthorize("hasRole('ROLE_MODERATOR')")
  @PutMapping("/moderate")
  public Review moderateReview(
      @Parameter Long id, @Parameter ModerationStatus status, @Parameter String moderatorComments) {
    Review review =
        reviewRepository
            .findById(id)
            .orElseThrow(() -> new EntityNotFoundException(Review.class, id));

    checkCommentsLength(moderatorComments);
    review.setModeratorComments(moderatorComments);
    review.setStatus(status);

    review = reviewRepository.save(review);
    return review;
  }

  @Operation(summary = "See reviews that need moderation")
  @PreAuthorize("hasRole('ROLE_MODERATOR')")
  @GetMapping("/needsmoderation")
  public Iterable<Review> needsmoderation() {
    Iterable<Review> reviewsList = reviewRepository.findByStatus(ModerationStatus.AWAITING_REVIEW);
    return reviewsList;
  }

  @PreAuthorize("hasRole('ROLE_USER')")
  @GetMapping("/{id}")
  public Review getReviewById(@PathVariable Long id) {

    // 1. Look up the review or 404
    Review review =
        reviewRepository
            .findById(id)
            .orElseThrow(() -> new EntityNotFoundException(Review.class, id));

    // 2. Get current requester
    User requester = getCurrentUser().getUser();

    // 3. Evaluate permissions
    boolean isOwner = (review.getReviewer().getId() == requester.getId());

    // 4. Enforce access rules (admins are moderators via the role hierarchy)
    if (!(isOwner || currentUserHasRole("ROLE_MODERATOR"))) {
      throw new AccessDeniedException("No permission to view this review");
    }

    // 5. Return the review
    return review;
  }
}
