const STORAGE_KEY = "jobmaster.user-state.v1";

function loadPersistedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { jobStatuses: {} };
    }

    const parsed = JSON.parse(raw);
    return {
      jobStatuses: parsed.jobStatuses || {},
    };
  } catch (error) {
    console.warn("JobMaster could not load local state.", error);
    return { jobStatuses: {} };
  }
}

function persistState(state) {
  const payload = {
    jobStatuses: state.jobStatuses,
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function createInitialState(providers) {
  const persisted = loadPersistedState();

  return {
    jobs: [],
    filters: {
      query: "",
      providerId: "all",
      jobState: "all",
    },
    sync: {
      globalMessage: "Waiting for provider sync.",
      lastSyncedAt: null,
    },
    activity: [],
    providers: Object.fromEntries(
      providers.map((provider) => [
        provider.id,
        {
          id: provider.id,
          name: provider.name,
          description: provider.description,
          transport: provider.transport,
          status: "idle",
          message: provider.setupHint,
          lastSyncedAt: null,
          jobCount: 0,
        },
      ])
    ),
    jobStatuses: persisted.jobStatuses,
  };
}

function upsertActivity(activity, entry) {
  return [entry, ...activity].slice(0, 8);
}

function mergeJobs(existingJobs, incomingJobs) {
  const nextById = new Map(existingJobs.map((job) => [job.id, job]));

  incomingJobs.forEach((job) => {
    nextById.set(job.id, job);
  });

  return Array.from(nextById.values()).sort((left, right) => {
    const leftTime = left.postedAt ? new Date(left.postedAt).getTime() : 0;
    const rightTime = right.postedAt ? new Date(right.postedAt).getTime() : 0;
    return rightTime - leftTime;
  });
}

export function createStore({ providers }) {
  let state = createInitialState(providers);
  const listeners = new Set();
  const providersById = new Map(providers.map((provider) => [provider.id, provider]));

  function emit() {
    listeners.forEach((listener) => listener());
  }

  function setState(updater) {
    state = updater(state);
    persistState(state);
    emit();
  }

  async function refreshProvider(providerId) {
    const provider = providersById.get(providerId);
    if (!provider) {
      return;
    }

    setState((current) => ({
      ...current,
      providers: {
        ...current.providers,
        [providerId]: {
          ...current.providers[providerId],
          status: "loading",
          message: `Refreshing ${provider.name}...`,
        },
      },
    }));

    try {
      const result = await provider.fetchJobs();
      const syncedAt = result.syncedAt || new Date().toISOString();

      setState((current) => ({
        ...current,
        jobs: mergeJobs(
          current.jobs.filter((job) => job.providerId !== providerId),
          result.jobs
        ),
        sync: {
          globalMessage: `Synced ${result.jobs.length} jobs from ${provider.name}.`,
          lastSyncedAt: syncedAt,
        },
        activity: upsertActivity(current.activity, {
          id: `${providerId}-${syncedAt}`,
          title: `${provider.name} synced`,
          body: result.message || `Loaded ${result.jobs.length} normalized jobs.`,
          time: syncedAt,
        }),
        providers: {
          ...current.providers,
          [providerId]: {
            ...current.providers[providerId],
            status: result.status || "ready",
            message: result.message || `Loaded ${result.jobs.length} jobs.`,
            lastSyncedAt: syncedAt,
            jobCount: result.jobs.length,
          },
        },
      }));
    } catch (error) {
      const failedAt = new Date().toISOString();

      setState((current) => ({
        ...current,
        sync: {
          globalMessage: `${provider.name} needs attention.`,
          lastSyncedAt: current.sync.lastSyncedAt,
        },
        activity: upsertActivity(current.activity, {
          id: `${providerId}-error-${failedAt}`,
          title: `${provider.name} sync failed`,
          body: error.message,
          time: failedAt,
        }),
        providers: {
          ...current.providers,
          [providerId]: {
            ...current.providers[providerId],
            status: "setup",
            message: error.message,
          },
        },
      }));
    }
  }

  return {
    getState() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setFilters(nextFilters) {
      setState((current) => ({
        ...current,
        filters: {
          ...current.filters,
          ...nextFilters,
        },
      }));
    },
    setJobStatus(jobId, nextStatus) {
      setState((current) => {
        const currentStatus = current.jobStatuses[jobId] || "new";
        const status = currentStatus === nextStatus ? "new" : nextStatus;

        return {
          ...current,
          jobStatuses: {
            ...current.jobStatuses,
            [jobId]: status,
          },
        };
      });
    },
    async refreshAllProviders() {
      for (const provider of providers) {
        // Sequential refresh keeps provider-specific messaging predictable.
        await refreshProvider(provider.id);
      }
    },
    refreshProvider,
  };
}

export function selectVisibleJobs(state) {
  const query = state.filters.query.trim().toLowerCase();

  return state.jobs.filter((job) => {
    const trackedStatus = state.jobStatuses[job.id] || "new";

    if (state.filters.providerId !== "all" && job.providerId !== state.filters.providerId) {
      return false;
    }

    if (state.filters.jobState !== "all" && trackedStatus !== state.filters.jobState) {
      return false;
    }

    if (!query) {
      return true;
    }

    const haystack = [
      job.title,
      job.company,
      job.location,
      job.category,
      job.providerName,
      job.summary,
      ...(job.tags || []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });
}
