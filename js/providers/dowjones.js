const DOW_JONES_CONFIG = {
  location: "barcelona-esp",
  page: 1,
  numItems: 10,
  endpoint: "https://prod-search-api.jobsyn.org/api/v1/solr/search",
};

function createApiUrl() {
  const url = new URL(DOW_JONES_CONFIG.endpoint);
  url.searchParams.set("page", String(DOW_JONES_CONFIG.page));
  url.searchParams.set("location", DOW_JONES_CONFIG.location);
  url.searchParams.set("num_items", String(DOW_JONES_CONFIG.numItems));
  return url.toString();
}

function trimSummary(description) {
  if (!description) {
    return "No summary available yet.";
  }

  const text = description
    .replace(/<[^>]+>/g, " ")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return text.length > 180 ? `${text.slice(0, 177).trim()}...` : text;
}

function buildJobLink(job) {
  if (job.title_slug && job.guid) {
    return `https://dowjones.jobs/${DOW_JONES_CONFIG.location}/${job.title_slug}/${job.guid}/job/`;
  }

  return job.guid ? `https://dowjones.jobs/${job.guid}25` : "#";
}

function normalizeDowJonesJobs(payload) {
  const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];

  return jobs.map((job) => ({
    id: `dowjones:${job.guid || job.reqid || job.id}`,
    providerId: "dowjones",
    providerName: "Dow Jones",
    company: job.company_exact || "Dow Jones",
    title: job.title_exact || "Untitled role",
    link: buildJobLink(job),
    location: job.location_exact || "Unknown location",
    category: job.job_category || "Uncategorized",
    postedAt: job.date_updated || job.date_added || "",
    summary: trimSummary(job.description),
    tags: [job.job_category, job.location_exact].filter(Boolean),
    sourceType: "api",
    raw: job,
  }));
}

async function fetchDowJonesPayload() {
  if (window.location.protocol === "file:") {
    throw new Error("Open JobMaster through http://localhost. The Dow Jones API rejects file:// pages.");
  }

  if (window.location.hostname !== "localhost") {
    throw new Error(
      `Use localhost instead of ${window.location.hostname}. Dow Jones accepts localhost, but rejects 127.0.0.1 and LAN IP origins with "Mismatched origin."`
    );
  }

  const response = await fetch(createApiUrl(), {
    method: "GET",
    headers: {
      Accept: "application/json",
      "X-Origin": "dowjones.jobs",
    },
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(`Dow Jones request failed with ${response.status}: ${text}`);
  }

  return JSON.parse(text);
}

export const dowJonesProvider = {
  id: "dowjones",
  name: "Dow Jones",
  description: "Direct browser fetch for the Barcelona jobs feed.",
  transport: "Browser fetch",
  setupHint: "Serve JobMaster on localhost, then press Refresh.",
  async fetchJobs() {
    const payload = await fetchDowJonesPayload();
    const jobs = normalizeDowJonesJobs(payload);

    return {
      status: "ready",
      jobs,
      syncedAt: new Date().toISOString(),
      message: `Loaded ${jobs.length} Dow Jones jobs for ${DOW_JONES_CONFIG.location}.`,
    };
  },
};
