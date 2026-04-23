function formatTime(value) {
  if (!value) {
    return "Not synced yet";
  }

  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDate(value) {
  if (!value) {
    return "Date unavailable";
  }

  return new Date(value).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function renderProviderOptions(bindings, state, providers) {
  const value = bindings.providerFilter.value || state.filters.providerId;
  bindings.providerFilter.replaceChildren();

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All providers";
  bindings.providerFilter.appendChild(allOption);

  providers.forEach((provider) => {
    const option = document.createElement("option");
    option.value = provider.id;
    option.textContent = provider.name;
    bindings.providerFilter.appendChild(option);
  });

  bindings.providerFilter.value = value;
}

function renderProviders(bindings, state, onRefreshProvider) {
  bindings.providerList.replaceChildren();

  Object.values(state.providers).forEach((provider) => {
    const item = document.createElement("article");
    item.className = "provider-item";

    const main = document.createElement("div");

    const title = document.createElement("h3");
    title.textContent = provider.name;

    const status = document.createElement("p");
    status.className = "provider-status";
    status.textContent = provider.message;

    const meta = document.createElement("p");
    meta.className = "provider-meta";
    meta.textContent = `${provider.transport} | ${provider.jobCount} jobs | ${formatTime(provider.lastSyncedAt)}`;

    main.append(title, status, meta);

    const button = document.createElement("button");
    button.className = "button";
    button.type = "button";
    button.textContent = provider.status === "loading" ? "Refreshing..." : "Refresh";
    button.disabled = provider.status === "loading";
    button.addEventListener("click", () => {
      void onRefreshProvider(provider.id);
    });

    item.append(main, button);
    bindings.providerList.appendChild(item);
  });
}

function renderJobs(bindings, state, visibleJobs) {
  bindings.jobList.replaceChildren();
  bindings.emptyState.hidden = visibleJobs.length > 0;
  bindings.jobList.hidden = visibleJobs.length === 0;

  if (visibleJobs.length === 0) {
    bindings.emptyText.textContent =
      state.jobs.length === 0
        ? "No jobs loaded yet. Start by refreshing the Dow Jones feed."
        : "No jobs match your current search or status filters.";
    return;
  }

  const fragment = document.createDocumentFragment();

  visibleJobs.forEach((job) => {
    const trackedStatus = state.jobStatuses[job.id] || "new";

    const card = document.createElement("article");
    card.className = "job-card";

    const header = document.createElement("div");
    header.className = "job-header";

    const titleWrap = document.createElement("div");

    const source = document.createElement("p");
    source.className = "job-source";
    source.textContent = job.providerName;

    const title = document.createElement("h3");
    title.className = "job-title";
    const link = document.createElement("a");
    link.href = job.link;
    link.target = "_blank";
    link.rel = "noreferrer noopener";
    link.textContent = job.title;
    title.appendChild(link);

    const subtitle = document.createElement("p");
    subtitle.className = "job-subtitle";
    subtitle.textContent = `${job.company} | ${job.location}`;

    titleWrap.append(source, title, subtitle);

    const badge = document.createElement("span");
    badge.className = "job-badge";
    badge.textContent = trackedStatus;

    header.append(titleWrap, badge);

    const meta = document.createElement("p");
    meta.className = "job-meta";
    meta.textContent = `${job.category} | ${formatDate(job.postedAt)}`;

    const summary = document.createElement("p");
    summary.className = "job-summary";
    summary.textContent = job.summary;

    const actions = document.createElement("div");
    actions.className = "job-actions";

    ["saved", "applied", "dismissed"].forEach((status) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `chip-button ${trackedStatus === status ? "is-active" : ""}`;
      button.dataset.jobId = job.id;
      button.dataset.statusAction = status;
      button.textContent = status;
      actions.appendChild(button);
    });

    card.append(header, meta, summary, actions);
    fragment.appendChild(card);
  });

  bindings.jobList.appendChild(fragment);
}

function renderActivity(bindings, state) {
  bindings.activity.textContent =
    state.activity[0]?.body || "Your sync history and provider errors will appear here.";
}

function renderSummary(bindings, state, visibleJobs) {
  const saved = Object.values(state.jobStatuses).filter((value) => value === "saved").length;
  const applied = Object.values(state.jobStatuses).filter((value) => value === "applied").length;

  bindings.totalCount.textContent = `${visibleJobs.length}`;
  bindings.savedCount.textContent = `${saved}`;
  bindings.appliedCount.textContent = `${applied}`;
  bindings.syncText.textContent = state.sync.globalMessage;
  bindings.syncTime.textContent = formatTime(state.sync.lastSyncedAt);
}

export function renderApp({ state, visibleJobs, providers, bindings, onRefreshProvider }) {
  renderProviderOptions(bindings, state, providers);
  renderProviders(bindings, state, onRefreshProvider);
  renderJobs(bindings, state, visibleJobs);
  renderActivity(bindings, state);
  renderSummary(bindings, state, visibleJobs);
}
