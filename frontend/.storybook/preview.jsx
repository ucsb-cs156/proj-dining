import "../src/index.css";
import "bootstrap/dist/css/bootstrap.css";
import 'react-toastify/dist/ReactToastify.css';
import "../src/main/styles/theme.css";

import { mswLoader } from 'msw-storybook-addon/csf3'
import { setupWorker } from 'msw/browser'

import { QueryClient, QueryClientProvider } from "react-query";
import { ToastContainer } from "react-toastify";
import {withRouter} from "storybook-addon-remix-react-router";

const queryClient = new QueryClient();

// Set up MSW with our own address for the service worker.
// It is relative, because on GitHub Pages the Storybook is in a subfolder of the site, and
// so is the service worker.

const mswWorkerSetup = async () => {
  const worker = setupWorker();
  await worker.start({
    quiet: true,
    onUnhandledRequest: "bypass",
    serviceWorker: {
      url: "./mockServiceWorker.js",
    },
  });
  return worker;
};

// Per https://storybook.js.org/docs/react/writing-stories/decorators#context-for-mocking
// Here, we provide the context needed for some of the components,
// e.g. the ones that rely on currentUser

/** @type { import('@storybook/react-vite').Preview } */
const preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },

  decorators: [
    (Story) => (
      <QueryClientProvider client={queryClient}>
        <ToastContainer />
        <Story />
      </QueryClientProvider>
    ),
    withRouter,
  ],

  loaders: [mswLoader(mswWorkerSetup)],
  tags: ["autodocs"]
};

export default preview;
