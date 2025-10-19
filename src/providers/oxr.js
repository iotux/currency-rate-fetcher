const axios = require("axios");

const DEFAULT_BASE_URL = "https://openexchangerates.org/api/latest.json";

function normalizeRates(rates, targetBase) {
  const base = targetBase.toUpperCase();
  if (base === "USD") {
    return { base, rates: { ...rates, USD: 1 } };
  }
  if (!rates[base]) {
    throw new Error(`Currency rate for ${base} not available in OXR feed`);
  }
  const baseRate = rates[base];
  const converted = Object.entries(rates).reduce((acc, [code, value]) => {
    acc[code] = Number((value / baseRate).toFixed(12));
    return acc;
  }, {});
  converted[base] = 1;
  converted.USD = Number((1 / baseRate).toFixed(12));
  return { base, rates: converted };
}

async function fetchRates(baseCurrency = "USD", options = {}) {
  const base = baseCurrency ? baseCurrency.toUpperCase() : "USD";
  const appId =
    options.appId || process.env.OXR_APP_ID || process.env.OPEN_EXCHANGE_RATES_APP_ID;
  if (!appId) {
    throw new Error(
      "Open Exchange Rates provider requires an appId (set options.appId or OXR_APP_ID env)",
    );
  }

  const baseUrl = options.baseUrl || DEFAULT_BASE_URL;
  const url = new URL(baseUrl);
  url.searchParams.set("app_id", appId);
  // Always request USD base (free tier). We'll adjust later if a different base was requested.
  url.searchParams.set("base", "USD");

  const response = await axios.get(url.toString(), {
    headers: {
      accept: "application/json",
    },
  });

  if (response.status !== 200) {
    throw new Error(
      `Currency fetch error ${response.status}: ${response.statusText}`,
    );
  }

  const payload = response.data;
  if (!payload || typeof payload !== "object" || !payload.rates) {
    throw new Error("Unexpected response structure from Open Exchange Rates");
  }

  const timestamp = payload.timestamp
    ? new Date(payload.timestamp * 1000)
    : new Date();
  const date = Number.isNaN(timestamp.getTime())
    ? new Date().toISOString().slice(0, 10)
    : timestamp.toISOString().slice(0, 10);

  const { rates: normalizedRates, base: resolvedBase } = normalizeRates(
    payload.rates,
    base,
  );

  return {
    status: "OK",
    fetchedAt: new Date().toISOString(),
    source: url.toString(),
    date,
    base: resolvedBase,
    rates: normalizedRates,
  };
}

module.exports = {
  fetchRates,
};
