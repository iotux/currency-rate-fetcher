const axios = require("axios");
const convert = require("xml-js");

const DEFAULT_CURRENCY_URL =
  "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

function parseRates(xml) {
  const data = convert.xml2js(xml, { compact: true, spaces: 2 });
  const root = data["gesmes:Envelope"];
  if (!root || !root.Cube || !root.Cube.Cube) {
    throw new Error("Unexpected currency XML structure from ECB");
  }

  const cubeRoot = root.Cube.Cube;
  const date = cubeRoot._attributes && cubeRoot._attributes.time;
  if (!date) {
    throw new Error("Currency feed missing date attribute");
  }

  const entries = Array.isArray(cubeRoot.Cube) ? cubeRoot.Cube : [cubeRoot.Cube];
  const rates = entries.reduce(
    (acc, cube) => {
      if (
        cube &&
        cube._attributes &&
        cube._attributes.currency &&
        cube._attributes.rate
      ) {
        acc[cube._attributes.currency.toUpperCase()] = Number(
          cube._attributes.rate,
        );
      }
      return acc;
    },
    { EUR: 1 },
  );

  return { date, rates };
}

function convertBase(rates, baseCurrency) {
  const base = baseCurrency.toUpperCase();
  if (base === "EUR") {
    return { base, rates };
  }
  if (!rates[base]) {
    throw new Error(`Currency rate for ${base} not available in ECB feed`);
  }
  const baseRate = rates[base];
  const converted = Object.entries(rates).reduce((acc, [code, value]) => {
    acc[code] = Number((value / baseRate).toFixed(12));
    return acc;
  }, {});
  converted[base] = 1;
  converted.EUR = Number((1 / baseRate).toFixed(12));
  return { base, rates: converted };
}

async function fetchRates(baseCurrency = "EUR", options = {}) {
  const { currencyUrl = DEFAULT_CURRENCY_URL, fetcher } = options;
  const request =
    typeof fetcher === "function"
      ? fetcher(currencyUrl)
      : axios.get(currencyUrl, {
          headers: {
            accept: "application/xml",
            "Content-Type": "text/xml",
          },
        }).then((response) => {
          if (response.status !== 200) {
            throw new Error(
              `Currency fetch error ${response.status}: ${response.statusText}`,
            );
          }
          return response.data;
        });

  const xml = await request;
  const { date, rates } = parseRates(xml);
  const result = convertBase(rates, baseCurrency);

  return {
    status: "OK",
    fetchedAt: new Date().toISOString(),
    source: currencyUrl,
    date,
    base: result.base,
    rates: result.rates,
  };
}

module.exports = {
  fetchRates,
};
