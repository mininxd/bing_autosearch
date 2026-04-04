/**
 * Module for handling search operations including generation and execution
 */

import uiElements from "./uiElements.js";
const banner = uiElements.init().image.banner;

let isRunning = false;
let generatedSearches = [];

const getUsedTermsData = () => {
  const currentDay = new Date().getDay();
  let data = { time: currentDay, item: [] };
  try {
    const stored = localStorage.getItem("used_search_terms");
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.time === currentDay && Array.isArray(parsed.item)) {
        data = parsed;
      }
    }
  } catch (e) {
    console.error("Error reading used_search_terms from localStorage:", e);
  }
  return data;
};

const saveUsedTerm = (term) => {
  const data = getUsedTermsData();
  if (!data.item.includes(term)) {
    data.item.push(term);
    localStorage.setItem("used_search_terms", JSON.stringify(data));
  }
};

export const searchHandler = {
  generate: (searchConfig, searchEngine) => {
    let searches = new Array();
    let randomDelay = 0;

    do {
      // Use random terms from the selected categories
      let term;
      let attempts = 0;
      let usedTermsData = getUsedTermsData();

      do {
        term = searchEngine.terms.random();
        attempts++;
      } while (usedTermsData.item.includes(term) && attempts < 1000);

      saveUsedTerm(term);

      let index = searches.length + 1;
      let url = `https://www.bing.com/search?q=${encodeURIComponent(term.toLowerCase())}&FORM=${searchEngine.form.random()}`;
      let delay = searchConfig.interval * searches.length;
      if (searchConfig.interval === 9999 && searches.length > 0)
        delay = randomDelay =
          (Math.floor(Math.random() * 51) + 10) * 1000 + randomDelay;
      searches.push({
        term,
        url,
        index,
        delay,
        interval: searchConfig.interval,
      });
    } while (searches.length < searchConfig.limit);

    generatedSearches = [...searches];
    return searches;
  },

  getNextTerm: (currentIndex) => {
    // Find the next search that hasn't been executed yet
    const nextSearch = generatedSearches.find(
      (search) => search.index > currentIndex,
    );
    return nextSearch ? nextSearch.term : "";
  },

  start: async (
    elements,
    searchConfig,
    searchEngine,
    timerHandler,
    stopSearch,
  ) => {
    isRunning = true;
    if (window.BING_AUTOSEARCH) {
      window.BING_AUTOSEARCH.isRunning = true;
    }

    // Reset term indices to ensure proper cycling
    searchEngine.terms.reset();

    let searches = searchHandler.generate(searchConfig, searchEngine);

    timerHandler.searchHandler = searchHandler;

    searches.forEach((search) => {
      setTimeout(() => {
        searchEngine.progress.update(search, elements, searchConfig);
        timerHandler.updateEstimatedTime(search, searchConfig);
        if (search.index === searchConfig.limit) {
          setTimeout(
            () => {
              stopSearch();
            },
            search.interval <= 10000 && searchConfig.interval !== 9999
              ? search.interval
              : 10000,
          );
        }
        if (search.delay === 0)
          timerHandler.run(elements, searchConfig, searchEngine);

        searchEngine.window.open(search);
      }, search.delay);
    });
  },

  stop: async () => {
    isRunning = false;
    if (window.BING_AUTOSEARCH) {
      window.BING_AUTOSEARCH.isRunning = false;
    }

    const redirectUrl =
      window.BING_AUTOSEARCH && window.BING_AUTOSEARCH.config.newRewardsUI
        ? "https://rewards.bing.com/earn"
        : "https://rewards.bing.com/pointsbreakdown";

    window.open(redirectUrl);
    location.reload();
  },
};

export const stopSearch = async () => {
  await searchHandler.stop();
};
