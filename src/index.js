const providers = {
  ecb: () => require("./providers/ecb"),
  frc: () => require("./providers/frc"),
  oxr: () => require("./providers/oxr"),
};

function normalizeProviderName(provider) {
  if (!provider) return "ecb";
  const key = String(provider).trim().toLowerCase();
  if (!providers[key]) {
    throw new Error(`Unsupported currency provider: ${provider}`);
  }
  return key;
}

async function fetchCurrencies(provider = "ecb", baseCurrency = "EUR", options = {}) {
  const providerKey = normalizeProviderName(provider);
  const moduleFactory = providers[providerKey];
  const providerModule = moduleFactory();
  if (typeof providerModule.fetchRates !== "function") {
    throw new Error(`Provider module '${providerKey}' does not expose fetchRates`);
  }
  const base = baseCurrency ? String(baseCurrency).toUpperCase() : "EUR";
  return providerModule.fetchRates(base, options);
}

async function fetchCurrency(providerOrBase = "ecb", currency = "NOK", baseCurrency = "EUR", options = {}) {
  let provider = providerOrBase;
  let base = baseCurrency;

  // Backwards compatibility: if the second argument is omitted and the first argument
  // looks like a currency code (length === 3) while the default provider is used,
  // treat the first argument as the base currency.
  if (arguments.length === 2 && typeof providerOrBase === "string" && providerOrBase.length === 3) {
    base = providerOrBase;
    provider = "ecb";
  }

  const rates = await fetchCurrencies(provider, base, options);
  const code = String(currency || "NOK").toUpperCase();
  const value = rates?.rates?.[code];
  if (value === undefined) {
    throw new Error(`Currency rate for ${code} not available`);
  }
  return { currency: code, value };
}

module.exports = {
  fetchCurrencies,
  fetchCurrency,
};
