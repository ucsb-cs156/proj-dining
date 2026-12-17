import React from "react";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";
import { ReviewFixtures } from "fixtures/reviewFixtures";
import { http, HttpResponse } from "msw";

import MyReviewsIndexPage from "main/pages/MyReviews/MyReviewsIndexPage";

export default {
  title: "pages/MyReviews/MyReviewsIndexPage",
  component: MyReviewsIndexPage,
  parameters: {
    // Each story has its own API responses, so on the Docs page each one needs its own frame
    docs: { story: { inline: false, height: "600px" } },
  },
};

const Template = () => <MyReviewsIndexPage storybook={true} />;

export const ThreeItemsOrdinaryUser = Template.bind({});

ThreeItemsOrdinaryUser.parameters = {
  msw: [
    http.get("/api/currentUser", () => {
      return HttpResponse.json(apiCurrentUserFixtures.userOnly);
    }),
    http.get("/api/systemInfo", () => {
      return HttpResponse.json(systemInfoFixtures.showingNeither);
    }),
    http.get("/api/reviews/userReviews", () => {
      return HttpResponse.json(ReviewFixtures.threeReviews);
    }),
  ],
};

export const ThreeItemsAdminUser = Template.bind({});

ThreeItemsAdminUser.parameters = {
  msw: [
    http.get("/api/currentUser", () => {
      return HttpResponse.json(apiCurrentUserFixtures.adminUser);
    }),
    http.get("/api/systemInfo", () => {
      return HttpResponse.json(systemInfoFixtures.showingNeither);
    }),
    http.get("/api/reviews/userReviews", () => {
      return HttpResponse.json(ReviewFixtures.threeReviews);
    }),
    http.delete("/api/reviews", () => {
      return HttpResponse.json({}, { status: 200 });
    }),
  ],
};
