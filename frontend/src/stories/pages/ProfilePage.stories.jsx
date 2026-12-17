import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";
import { http, HttpResponse } from "msw";

import ProfilePage from "main/pages/ProfilePage";

export default {
  title: "pages/ProfilePage",
  component: ProfilePage,
  parameters: {
    // Each story has its own API responses, so on the Docs page each one needs its own frame
    docs: { story: { inline: false, height: "600px" } },
  },
};

const Template = () => <ProfilePage />;

// A plain picture instead of the photo on Google's server, which does not always answer
const profilePicture = http.get("https://lh3.googleusercontent.com/*", () => {
  return new HttpResponse(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#6c757d"/></svg>',
    { headers: { "Content-Type": "image/svg+xml" } },
  );
});

export const RegularUser = Template.bind({});
RegularUser.parameters = {
  msw: {
    handlers: [
      http.get("/api/currentUser", () => {
        return HttpResponse.json(apiCurrentUserFixtures.userOnly);
      }),
      http.get("/api/systemInfo", () => {
        return HttpResponse.json(systemInfoFixtures.showingNeither);
      }),
      profilePicture,
    ],
  },
};

export const AdminUser = Template.bind({});
AdminUser.parameters = {
  msw: {
    handlers: [
      http.get("/api/currentUser", () => {
        return HttpResponse.json(apiCurrentUserFixtures.adminUser);
      }),
      http.get("/api/systemInfo", () => {
        return HttpResponse.json(systemInfoFixtures.showingBoth);
      }),
      profilePicture,
    ],
  },
};
