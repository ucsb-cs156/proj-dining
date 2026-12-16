import React from "react";
import { Modal, Button, Form } from "react-bootstrap";

export default function ModerationModal({
  show,
  onHide,
  status,
  moderatorComments,
  onModeratorCommentsChange,
  onSubmit,
  review,
}) {
  const isApproval = status === "APPROVED";
  const title = isApproval ? "Approve Review" : "Reject Review";
  const actionText = isApproval ? "Approve" : "Reject";
  const instructions = isApproval
    ? "Moderator comments are optional when approving a review."
    : "Please add moderator comments before rejecting this review.";
  const isTooLong = moderatorComments.length > 255;
  // Only a rejection needs a comment, so that the reviewer learns the reason
  const isMissingComments = !isApproval && !moderatorComments.trim();

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>{instructions}</p>
        <Form.Group controlId="moderatorComments">
          <Form.Label>Moderator Comments</Form.Label>
          <Form.Control
            as="textarea"
            rows={4}
            value={moderatorComments}
            onChange={(e) => onModeratorCommentsChange(e.target.value)}
            placeholder="Enter your moderator comments here"
            isInvalid={isTooLong}
            data-testid="moderation-modal-comments"
          />
          <Form.Control.Feedback type="invalid">
            {isTooLong && "Max length 255 characters."}
          </Form.Control.Feedback>
        </Form.Group>
        {review && (
          <div className="mt-3">
            <strong>Review ID:</strong> {review.id}
            <br />
            <strong>Item:</strong> {review.item?.name ?? "Unknown"}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Cancel
        </Button>
        <Button
          variant={isApproval ? "primary" : "danger"}
          onClick={onSubmit}
          disabled={isMissingComments || isTooLong}
          data-testid="moderation-modal-submit"
        >
          {actionText}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
