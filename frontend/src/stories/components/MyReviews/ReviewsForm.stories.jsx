import React from "react";
import ReviewForm from "main/components/MyReviews/ReviewForm";
import { ReviewFixtures } from "fixtures/reviewFixtures";
import MockDate from "mockdate";

export default {
  title: "components/MyReviews/ReviewsForm",
  component: ReviewForm,
  // The form starts with the current date and time, so freeze it: otherwise the story changes
  // every minute
  beforeEach: () => {
    MockDate.set("2026-10-01T12:00:00");
    return () => MockDate.reset();
  },
};

const Template = (args) => {
  return <ReviewForm {...args} />;
};

export const RegView = Template.bind({});
RegView.args = {
  initialItemName: ReviewFixtures.oneReview.item.name,
  submitAction: () => {},
};
