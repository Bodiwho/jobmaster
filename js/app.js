import { createStore, selectVisibleJobs } from "./store.js";
import { providers } from "./providers/index.js";
import { renderApp } from "./ui/render.js";

const store = createStore({ providers });

const actions = {
  async refreshAll() {
    await store.refreshAllProviders();
  },
  async refreshProvider(providerId) {
    await store.refreshProvider(providerId);
  },
  setSearch(query) {
    store.setFilters({ query });
  },
  setProviderFilter(providerId) {
    store.setFilters({ providerId });
  },
  setStatusFilter(jobState) {
    store.setFilters({ jobState });
  },
  setJobStatus(jobId, status) {
    store.setJobStatus(jobId, status);
  },
};

const rootBindings = {
  refreshAllButton: document.querySelector("#refresh-all-button"),
  searchInput: document.querySelector("#search-input"),
  providerFilter: document.querySelector("#provider-filter"),
  jobStatusFilter: document.querySelector("#job-status-filter"),
  providerList: document.querySelector("#provider-list"),
  jobList: document.querySelector("#job-list"),
  emptyState: document.querySelector("#empty-state"),
  emptyText: document.querySelector("#empty-text"),
  activity: document.querySelector("#activity"),
  syncText: document.querySelector("#sync-text"),
  syncTime: document.querySelector("#sync-time"),
  totalCount: document.querySelector("#total-count"),
  savedCount: document.querySelector("#saved-count"),
  appliedCount: document.querySelector("#applied-count"),
};

rootBindings.refreshAllButton.addEventListener("click", () => {
  void actions.refreshAll();
});

rootBindings.searchInput.addEventListener("input", (event) => {
  actions.setSearch(event.target.value);
});

rootBindings.providerFilter.addEventListener("change", (event) => {
  actions.setProviderFilter(event.target.value);
});

rootBindings.jobStatusFilter.addEventListener("change", (event) => {
  actions.setStatusFilter(event.target.value);
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-job-status-action]");
  if (!button) {
    return;
  }

  const { jobId, statusAction } = button.dataset;
  actions.setJobStatus(jobId, statusAction);
});

function paint() {
  const state = store.getState();
  const visibleJobs = selectVisibleJobs(state);

  renderApp({
    state,
    visibleJobs,
    providers,
    bindings: rootBindings,
    onRefreshProvider: actions.refreshProvider,
  });
}

store.subscribe(paint);
paint();

function bootInitialRefresh() {
  const run = () => {
    window.setTimeout(() => {
      void actions.refreshAll();
    }, 150);
  };

  if (document.readyState === "complete") {
    run();
    return;
  }

  window.addEventListener("load", run, { once: true });
}

bootInitialRefresh();
