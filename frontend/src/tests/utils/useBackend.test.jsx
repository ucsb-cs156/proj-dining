import { QueryClient, QueryClientProvider } from "react-query";
import { renderHook, waitFor, act } from "@testing-library/react";

import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { useBackend, useBackendMutation } from "main/utils/useBackend";
import { vi } from "vitest";

vi.mock("react-router");

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => {
  return {
    ...(await importOriginal()),
    toast: (x) => mockToast(x),
  };
});

describe("utils/useBackend tests", () => {
  let axiosMock;

  beforeEach(() => {
    vi.spyOn(console, "error");
    console.error.mockImplementation(() => null);
  });

  afterEach(() => {
    axiosMock?.restore();
    axiosMock = undefined;
    console.error.mockRestore();
    mockToast.mockClear();
  });

  describe("utils/useBackend useBackend tests", () => {
    test("useBackend returns data and status from a successful request", async () => {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);
      const users = [{ id: 1, email: "cgaucho@ucsb.edu" }];

      axiosMock.onGet("/api/admin/users").reply(200, users);

      const { result } = renderHook(
        () =>
          useBackend(
            ["/api/admin/users"],
            { method: "GET", url: "/api/admin/users" },
            [],
          ),
        { wrapper },
      );

      // initialData [] makes isSuccess true before the fetch completes; wait for data
      await waitFor(() => {
        expect(result.current.data).toEqual(users);
      });

      expect(result.current.status).toBe(200);
    });

    test("useBackend has no data or status before the fetch completes when no initialData is given", async () => {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);
      const users = [{ id: 1, email: "cgaucho@ucsb.edu" }];

      axiosMock.onGet("/api/admin/users").reply(200, users);

      const { result } = renderHook(
        () =>
          useBackend(["/api/admin/users"], {
            method: "GET",
            url: "/api/admin/users",
          }),
        { wrapper },
      );

      // Without initialData, nothing is in the cache until the fetch finishes
      expect(result.current.data).toBeUndefined();
      expect(result.current.status).toBeUndefined();

      await waitFor(() => {
        expect(result.current.data).toEqual(users);
      });
      expect(result.current.status).toBe(200);
    });

    test("useBackend handles 404 error correctly", async () => {
      // See: https://react-query.tanstack.com/guides/testing#turn-off-retries
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            // ✅ turns retries off
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);

      axiosMock.onGet("/api/admin/users").reply(404, {});

      const { result } = renderHook(
        () =>
          useBackend(
            ["/api/admin/users"],
            { method: "GET", url: "/api/admin/users" },
            ["initialData"],
          ),
        { wrapper },
      );

      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(result.current.data).toEqual(["initialData"]);
      await waitFor(() => expect(console.error).toHaveBeenCalled());
      const errorMessage = console.error.mock.calls[0][0];
      expect(errorMessage).toMatch(
        "Error communicating with backend via GET on /api/admin/users",
      );
    });
  });

  describe("utils/useBackend useBackendMutation tests", () => {
    test("useBackendMutation handles success correctly", async () => {
      // See: https://react-query.tanstack.com/guides/testing#turn-off-retries
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            // ✅ turns retries off
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);

      queryClient.setQueryData(["/api/recommendationrequest/all"], []);

      axiosMock.onPost("/api/recommendationrequest/post").reply(202, {
        id: 17,
        professorName: "test",
        professorEmail: "testemail@ucsb.edu",
        requesterName: "testname1",
        submissionDate: "2022-02-02T12:00",
        completionDate: "2022-02-02T12:00",
        status: "PENDING",
        details: "test details",
        recommendationTypes: "test",
      });

      const objectToAxiosParams = (request) => ({
        url: "/api/recommendationrequest/post",
        method: "POST",
        params: {
          professorName: request.professorName,
          professorEmail: request.professorEmail,
          requesterName: request.requesterName,
          submissionDate: request.submissionDate,
          completionDate: request.completionDate,
          status: request.status,
          details: request.details,
          recommendationTypes: request.recommendationTypes,
        },
      });

      const onSuccess = vi.fn().mockImplementation((request) => {
        mockToast(
          `New recommendation Created - id: ${request.id} requester name: ${request.requesterName}`,
        );
      });

      const { result } = renderHook(
        () =>
          useBackendMutation(objectToAxiosParams, { onSuccess }, [
            "/api/recommendationrequest/all",
          ]),
        { wrapper },
      );

      const mutation = result.current;
      act(() =>
        mutation.mutate({
          professorName: "test",
          professorEmail: "testemail@ucsb.edu",
          requesterName: "testname1",
          submissionDate: "2022-02-02T12:00",
          completionDate: "2022-02-02T12:00",
          status: "PENDING",
          details: "test details",
          recommendationTypes: "test",
        }),
      );

      await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      expect(mockToast).toHaveBeenCalledWith(
        "New recommendation Created - id: 17 requester name: testname1",
      );
      expect(
        queryClient.getQueryState(["/api/recommendationrequest/all"])
          .isInvalidated,
      ).toBe(true);
    });

    test("useBackendMutation invalidates every key in an array of query keys", async () => {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);

      queryClient.setQueryData(["/api/reviews/userReviews"], []);
      queryClient.setQueryData(["/api/reviews/needsmoderation"], []);
      queryClient.setQueryData(["/api/some/otherKey"], []);

      axiosMock.onDelete("/api/reviews/reviewer").reply(200, {});

      const objectToAxiosParams = (id) => ({
        url: "/api/reviews/reviewer",
        method: "DELETE",
        params: { id },
      });

      const onSuccess = vi.fn();

      const { result } = renderHook(
        () =>
          useBackendMutation(objectToAxiosParams, { onSuccess }, [
            "/api/reviews/userReviews",
            "/api/reviews/needsmoderation",
          ]),
        { wrapper },
      );

      act(() => result.current.mutate(1));

      await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      expect(
        queryClient.getQueryState(["/api/reviews/userReviews"]).isInvalidated,
      ).toBe(true);
      expect(
        queryClient.getQueryState(["/api/reviews/needsmoderation"])
          .isInvalidated,
      ).toBe(true);
      expect(
        queryClient.getQueryState(["/api/some/otherKey"]).isInvalidated,
      ).toBe(false);
    });

    test("useBackendMutation silently ignores non-array keys", async () => {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);

      queryClient.setQueryData(["/api/reviews/userReviews"], []);

      axiosMock.onDelete("/api/reviews/reviewer").reply(200, {});

      const objectToAxiosParams = (id) => ({
        url: "/api/reviews/reviewer",
        method: "DELETE",
        params: { id },
      });

      const onSuccess = vi.fn();

      const { result } = renderHook(
        () =>
          useBackendMutation(
            objectToAxiosParams,
            { onSuccess },
            "/api/reviews/userReviews",
          ),
        { wrapper },
      );

      act(() => result.current.mutate(1));

      await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      expect(
        queryClient.getQueryState(["/api/reviews/userReviews"]).isInvalidated,
      ).toBe(false);
    });

    test("useBackendMutation handles error correctly", async () => {
      // See: https://react-query.tanstack.com/guides/testing#turn-off-retries
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: {
            // ✅ turns retries off
            retry: false,
          },
        },
      });
      const wrapper = ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      axiosMock = new AxiosMockAdapter(axios);
      axiosMock.onPost("/api/recommendationrequest/post").reply(404);

      const objectToAxiosParams = (request) => ({
        url: "/api/recommendationrequest/post",
        method: "POST",
        params: {
          professorName: request.professorName,
          professorEmail: request.professorEmail,
          requesterName: request.requesterName,
          submissionDate: request.submissionDate,
          completionDate: request.completionDate,
          status: request.status,
          details: request.details,
          recommendationTypes: request.recommendationTypes,
        },
      });

      const onSuccess = vi.fn().mockImplementation((request) => {
        mockToast(
          `New recommendation Created - id: ${request.id} requester name: ${request.requesterName}`,
        );
      });

      const { result } = renderHook(
        () => useBackendMutation(objectToAxiosParams, { onSuccess }),
        { wrapper },
      );

      const mutation = result.current;

      mutation.mutate(
        {
          professorName: "test",
          professorEmail: "testemail@ucsb.edu",
          requesterName: "testname1",
          submissionDate: "2022-02-02T12:00",
          completionDate: "2022-02-02T12:00",
          status: "PENDING",
          details: "test details",
          recommendationTypes: "test",
        },
        {
          onError: (e) =>
            console.error(
              "onError from mutation.mutate called!",
              String(e).substring(0, 199),
            ),
        },
      );

      await waitFor(() => expect(mockToast).toHaveBeenCalled());

      // Collect all toast messages
      const toastCalls = mockToast.mock.calls.map((c) => c[0]);

      // Verify at least one contains "Axios Error"
      const axiosErrorToast = toastCalls.find((msg) =>
        msg.includes("Axios Error"),
      );
      expect(axiosErrorToast).toBeDefined();

      // Verify the message includes the actual status code
      expect(axiosErrorToast).toContain("Request failed with status code 404");

      // Verify the message is not empty
      expect(axiosErrorToast).not.toBe("");

      // NEW: Verify the second toast call contains the error data and is not empty
      const secondToastCall = mockToast.mock.calls[1][0];
      expect(secondToastCall).toContain(
        "Error: Request failed with status code 404",
      );
      expect(secondToastCall).not.toBe(""); // Must not be empty string

      expect(mockToast).toHaveBeenCalledWith(
        "Error: Request failed with status code 404",
      );

      expect(console.error).toHaveBeenCalledTimes(3);
      const errorMessage0 = console.error.mock.calls[0][0];
      expect(errorMessage0).toMatch(/Axios Error:/);
      const errorMessage1 = console.error.mock.calls[1][0];
      expect(errorMessage1.message).toMatch(
        /Request failed with status code 404/,
      );
      const errorMessage2 = console.error.mock.calls[2][0];
      expect(errorMessage2).toMatch(/onError from mutation.mutate called!/);
    });
  });
});
